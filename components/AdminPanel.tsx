"use client";

/**
 * Admin panel (Admin app): bind the hosted Agent model endpoint/API key,
 * free credits, payment settings and manual top-ups from inside the app —
 * no Cloudflare dashboard needed. Talks to the local Agent backend at
 * agent.webadb.online.
 */

import { useEffect, useState } from "react";
import type { AppProps } from "@/lib/app-registry";
import { useI18n } from "@/lib/i18n/provider";
import { AGENT_API_BASE, agentApiUrl } from "@/lib/agent-api";

const TOKEN_KEY = "webadb.online:admin-token";

interface AdminConfig {
  upstreamUrl: string;
  upstreamApiKey: string;
  model: string;
  freeCredits: number;
  creditsPerPurchase: number;
  stripeSecretKey: string;
  stripePriceId: string;
  stripeWebhookSecret: string;
  checkoutUrl: string;
  topupSecret: string;
}

const EMPTY_CONFIG: AdminConfig = {
  upstreamUrl: "",
  upstreamApiKey: "",
  model: "gpt-4o-mini",
  freeCredits: 3,
  creditsPerPurchase: 100,
  stripeSecretKey: "",
  stripePriceId: "",
  stripeWebhookSecret: "",
  checkoutUrl: "",
  topupSecret: "",
};

