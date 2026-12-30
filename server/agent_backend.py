#!/usr/bin/env python3
"""Local hosted-Agent backend for webadb.online.

Exposes the same /api/agent* API as the Cloudflare Functions, but stores
configuration and credits in ~/.webadb-agent/state.json, so the site owner
can bind provider API keys from the in-app Admin panel without touching the
Cloudflare dashboard. Publicly exposed through the existing cloudflared
tunnel as agent.webadb.online.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

PORT = int(os.environ.get("WEBADB_AGENT_PORT", "9120"))
STATE_DIR = Path.home() / ".webadb-agent"
STATE_FILE = STATE_DIR / "state.json"
TOKEN_FILE = STATE_DIR / "admin-token.txt"
LOCK = threading.RLock()

DEFAULT_CONFIG: dict[str, Any] = {
    "upstreamUrl": "",
    "upstreamApiKey": "",
    "model": "gpt-4o-mini",
    "freeCredits": 3,
    "creditsPerPurchase": 100,
    "stripeSecretKey": "",
    "stripePriceId": "",
    "stripeWebhookSecret": "",
    "checkoutUrl": "",
}

CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Admin-Token, X-Agent-Client-Id, Stripe-Signature",
    "Access-Control-Expose-Headers": "X-Agent-Credits",
    "Access-Control-Max-Age": "86400",
}


class State:
    def __init__(self) -> None:
        STATE_DIR.mkdir(parents=True, exist_ok=True)
        self.data: dict[str, Any] = {"config": dict(DEFAULT_CONFIG), "credits": {}}
        if STATE_FILE.exists():
            try:
                loaded = json.loads(STATE_FILE.read_text(encoding="utf-8"))
                if isinstance(loaded, dict):
                    self.data["config"].update(loaded.get("config") or {})
                    self.data["credits"] = loaded.get("credits") or {}
            except Exception:
                pass
        self.admin_token = ""
        if TOKEN_FILE.exists():
            self.admin_token = TOKEN_FILE.read_text(encoding="utf-8").strip()
        if not self.admin_token:
            self.admin_token = secrets.token_urlsafe(24)
            TOKEN_FILE.write_text(self.admin_token + "\n", encoding="utf-8")
            try:
                os.chmod(TOKEN_FILE, 0o600)
            except OSError:
                pass
        self.save()

    def save(self) -> None:
        tmp = STATE_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.data, ensure_ascii=False, indent=2), encoding="utf-8")
        tmp.replace(STATE_FILE)

    @property
    def config(self) -> dict[str, Any]:
        return self.data["config"]

    def get_credits(self, client_id: str, initialize: bool = True) -> int:
        credits = self.data["credits"]
        if client_id not in credits:
            if not initialize:
                return 0
            try:
                free = int(self.config.get("freeCredits", 3))
            except (TypeError, ValueError):
                free = 3
            credits[client_id] = max(0, free)
            self.save()
        try:
            return max(0, int(credits[client_id]))
        except (TypeError, ValueError):
            return 0

    def set_credits(self, client_id: str, credits: int) -> int:
        value = max(0, int(credits))
        self.data["credits"][client_id] = value
        self.save()
        return value


STATE = State()


def admin_authorized(headers: Any) -> bool:
    auth = headers.get("Authorization", "")
    token = headers.get("X-Admin-Token", "")
    if auth.lower().startswith("bearer "):
        token = auth[7:].strip()
    return bool(token) and hmac.compare_digest(token, STATE.admin_token)


def read_json(handler: BaseHTTPRequestHandler) -> dict[str, Any]:
    length = int(handler.headers.get("Content-Length") or "0")
    raw = handler.rfile.read(length) if length else b""
    if not raw:
        return {}
    try:
        data = json.loads(raw.decode("utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def upstream_request(url: str, api_key: str, payload: dict[str, Any]) -> tuple[int, str]:
    request = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            return response.status, response.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as error:
        body = error.read().decode("utf-8", "replace")
        return error.code, body
    except Exception as error:
        return 502, json.dumps({"error": {"code": "UPSTREAM_ERROR", "message": str(error)}})


def stripe_checkout(client_id: str, origin: str) -> tuple[int, dict[str, Any]]:
    config = STATE.config
    secret = (config.get("stripeSecretKey") or "").strip()
    price = (config.get("stripePriceId") or "").strip()
    if secret and price:
        params = {
            "mode": "payment",
            "success_url": f"{origin or 'https://webadb.online'}/?agentCredits=success",
            "cancel_url": f"{origin or 'https://webadb.online'}/",
            "line_items[0][price]": price,
            "line_items[0][quantity]": "1",
            "client_reference_id": client_id,
            "metadata[clientId]": client_id,
        }
        request = urllib.request.Request(
            "https://api.stripe.com/v1/checkout/sessions",
            data=urllib.parse.urlencode(params).encode("utf-8"),
            headers={
                "Authorization": f"Bearer {secret}",
                "Content-Type": "application/x-www-form-urlencoded",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                data = json.loads(response.read().decode("utf-8"))
                return 200, {"url": data.get("url"), "provider": "stripe"}
        except urllib.error.HTTPError as error:
            detail = error.read().decode("utf-8", "replace")
            try:
                message = json.loads(detail).get("error", {}).get("message", detail[:200])
            except Exception:
                message = detail[:200]
            return 502, {"error": {"code": "CHECKOUT_FAILED", "message": message}}
        except Exception as error:
            return 502, {"error": {"code": "CHECKOUT_FAILED", "message": str(error)}}
    external = (config.get("checkoutUrl") or "").strip()
    if external:
        url = external
        sep = "&" if "?" in url else "?"
        return 200, {"url": f"{url}{sep}client_reference_id={urllib.parse.quote(client_id)}", "provider": "external"}
    return 503, {"error": {"code": "NOT_CONFIGURED", "message": "Payments are not configured yet."}}


class Handler(BaseHTTPRequestHandler):
    server_version = "webadb-agent/1.0"

    def log_message(self, fmt: str, *args: Any) -> None:
        print(f"[agent] {time.strftime('%Y-%m-%d %H:%M:%S')} {self.address_string()} {fmt % args}", flush=True)

    def send_json(self, status: int, data: Any, extra_headers: dict[str, str] | None = None) -> None:
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        for key, value in CORS_HEADERS.items():
            self.send_header(key, value)
        for key, value in (extra_headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def send_raw(self, status: int, raw: str, extra_headers: dict[str, str] | None = None) -> None:
        body = raw.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        for key, value in CORS_HEADERS.items():
            self.send_header(key, value)
        for key, value in (extra_headers or {}).items():
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        for key, value in CORS_HEADERS.items():
            self.send_header(key, value)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)
        if path == "/api/agent/credits":
            client_id = (query.get("clientId") or [""])[0].strip()
            if not client_id:
                self.send_json(400, {"error": {"code": "NO_CLIENT", "message": "Missing clientId."}})
                return
            with LOCK:
                credits = STATE.get_credits(client_id)
            self.send_json(200, {"credits": credits})
            return
        if path == "/api/admin/config":
            if not admin_authorized(self.headers):
                self.send_json(401, {"error": "unauthorized"})
                return
            with LOCK:
                self.send_json(200, {"config": dict(STATE.config)})
            return
        if path == "/api/admin/status":
            with LOCK:
                clients = len(STATE.data.get("credits", {}))
                total = sum(int(v) for v in STATE.data.get("credits", {}).values() if str(v).lstrip("-").isdigit())
            self.send_json(200, {"ok": True, "configured": bool(STATE.config.get("upstreamUrl") and STATE.config.get("upstreamApiKey")), "clients": clients, "creditsOutstanding": total})
            return
        self.send_json(404, {"error": "not found"})

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        body = read_json(self)

        if path == "/api/agent":
            client_id = (self.headers.get("X-Agent-Client-Id") or "").strip()
            if not client_id:
                self.send_json(400, {"error": {"code": "NO_CLIENT", "message": "Missing client id."}})
                return
            with LOCK:
                config = dict(STATE.config)
                charge = body.get("charge") is not False
                credits = STATE.get_credits(client_id)
                if charge:
                    if credits <= 0:
                        self.send_json(
                            402,
                            {"error": {"code": "NO_CREDITS", "message": "No credits left. Buy credits or switch to your own API key."}},
                            {"X-Agent-Credits": "0"},
                        )
                        return
                    credits -= 1
                    STATE.set_credits(client_id, credits)
            url = (config.get("upstreamUrl") or "").strip()
            api_key = (config.get("upstreamApiKey") or "").strip()
            if not url or not api_key:
                self.send_json(
                    503,
                    {"error": {"code": "NOT_CONFIGURED", "message": "Hosted Agent model is not configured. Open the Admin panel to bind an API key."}},
                    {"X-Agent-Credits": str(credits)},
                )
                return
            upstream_payload = {
                "model": config.get("model") or body.get("model"),
                "messages": body.get("messages"),
                "tools": body.get("tools"),
                "tool_choice": body.get("tool_choice") or "auto",
                "temperature": 0.2,
            }
            status, raw = upstream_request(url, api_key, upstream_payload)
            self.send_raw(status, raw, {"X-Agent-Credits": str(credits)})
            return

        if path == "/api/agent/checkout":
            client_id = str(body.get("clientId") or "").strip()
            if not client_id:
                self.send_json(400, {"error": {"code": "NO_CLIENT", "message": "Missing clientId."}})
                return
            origin = self.headers.get("Origin", "").strip() or "https://webadb.online"
            status, data = stripe_checkout(client_id, origin)
            self.send_json(status, data)
            return

        if path == "/api/agent/webhook":
            self.handle_stripe_webhook()
            return

        if path == "/api/agent/topup":
            secret = self.headers.get("X-Topup-Secret", "")
            config_secret = (STATE.config.get("topupSecret") or "").strip()
            if not config_secret or not secret or not hmac.compare_digest(secret, config_secret):
                self.send_json(403, {"error": "forbidden"})
                return
            client_id = str(body.get("clientId") or "").strip()
            try:
                credits = int(body.get("credits"))
            except (TypeError, ValueError):
                self.send_json(400, {"error": "bad credits"})
                return
            if not client_id:
                self.send_json(400, {"error": "clientId required"})
                return
            with LOCK:
                current = STATE.get_credits(client_id, initialize=False)
                next_value = max(0, current + credits)
                STATE.set_credits(client_id, next_value)
            self.send_json(200, {"credits": next_value})
            return

        if path == "/api/admin/config":
            if not admin_authorized(self.headers):
                self.send_json(401, {"error": "unauthorized"})
                return
            with LOCK:
                for key in DEFAULT_CONFIG:
                    if key in body:
                        if key in ("freeCredits", "creditsPerPurchase"):
                            try:
                                STATE.config[key] = max(0, int(body[key]))
                            except (TypeError, ValueError):
                                pass
                        else:
                            STATE.config[key] = str(body.get(key) or "").strip()
                STATE.save()
                self.send_json(200, {"config": dict(STATE.config)})
            return

        if path == "/api/admin/topup":
            if not admin_authorized(self.headers):
                self.send_json(401, {"error": "unauthorized"})
                return
            client_id = str(body.get("clientId") or "").strip()
            try:
                credits = int(body.get("credits"))
            except (TypeError, ValueError):
                self.send_json(400, {"error": "bad credits"})
                return
            if not client_id:
                self.send_json(400, {"error": "clientId required"})
                return
            with LOCK:
                current = STATE.get_credits(client_id, initialize=False)
                next_value = max(0, current + credits)
                STATE.set_credits(client_id, next_value)
            self.send_json(200, {"credits": next_value})
            return

        self.send_json(404, {"error": "not found"})

    def handle_stripe_webhook(self) -> None:
        length = int(self.headers.get("Content-Length") or "0")
        raw = self.rfile.read(length).decode("utf-8", "replace") if length else ""
        secret = (STATE.config.get("stripeWebhookSecret") or "").strip()
        if not secret:
            self.send_json(503, {"error": "webhook secret not configured"})
            return
        header = self.headers.get("stripe-signature", "")
        parts: dict[str, str] = {}
        for part in header.split(","):
            if "=" in part:
                key, value = part.split("=", 1)
                parts[key.strip()] = value.strip()
        timestamp = parts.get("t", "")
        signature = parts.get("v1", "")
        if not timestamp or not signature:
            self.send_json(400, {"error": "missing signature"})
            return
        try:
            if abs(time.time() - int(timestamp)) > 300:
                self.send_json(400, {"error": "timestamp outside tolerance"})
                return
        except ValueError:
            self.send_json(400, {"error": "bad timestamp"})
            return
        expected = hmac.new(secret.encode("utf-8"), f"{timestamp}.{raw}".encode("utf-8"), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, signature):
            self.send_json(400, {"error": "invalid signature"})
            return
        try:
            event = json.loads(raw)
        except Exception:
            self.send_json(400, {"error": "invalid JSON"})
            return
        if event.get("type") == "checkout.session.completed":
            session = (event.get("data") or {}).get("object") or {}
            client_id = ((session.get("metadata") or {}).get("clientId") or session.get("client_reference_id") or "").strip()
            if client_id:
                try:
                    add = max(0, int(STATE.config.get("creditsPerPurchase", 100)))
                except (TypeError, ValueError):
                    add = 100
                with LOCK:
                    current = STATE.get_credits(client_id, initialize=False)
                    STATE.set_credits(client_id, current + add)
        self.send_json(200, {"received": True})


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"[agent] listening on 127.0.0.1:{PORT}; admin token file: {TOKEN_FILE}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
