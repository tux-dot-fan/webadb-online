"use client";

/**
 * /admin — standalone, token-protected settings page for the hosted Agent
 * model. Not listed in the dock/launcher and protected by the admin token
 * set up on first visit. Settings live in Cloudflare KV via Pages Functions.
 */

import { useEffect, useState } from "react";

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
  googleClientId: string;
  emailProvider: string;
  sesSecretId: string;
  sesSecretKey: string;
  sesRegion: string;
  sesEndpoint: string;
  sesFromEmail: string;
  sesFromName: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  smtpFrom: string;
  smtpFromName: string;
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
  googleClientId: "",
  emailProvider: "",
  sesSecretId: "",
  sesSecretKey: "",
  sesRegion: "ap-guangzhou",
  sesEndpoint: "https://ses.tencentcloudapi.com",
  sesFromEmail: "",
  sesFromName: "WebADB",
  smtpHost: "smtp.exmail.qq.com",
  smtpPort: 465,
  smtpUser: "",
  smtpPass: "",
  smtpFrom: "",
  smtpFromName: "WebADB",
};

interface BackendStatus {
  kv?: boolean;
  needsSetup?: boolean;
  configured?: boolean;
  error?: string;
}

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
  } catch {}
}

export function AdminPage() {
  const [status, setStatus] = useState<BackendStatus | null>(null);
  const [checking, setChecking] = useState(true);
  const [token, setToken] = useState(() => loadToken());
  const [tokenInput, setTokenInput] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [authed, setAuthed] = useState(false);
  const [config, setConfig] = useState<AdminConfig>(EMPTY_CONFIG);
  const [setupToken, setSetupToken] = useState("");
  const [setupToken2, setSetupToken2] = useState("");
  const [topupClient, setTopupClient] = useState("");
  const [topupAmount, setTopupAmount] = useState("100");
  const [userStats, setUserStats] = useState<{
    totalUsers: number;
    googleUsers: number;
    emailUsers: number;
    totalLogins: number;
    active7d: number;
    new7d: number;
  } | null>(null);
  const [users, setUsers] = useState<Array<{ id: string; email: string; name: string; provider: string; createdAt: string; lastLoginAt: string; loginCount: number }>>([]);

  const fetchUserStats = async (authToken: string) => {
    try {
      const res = await fetch("/api/admin/stats", { headers: { Authorization: `Bearer ${authToken}` }, cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { stats?: typeof userStats; users?: typeof users };
      if (data.stats) setUserStats(data.stats);
      if (Array.isArray(data.users)) setUsers(data.users);
    } catch {}
  };

  const loadStatus = async (): Promise<BackendStatus> => {
    const res = await fetch("/api/admin/status", { cache: "no-store" });
    const data = (await res.json().catch(() => ({}))) as BackendStatus;
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    setStatus(data);
    return data;
  };

  const fetchConfig = async (authToken: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/config", {
        headers: { Authorization: `Bearer ${authToken}` },
        cache: "no-store",
      });
      if (res.status === 401) {
        setAuthed(false);
        saveToken("");
        setToken("");
        setAuthError("Admin password is incorrect.");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { config?: Partial<AdminConfig>; error?: any };
      if (!res.ok) {
        setError(String(data.error?.message || data.error || `Could not load settings (${res.status})`));
        return;
      }
      setConfig({ ...EMPTY_CONFIG, ...(data.config || {}) });
      setAuthed(true);
      saveToken(authToken);
      setAuthError(null);
      void fetchUserStats(authToken);
    } catch (e) {
      setError(`Backend is unreachable: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const info = await loadStatus();
        if (info.kv && info.needsSetup) {
          setChecking(false);
          return;
        }
        if (info.kv && token) await fetchConfig(token);
      } catch (e) {
        setError(`Backend is unreachable: ${e instanceof Error ? e.message : String(e)}`);
      } finally {
        setChecking(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setupAdmin = async () => {
    if (setupToken.length < 8) {
      setAuthError("Use at least 8 characters.");
      return;
    }
    if (setupToken !== setupToken2) {
      setAuthError("The two passwords do not match.");
      return;
    }
    setLoading(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/admin/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: setupToken }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: any };
      if (!res.ok) {
        setAuthError(String(data.error?.message || data.error || `Setup failed (${res.status})`));
        return;
      }
      saveToken(setupToken);
      setToken(setupToken);
      setStatus((prev) => ({ ...(prev || {}), needsSetup: false }));
      await fetchConfig(setupToken);
    } catch (e) {
      setAuthError(`Backend is unreachable: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setLoading(false);
    }
  };

  const saveConfig = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/config", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(config),
      });
      const data = (await res.json().catch(() => ({}))) as { config?: Partial<AdminConfig>; error?: any };
      if (!res.ok) {
        setError(String(data.error?.message || data.error || `Save failed (${res.status})`));
        return;
      }
      if (data.config) setConfig({ ...EMPTY_CONFIG, ...data.config });
      setMessage("Saved.");
      try {
        await loadStatus();
      } catch {}
    } catch (e) {
      setError(`Backend is unreachable: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setSaving(false);
    }
  };

  const doTopup = async () => {
    const credits = Number(topupAmount);
    if (!topupClient.trim() || !Number.isFinite(credits) || credits === 0) {
      setError("Enter a client id and a credit amount.");
      return;
    }
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/topup", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ clientId: topupClient.trim(), credits }),
      });
      const data = (await res.json().catch(() => ({}))) as { credits?: number; error?: any };
      if (!res.ok) {
        setError(String(data.error?.message || data.error || "Top-up failed"));
        return;
      }
      setMessage(`Credits updated: ${data.credits ?? 0}`);
    } catch (e) {
      setError(`Backend is unreachable: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const shell = (children: React.ReactNode) => (
    <div className="admin-page">
      <div className="admin-card">{children}</div>
    </div>
  );

  if (checking) {
    return shell(<div className="ai-cmd-hint">Checking backend…</div>);
  }

  if (status && status.kv === false) {
    return shell(
      <>
        <div className="admin-title">🔐 Admin</div>
        <div className="ai-cmd-error" role="alert">
          Cloudflare KV 还未绑定（AGENT_KV）。托管 Agent 的密钥和 credits 需要 KV 持久化；请先在
          Cloudflare Pages 项目里创建并绑定名为 <code>AGENT_KV</code> 的 KV namespace，然后刷新本页。
        </div>
        <p className="ai-cmd-hint">
          绑定后，所有模型 API Key、Stripe 参数和 credits 都在本页面管理，不再需要改 Cloudflare 环境变量。
        </p>
      </>,
    );
  }

  if (status?.needsSetup && !authed) {
    return shell(
      <>
        <div className="admin-title">🔐 Admin — first-time setup</div>
        <p className="ai-cmd-hint">
          Set an admin password. It is hashed and stored in Cloudflare KV; you will use it to unlock this page on future visits.
        </p>
        <label className="ai-cmd-field">
          <span>Admin password</span>
          <input type="password" value={setupToken} onChange={(e) => setSetupToken(e.target.value)} autoComplete="new-password" />
        </label>
        <label className="ai-cmd-field">
          <span>Confirm password</span>
          <input type="password" value={setupToken2} onChange={(e) => setSetupToken2(e.target.value)} autoComplete="new-password" />
        </label>
        {authError && <div className="ai-cmd-error" role="alert">{authError}</div>}
        <div className="admin-actions">
          <button type="button" className="primary" disabled={loading || !setupToken} onClick={() => void setupAdmin()}>
            {loading ? "Setting up…" : "Set password"}
          </button>
        </div>
      </>,
    );
  }

  if (!authed) {
    return shell(
      <>
        <div className="admin-title">🔐 Admin</div>
        <p className="ai-cmd-hint">Enter the admin password to manage the hosted Agent model, credits and payments.</p>
        <label className="ai-cmd-field">
          <span>Admin password</span>
          <input
            type="password"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && tokenInput && !loading) void fetchConfig(tokenInput);
            }}
            autoComplete="current-password"
          />
        </label>
        {authError && <div className="ai-cmd-error" role="alert">{authError}</div>}
        {error && <div className="ai-cmd-error" role="alert">{error}</div>}
        <div className="admin-actions">
          <button type="button" className="primary" disabled={loading || !tokenInput} onClick={() => void fetchConfig(tokenInput)}>
            {loading ? "Checking…" : "Unlock"}
          </button>
        </div>
      </>,
    );
  }

  return shell(
    <>
      <div className="admin-head">
        <span className="admin-title">🔐 Hosted Agent settings</span>
        <span className="admin-chat-spacer" />
        <span className="agent-credits">{status?.configured ? "Model configured" : "Model not configured"}</span>
      </div>
      <p className="ai-cmd-hint">
        These settings are stored in Cloudflare KV from this page. The upstream API key is only used server-side by the Pages Function.
      </p>

      <div className="admin-section">
        <h4>Model provider</h4>
        <label className="ai-cmd-field">
          <span>Upstream API URL</span>
          <input
            value={config.upstreamUrl}
            spellCheck={false}
            placeholder="https://api.openai.com/v1/chat/completions"
            onChange={(e) => setConfig({ ...config, upstreamUrl: e.target.value })}
          />
        </label>
        <label className="ai-cmd-field">
          <span>Upstream API key</span>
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
          <span>Model</span>
          <input
            value={config.model}
            spellCheck={false}
            placeholder="gpt-4o-mini"
            onChange={(e) => setConfig({ ...config, model: e.target.value })}
          />
        </label>
        <p className="ai-cmd-hint">
          Use an OpenAI-compatible chat completions endpoint whose model supports tool calling and images (vision).
        </p>
      </div>

      <div className="admin-section">
        <h4>Google login</h4>
        <label className="ai-cmd-field">
          <span>Google OAuth Client ID</span>
          <input
            value={config.googleClientId}
            spellCheck={false}
            placeholder="1234567890-xxxxxxxx.apps.googleusercontent.com"
            onChange={(e) => setConfig({ ...config, googleClientId: e.target.value })}
          />
        </label>
        <p className="ai-cmd-hint">
          Authorized JavaScript origin: <code>{typeof window !== "undefined" ? window.location.origin : "https://webadb.online"}</code>
        </p>
      </div>

      <div className="admin-section">
        <h4>Email delivery (registration codes)</h4>
        <label className="ai-cmd-field">
          <span>Provider</span>
          <select
            value={config.emailProvider}
            onChange={(e) => setConfig({ ...config, emailProvider: e.target.value })}
          >
            <option value="">Auto-detect</option>
            <option value="tencent-ses">Tencent Cloud SES (recommended)</option>
            <option value="smtp">Tencent Exmail / QQ Mail SMTP</option>
          </select>
        </label>
        {config.emailProvider !== "smtp" && (
          <>
            <label className="ai-cmd-field">
              <span>Tencent SES SecretId</span>
              <input value={config.sesSecretId} spellCheck={false} onChange={(e) => setConfig({ ...config, sesSecretId: e.target.value })} />
            </label>
            <label className="ai-cmd-field">
              <span>Tencent SES SecretKey</span>
              <input type="password" value={config.sesSecretKey} autoComplete="new-password" onChange={(e) => setConfig({ ...config, sesSecretKey: e.target.value })} />
            </label>
            <div className="admin-grid">
              <label className="ai-cmd-field">
                <span>Region</span>
                <input value={config.sesRegion} onChange={(e) => setConfig({ ...config, sesRegion: e.target.value })} />
              </label>
              <label className="ai-cmd-field">
                <span>Endpoint</span>
                <input value={config.sesEndpoint} onChange={(e) => setConfig({ ...config, sesEndpoint: e.target.value })} />
              </label>
            </div>
            <div className="admin-grid">
              <label className="ai-cmd-field">
                <span>Sender email</span>
                <input value={config.sesFromEmail} placeholder="noreply@yourdomain.com" onChange={(e) => setConfig({ ...config, sesFromEmail: e.target.value })} />
              </label>
              <label className="ai-cmd-field">
                <span>Sender name</span>
                <input value={config.sesFromName} onChange={(e) => setConfig({ ...config, sesFromName: e.target.value })} />
              </label>
            </div>
          </>
        )}
        {config.emailProvider !== "tencent-ses" && (
          <>
            <div className="admin-grid">
              <label className="ai-cmd-field">
                <span>SMTP host</span>
                <input value={config.smtpHost} placeholder="smtp.exmail.qq.com" onChange={(e) => setConfig({ ...config, smtpHost: e.target.value })} />
              </label>
              <label className="ai-cmd-field">
                <span>SMTP port</span>
                <input type="number" value={config.smtpPort} onChange={(e) => setConfig({ ...config, smtpPort: Number(e.target.value) || 465 })} />
              </label>
            </div>
            <div className="admin-grid">
              <label className="ai-cmd-field">
                <span>SMTP user</span>
                <input value={config.smtpUser} placeholder="noreply@yourdomain.com" onChange={(e) => setConfig({ ...config, smtpUser: e.target.value })} />
              </label>
              <label className="ai-cmd-field">
                <span>SMTP authorization code</span>
                <input type="password" value={config.smtpPass} autoComplete="new-password" onChange={(e) => setConfig({ ...config, smtpPass: e.target.value })} />
              </label>
            </div>
            <div className="admin-grid">
              <label className="ai-cmd-field">
                <span>From email</span>
                <input value={config.smtpFrom} placeholder="noreply@yourdomain.com" onChange={(e) => setConfig({ ...config, smtpFrom: e.target.value })} />
              </label>
              <label className="ai-cmd-field">
                <span>From name</span>
                <input value={config.smtpFromName} onChange={(e) => setConfig({ ...config, smtpFromName: e.target.value })} />
              </label>
            </div>
            <p className="ai-cmd-hint">
              Use port 465 (implicit TLS). For Tencent Exmail use the SMTP authorization code, not your login password.
            </p>
          </>
        )}
      </div>

      <div className="admin-section">
        <h4>Credits</h4>
        <div className="admin-grid">
          <label className="ai-cmd-field">
            <span>Free credits for new users</span>
            <input type="number" min={0} value={config.freeCredits} onChange={(e) => setConfig({ ...config, freeCredits: Number(e.target.value) })} />
          </label>
          <label className="ai-cmd-field">
            <span>Credits per purchase</span>
            <input type="number" min={0} value={config.creditsPerPurchase} onChange={(e) => setConfig({ ...config, creditsPerPurchase: Number(e.target.value) })} />
          </label>
        </div>
      </div>

      <div className="admin-section">
        <h4>Payments (optional)</h4>
        <label className="ai-cmd-field">
          <span>Stripe secret key</span>
          <input type="password" value={config.stripeSecretKey} spellCheck={false} autoComplete="off" placeholder="sk_live_…" onChange={(e) => setConfig({ ...config, stripeSecretKey: e.target.value })} />
        </label>
        <div className="admin-grid">
          <label className="ai-cmd-field">
            <span>Stripe price ID</span>
            <input value={config.stripePriceId} spellCheck={false} placeholder="price_…" onChange={(e) => setConfig({ ...config, stripePriceId: e.target.value })} />
          </label>
          <label className="ai-cmd-field">
            <span>Stripe webhook secret</span>
            <input type="password" value={config.stripeWebhookSecret} spellCheck={false} autoComplete="off" placeholder="whsec_…" onChange={(e) => setConfig({ ...config, stripeWebhookSecret: e.target.value })} />
          </label>
        </div>
        <label className="ai-cmd-field">
          <span>External checkout URL (fallback)</span>
          <input value={config.checkoutUrl} spellCheck={false} placeholder="https://…" onChange={(e) => setConfig({ ...config, checkoutUrl: e.target.value })} />
        </label>
        <p className="ai-cmd-hint">
          Stripe webhook URL: <code>{typeof window !== "undefined" ? `${window.location.origin}/api/agent/webhook` : "/api/agent/webhook"}</code>
        </p>
      </div>

      {error && <div className="ai-cmd-error" role="alert">{error}</div>}
      {message && <div className="ai-cmd-sent" role="status">{message}</div>}

      <div className="admin-actions">
        <button type="button" className="primary" onClick={() => void saveConfig()} disabled={saving}>
          {saving ? "Saving…" : "Save settings"}
        </button>
        <button type="button" className="ghost" onClick={() => void fetchConfig(token)} disabled={loading}>Reload</button>
        <button
          type="button"
          className="ghost"
          onClick={() => {
            saveToken("");
            setToken("");
            setAuthed(false);
          }}
        >
          Sign out
        </button>
      </div>

      <div className="admin-section">
        <h4>Users</h4>
        {!userStats ? (
          <p className="ai-cmd-hint">Loading user statistics…</p>
        ) : (
          <>
            <div className="admin-grid admin-stats-grid">
              <div className="admin-stat"><strong>{userStats.totalUsers}</strong><span>Total users</span></div>
              <div className="admin-stat"><strong>{userStats.googleUsers}</strong><span>Google</span></div>
              <div className="admin-stat"><strong>{userStats.emailUsers}</strong><span>Email</span></div>
              <div className="admin-stat"><strong>{userStats.totalLogins}</strong><span>Total logins</span></div>
              <div className="admin-stat"><strong>{userStats.active7d}</strong><span>Active 7 days</span></div>
              <div className="admin-stat"><strong>{userStats.new7d}</strong><span>New 7 days</span></div>
            </div>
            <div className="admin-users">
              {users.length === 0 ? (
                <p className="ai-cmd-hint">No users yet.</p>
              ) : (
                users.map((u) => (
                  <div key={u.id} className="admin-user-row">
                    <div>
                      <strong>{u.name || u.email || "—"}</strong>
                      <span>{u.email}</span>
                    </div>
                    <div className="admin-user-meta">
                      <span>{u.provider}</span>
                      <span>{u.loginCount || 0} logins</span>
                      <span>{u.createdAt ? u.createdAt.slice(0, 10) : ""}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      <div className="admin-section">
        <h4>Manual top-up</h4>
        <div className="admin-grid">
          <label className="ai-cmd-field">
            <span>Client ID</span>
            <input value={topupClient} spellCheck={false} placeholder="uuid…" onChange={(e) => setTopupClient(e.target.value)} />
          </label>
          <label className="ai-cmd-field">
            <span>Credits to add</span>
            <input type="number" value={topupAmount} onChange={(e) => setTopupAmount(e.target.value)} />
          </label>
        </div>
        <div className="admin-actions">
          <button type="button" className="ghost" onClick={() => void doTopup()}>Add credits</button>
        </div>
      </div>
    </>,
  );
}
