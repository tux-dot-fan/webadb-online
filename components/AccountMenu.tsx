"use client";

/** Topbar account menu: Google sign-in + email registration/login. */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/lib/i18n/provider";

interface AccountUser {
  id: string;
  email: string;
  name: string;
  picture: string;
  provider: "email" | "google";
  createdAt: string;
  lastLoginAt: string;
  loginCount: number;
}

function loadGoogleScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as any).google?.accounts?.id) {
      resolve();
      return;
    }
    const existing = document.getElementById("google-gsi-client");
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Google script failed to load")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.id = "google-gsi-client";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Google script failed to load"));
    document.head.appendChild(script);
  });
}

export function AccountMenu() {
  const { t } = useI18n();
  const [user, setUser] = useState<AccountUser | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleClientId, setGoogleClientId] = useState("");
  const [googleReady, setGoogleReady] = useState(false);
  const googleButtonRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { user: null }))
      .then((data: { user?: AccountUser | null }) => {
        if (!cancelled) setUser(data.user || null);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menuOpen]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((v) => (v <= 1 ? 0 : v - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const sendCode = async () => {
    if (sendingCode || cooldown > 0) return;
    setSendingCode(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; resendAfter?: number };
      if (!res.ok || !data.ok) {
        setError(data.error || t("Could not send verification code."));
        return;
      }
      setCodeSent(true);
      setCode("");
      setCooldown(Number(data.resendAfter) || 60);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSendingCode(false);
    }
  };

  const openDialog = (nextMode: "login" | "register" = "login") => {
    setMode(nextMode);
    setError(null);
    setCode("");
    setCodeSent(false);
    setCooldown(0);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/auth/config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : {}))
      .then((data: { googleClientId?: string }) => {
        if (!cancelled) setGoogleClientId(data.googleClientId || "");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open || !googleClientId) return;
    let cancelled = false;
    (async () => {
      try {
        await loadGoogleScript();
        if (cancelled || !googleButtonRef.current) return;
        const google = (window as any).google;
        google.accounts.id.initialize({
          client_id: googleClientId,
          callback: async (response: { credential?: string }) => {
            if (!response.credential) return;
            setBusy(true);
            setError(null);
            try {
              const res = await fetch("/api/auth/google", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ credential: response.credential }),
              });
              const data = (await res.json().catch(() => ({}))) as { user?: AccountUser; error?: string };
              if (!res.ok || !data.user) {
                setError(data.error || "Google sign-in failed.");
                return;
              }
              setUser(data.user);
              setOpen(false);
            } catch (e) {
              setError(e instanceof Error ? e.message : String(e));
            } finally {
              setBusy(false);
            }
          },
        });
        google.accounts.id.renderButton(googleButtonRef.current, {
          theme: "outline",
          size: "large",
          width: 280,
          text: "signin_with",
        });
        setGoogleReady(true);
      } catch {
        setGoogleReady(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, googleClientId]);

  const submitEmail = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(mode === "register" ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          ...(mode === "register" ? { name: name.trim(), code: code.trim() } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { user?: AccountUser; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error || t("Sign-in failed."));
        return;
      }
      setUser(data.user);
      setOpen(false);
      setPassword("");
      setCode("");
      setCodeSent(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    setMenuOpen(false);
  };

  if (!ready) return null;

  const initial = (user?.name || user?.email || "?").slice(0, 1).toUpperCase();

  return (
    <div className="account-menu" ref={menuRef}>
      {user ? (
        <>
          <button
            type="button"
            className="account-button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            title={user.email}
          >
            {user.picture ? (
              <img className="account-avatar" src={user.picture} alt="" referrerPolicy="no-referrer" />
            ) : (
              <span className="account-avatar account-avatar-initial">{initial}</span>
            )}
          </button>
          {menuOpen && (
            <div className="account-popover" role="menu">
              <div className="account-popover-user">
                <strong>{user.name || user.email}</strong>
                <span>{user.email}</span>
                <span className="account-provider">{user.provider === "google" ? "Google" : t("Email")}</span>
              </div>
              <button type="button" className="account-menu-item" role="menuitem" onClick={() => void signOut()}>
                {t("Sign out")}
              </button>
            </div>
          )}
        </>
      ) : (
        <button type="button" className="account-signin" onClick={() => openDialog("login")}>
          {t("Sign in")}
        </button>
      )}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="modal-backdrop account-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div className="modal-window account-dialog" role="dialog" aria-modal="true" aria-label={t("Sign in")}>
              <div className="modal-titlebar">
                <span className="modal-title-icon" aria-hidden="true">👤</span>
                <span className="modal-title">{mode === "register" ? t("Create account") : t("Sign in")}</span>
                <button type="button" className="window-ctrl window-ctrl-close modal-close" onClick={() => setOpen(false)} aria-label={t("Close")} />
              </div>
              <div className="account-body">
                <div className="account-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "login"}
                    className={mode === "login" ? "account-tab active" : "account-tab"}
                    onClick={() => { setMode("login"); setError(null); setCode(""); setCodeSent(false); }}
                  >
                    {t("Sign in")}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "register"}
                    className={mode === "register" ? "account-tab active" : "account-tab"}
                    onClick={() => { setMode("register"); setError(null); setCode(""); setCodeSent(false); }}
                  >
                    {t("Register")}
                  </button>
                </div>

                <div className="account-google">
                  <div ref={googleButtonRef} className={googleClientId ? "account-google-btn" : "account-google-btn hidden"} />
                  {!googleClientId && (
                    <p className="ai-cmd-hint">
                      {t("Google sign-in is not configured yet.")}
                    </p>
                  )}
                  {googleClientId && !googleReady && !error && (
                    <p className="ai-cmd-hint">{t("Loading Google sign-in…")}</p>
                  )}
                </div>
                <div className="account-divider"><span>{t("or")}</span></div>

                {mode === "register" && (
                  <label className="ai-cmd-field">
                    <span>{t("Name")} ({t("optional")})</span>
                    <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
                  </label>
                )}
                <label className="ai-cmd-field">
                  <span>{t("Email")}</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (mode === "register") {
                        setCodeSent(false);
                        setCode("");
                      }
                    }}
                    autoComplete="email"
                    placeholder="you@example.com"
                  />
                </label>
                <label className="ai-cmd-field">
                  <span>{t("Password")}</span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === "register" ? "new-password" : "current-password"}
                    placeholder={mode === "register" ? t("At least 8 characters") : ""}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void submitEmail();
                    }}
                  />
                </label>

                {mode === "register" && (
                  <>
                    <button
                      type="button"
                      className="account-send-code"
                      disabled={sendingCode || cooldown > 0 || !email.trim() || !password}
                      onClick={() => void sendCode()}
                    >
                      {sendingCode
                        ? t("Sending…")
                        : cooldown > 0
                          ? t("Resend in {0}s", { 0: cooldown })
                          : codeSent
                            ? t("Resend code")
                            : t("Send code")}
                    </button>
                    {codeSent && (
                      <label className="ai-cmd-field">
                        <span>{t("Verification code")}</span>
                        <input
                          value={code}
                          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          placeholder="6-digit code"
                          maxLength={6}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void submitEmail();
                          }}
                        />
                      </label>
                    )}
                  </>
                )}

                {error && <div className="ai-cmd-error" role="alert">{error}</div>}

                <button
                  type="button"
                  className="primary account-submit"
                  disabled={busy || !email.trim() || !password || (mode === "register" && (!codeSent || code.trim().length !== 6))}
                  onClick={() => void submitEmail()}
                >
                  {busy ? t("Please wait…") : mode === "register" ? t("Create account") : t("Sign in")}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