function loadToken(): string {
  if (typeof localStorage === "undefined") return "";
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

function saveToken(token: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

export function AdminPanel(_props: AppProps) {
  const { t } = useI18n();
  const [token, setToken] = useState<string>(() => loadToken());
  const [tokenInput, setTokenInput] = useState("");
  const [authed, setAuthed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [config, setConfig] = useState<AdminConfig>(EMPTY_CONFIG);
  const [status, setStatus] = useState<{ configured?: boolean; clients?: number; creditsOutstanding?: number } | null>(null);
  const [topupClient, setTopupClient] = useState("");
  const [topupAmount, setTopupAmount] = useState("100");

  const fetchConfig = async (authToken: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(agentApiUrl("/api/admin/config"), {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.status === 401) {
        setAuthed(false);
        saveToken("");
        setToken("");
        setError(t("Admin token is invalid."));
        return;
      }
      if (!res.ok) {
        setError(`${t("Could not load settings")} (${res.status})`);
        return;
      }
      const data = (await res.json()) as { config?: Partial<AdminConfig> };
      setConfig({ ...EMPTY_CONFIG, ...(data.config || {}) });
      setAuthed(true);
      saveToken(authToken);
      const statusRes = await fetch(agentApiUrl("/api/admin/status"));
      if (statusRes.ok) {
        setStatus((await statusRes.json()) as typeof status);
      }
    } catch (e) {
      setError(`${t("Backend is unreachable")}: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) void fetchConfig(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveConfig = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(agentApiUrl("/api/admin/config"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(config),
      });
      const data = (await res.json().catch(() => ({}))) as { config?: Partial<AdminConfig>; error?: string };
      if (!res.ok) {
        setError(data.error || `${t("Save failed")} (${res.status})`);
        return;
      }
      if (data.config) setConfig({ ...EMPTY_CONFIG, ...data.config });
      setMessage(t("Saved."));
      const statusRes = await fetch(agentApiUrl("/api/admin/status"));
      if (statusRes.ok) setStatus((await statusRes.json()) as typeof status);
    } catch (e) {
      setError(`${t("Backend is unreachable")}: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  };

  const doTopup = async () => {
    const credits = Number(topupAmount);
    if (!topupClient.trim() || !Number.isFinite(credits) || credits === 0) {
      setError(t("Enter a client id and a credit amount."));
      return;
    }
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(agentApiUrl("/api/admin/topup"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ clientId: topupClient.trim(), credits }),
      });
      const data = (await res.json().catch(() => ({}))) as { credits?: number; error?: string };
      if (!res.ok) {
        setError(data.error || t("Top-up failed"));
        return;
      }
      setMessage(t("Credits updated: {0}", { 0: data.credits ?? 0 }));
    } catch (e) {
      setError(`${t("Backend is unreachable")}: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  if (!authed) {
    return (
      <div className="panel admin-panel">
        <div className="admin-card">
          <div className="admin-title">🔐 {t("Admin")}</div>
          <p className="ai-cmd-hint">
            {t("Enter the admin token to bind the hosted Agent model, credits and payment settings. The token is in ~/.webadb-agent/admin-token.txt on the server.")}
          </p>
          <p className="ai-cmd-hint">
            {t("Backend")}: <code>{AGENT_API_BASE}</code>
          </p>
          <label className="ai-cmd-field">
            <span>{t("Admin token")}</span>
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && tokenInput.trim()) void fetchConfig(tokenInput.trim());
              }}
              placeholder="…"
              autoComplete="off"
            />
          </label>
          {error && <div className="ai-cmd-error" role="alert">{error}</div>}
          <div className="admin-actions">
            <button
              type="button"
              className="primary"
              disabled={loading || !tokenInput.trim()}
              onClick={() => void fetchConfig(tokenInput.trim())}
            >
              {loading ? t("Checking…") : t("Unlock")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="panel admin-panel">
      <div className="admin-card">
        <div className="admin-head">
          <span className="admin-title">🔐 {t("Hosted Agent settings")}</span>
          <span className="admin-chat-spacer" />
          <span className="agent-credits">
            {status?.configured ? t("Model configured") : t("Model not configured")}
          </span>
        </div>
        <p className="ai-cmd-hint">
          {t("These settings are stored on your Agent backend, not in Cloudflare env vars. The API key is only used server-side.")}
        </p>

        <div className="admin-section">
          <h4>{t("Model provider")}</h4>
          <label className="ai-cmd-field">
            <span>{t("Upstream API URL")}</span>
            <input
              value={config.upstreamUrl}
              spellCheck={false}
              placeholder="https://api.openai.com/v1/chat/completions"
              onChange={(e) => setConfig({ ...config, upstreamUrl: e.target.value })}
            />
          </label>
          <label className="ai-cmd-field">
            <span>{t("Upstream API key")}</span>
            <input
              type="password"
              value={config.upstreamApiKey}
              spellCheck={false}
              autoComplete="off"
              placeholder="sk-…"
              onChange={(e) => setConfig({ ...config, upstreamApiKey: e.target.value })}
            />
          </label>
          <label className="ai-cmd-field">
            <span>{t("Model")}</span>
            <input
              value={config.model}
              spellCheck={false}
              placeholder="gpt-4o-mini"
              onChange={(e) => setConfig({ ...config, model: e.target.value })}
            />
          </label>
          <p className="ai-cmd-hint">
            {t("Use an OpenAI-compatible chat completions endpoint whose model supports tool calling and images (vision).")}
          </p>
        </div>

        <div className="admin-section">
          <h4>{t("Credits")}</h4>
          <div className="admin-grid">
            <label className="ai-cmd-field">
              <span>{t("Free credits for new users")}</span>
              <input
                type="number"
                min={0}
                value={config.freeCredits}
                onChange={(e) => setConfig({ ...config, freeCredits: Number(e.target.value) })}
              />
            </label>
            <label className="ai-cmd-field">
              <span>{t("Credits per purchase")}</span>
              <input
                type="number"
                min={0}
                value={config.creditsPerPurchase}
                onChange={(e) => setConfig({ ...config, creditsPerPurchase: Number(e.target.value) })}
              />
            </label>
          </div>
        </div>

        <div className="admin-section">
          <h4>{t("Payments (optional)")}</h4>
          <label className="ai-cmd-field">
            <span>{t("Stripe secret key")}</span>
            <input
              type="password"
              value={config.stripeSecretKey}
              spellCheck={false}
              autoComplete="off"
              placeholder="sk_live_…"
              onChange={(e) => setConfig({ ...config, stripeSecretKey: e.target.value })}
            />
          </label>
          <div className="admin-grid">
            <label className="ai-cmd-field">
              <span>{t("Stripe price ID")}</span>
              <input
                value={config.stripePriceId}
                spellCheck={false}
                placeholder="price_…"
                onChange={(e) => setConfig({ ...config, stripePriceId: e.target.value })}
              />
            </label>
            <label className="ai-cmd-field">
              <span>{t("Stripe webhook secret")}</span>
              <input
                type="password"
                value={config.stripeWebhookSecret}
                spellCheck={false}
                autoComplete="off"
                placeholder="whsec_…"
                onChange={(e) => setConfig({ ...config, stripeWebhookSecret: e.target.value })}
              />
            </label>
          </div>
          <label className="ai-cmd-field">
            <span>{t("External checkout URL (fallback)")}</span>
            <input
              value={config.checkoutUrl}
              spellCheck={false}
              placeholder="https://…"
              onChange={(e) => setConfig({ ...config, checkoutUrl: e.target.value })}
            />
          </label>
          <p className="ai-cmd-hint">
            {t("Stripe webhook URL:")} <code>{agentApiUrl("/api/agent/webhook")}</code>
          </p>
        </div>

        {error && <div className="ai-cmd-error" role="alert">{error}</div>}
        {message && <div className="ai-cmd-sent" role="status">{message}</div>}

        <div className="admin-actions">
          <button type="button" className="primary" onClick={() => void saveConfig()} disabled={saving}>
            {saving ? t("Saving…") : t("Save settings")}
          </button>
          <button
            type="button"
            className="ghost"
            onClick={() => void fetchConfig(token)}
            disabled={loading}
          >
            {t("Reload")}
          </button>
          <button
            type="button"
            className="ghost"
            onClick={() => {
              saveToken("");
              setToken("");
              setAuthed(false);
            }}
          >
            {t("Sign out")}
          </button>
        </div>

        <div className="admin-section">
          <h4>{t("Manual top-up")}</h4>
          <div className="admin-grid">
            <label className="ai-cmd-field">
              <span>{t("Client ID")}</span>
              <input
                value={topupClient}
                spellCheck={false}
                placeholder="uuid…"
                onChange={(e) => setTopupClient(e.target.value)}
              />
            </label>
            <label className="ai-cmd-field">
              <span>{t("Credits to add")}</span>
              <input
                type="number"
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
              />
            </label>
          </div>
          <div className="admin-actions">
            <button type="button" className="ghost" onClick={() => void doTopup()}>
              {t("Add credits")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
