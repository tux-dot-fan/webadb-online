/** Transactional email delivery: Tencent Cloud SES API or Tencent Exmail SMTP. */

import { loadAuthConfig, sha256Hex } from "./auth";
// @ts-ignore Cloudflare runtime module (not present in Node type defs)
import { connect } from "cloudflare:sockets";

function b64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function b64url(bytes: Uint8Array): string {
  let str = "";
  for (const b of bytes) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmacSha256(key: Uint8Array | string, data: string): Promise<Uint8Array> {
  const rawKey = typeof key === "string" ? new TextEncoder().encode(key) : key;
  const cryptoKey = await crypto.subtle.importKey("raw", rawKey as unknown as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(data));
  return new Uint8Array(sig);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function normalizeFrom(from: string, name?: string): string {
  const addr = String(from || "").trim();
  const label = String(name || "").trim();
  if (!label) return addr;
  return `${label} <${addr}>`;
}

/** Tencent Cloud SES SendEmail (TC3-HMAC-SHA256 signed). */
async function sendViaTencentSes(
  cfg: any,
  to: string,
  subject: string,
  html: string,
  text: string,
): Promise<void> {
  const secretId = String(cfg.sesSecretId || "").trim();
  const secretKey = String(cfg.sesSecretKey || "").trim();
  const from = String(cfg.sesFromEmail || "").trim();
  if (!secretId || !secretKey || !from) {
    throw new Error("Tencent SES is not fully configured (SecretId, SecretKey, sender email).");
  }
  const region = String(cfg.sesRegion || "ap-guangzhou").trim();
  const endpoint = String(cfg.sesEndpoint || "https://ses.tencentcloudapi.com").trim().replace(/\/$/, "");
  const host = endpoint.replace(/^https?:\/\//, "");
  const service = "ses";
  const action = "SendEmail";
  const version = "2020-10-02";
  const payload = JSON.stringify({
    FromEmailAddress: normalizeFrom(from, cfg.sesFromName),
    Destination: [to],
    Subject: subject,
    Simple: {
      Html: b64(html),
      Text: b64(text),
    },
  });
  const contentType = "application/json; charset=utf-8";
  const timestamp = Math.floor(Date.now() / 1000);
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const canonicalHeaders = `content-type:${contentType}\nhost:${host}\n`;
  const signedHeaders = "content-type;host";
  const hashedPayload = await sha256Hex(payload);
  const canonicalRequest = `POST\n/\n\n${canonicalHeaders}\n${signedHeaders}\n${hashedPayload}`;
  const credentialScope = `${date}/${service}/tc3_request`;
  const stringToSign = `TC3-HMAC-SHA256\n${timestamp}\n${credentialScope}\n${await sha256Hex(canonicalRequest)}`;
  const secretDate = await hmacSha256(`TC3${secretKey}`, date);
  const secretService = await hmacSha256(secretDate, service);
  const secretSigning = await hmacSha256(secretService, "tc3_request");
  const signature = toHex(await hmacSha256(secretSigning, stringToSign));
  const authorization = `TC3-HMAC-SHA256 Credential=${secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: authorization,
      "Content-Type": contentType,
      Host: host,
      "X-TC-Action": action,
      "X-TC-Timestamp": String(timestamp),
      "X-TC-Version": version,
      "X-TC-Region": region,
    },
    body: payload,
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || (data.Response && data.Response.Error)) {
    const err = data.Response?.Error;
    throw new Error(
      err
        ? `Tencent SES ${err.Code}: ${err.Message}`
        : `Tencent SES request failed (${res.status})`,
    );
  }
}

class SmtpConnection {
  private socket: any;
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private writer: WritableStreamDefaultWriter<Uint8Array>;
  private buffer = "";
  private decoder = new TextDecoder();

  constructor(socket: any) {
    this.socket = socket;
    this.reader = socket.readable.getReader();
    this.writer = socket.writable.getWriter();
  }

  async readReply(): Promise<{ code: number; text: string }> {
    let lines: string[] = [];
    for (;;) {
      const idx = this.buffer.indexOf("\r\n");
      if (idx === -1) {
        const { value, done } = await this.reader.read();
        if (done) throw new Error("SMTP connection closed unexpectedly.");
        this.buffer += this.decoder.decode(value, { stream: true });
        continue;
      }
      const line = this.buffer.slice(0, idx);
      this.buffer = this.buffer.slice(idx + 2);
      lines.push(line);
      if (/^\d{3} /.test(line)) {
        return { code: Number(line.slice(0, 3)), text: lines.join("\n") };
      }
    }
  }

  async send(cmd: string): Promise<{ code: number; text: string }> {
    await this.writer.write(new TextEncoder().encode(cmd + "\r\n"));
    return this.readReply();
  }

  async expect(cmd: string, okCodes: number[]): Promise<string> {
    const reply = cmd === "" ? await this.readReply() : await this.send(cmd);
    if (!okCodes.includes(reply.code)) {
      throw new Error(`SMTP error after "${cmd.split(" ")[0]}": ${reply.text}`);
    }
    return reply.text;
  }

  async close(): Promise<void> {
    try {
      await this.send("QUIT");
    } catch {}
    try {
      await this.reader.releaseLock();
    } catch {}
    try {
      await this.writer.close();
    } catch {}
    try {
      await this.socket.close();
    } catch {}
  }
}

/** Tencent Exmail / QQ Mail SMTP over implicit TLS (port 465). */
async function sendViaSmtp(
  cfg: any,
  to: string,
  subject: string,
  html: string,
  text: string,
): Promise<void> {
  const host = String(cfg.smtpHost || "smtp.exmail.qq.com").trim();
  const port = Number(cfg.smtpPort) || 465;
  const user = String(cfg.smtpUser || "").trim();
  const pass = String(cfg.smtpPass || "").trim();
  const from = String(cfg.smtpFrom || user).trim();
  if (!host || !user || !pass || !from) {
    throw new Error("SMTP is not fully configured (host, user, password, sender).");
  }
  const socket = connect({ hostname: host, port }, { secureTransport: "on" });
  const conn = new SmtpConnection(socket);
  try {
    await socket.opened;
    const greeting = await conn.readReply();
    if (greeting.code !== 220) throw new Error(`SMTP greeting failed: ${greeting.text}`);
    const ehlo = await conn.send("EHLO webadb.online");
    if (ehlo.code !== 250) throw new Error(`SMTP EHLO failed: ${ehlo.text}`);
    await conn.expect("AUTH LOGIN", [334]);
    await conn.expect(b64(user), [334]);
    await conn.expect(b64(pass), [235]);
    await conn.expect(`MAIL FROM:<${from}>`, [250]);
    await conn.expect(`RCPT TO:<${to}>`, [250, 251]);
    await conn.expect("DATA", [354]);

    const subjectEncoded = `=?UTF-8?B?${b64(subject)}?=`;
    const body = [
      `From: ${normalizeFrom(from, cfg.smtpFromName)}`,
      `To: <${to}>`,
      `Subject: ${subjectEncoded}`,
      "MIME-Version: 1.0",
      "Content-Type: text/html; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      b64(html).replace(/(.{76})/g, "$1\r\n"),
      ".",
    ].join("\r\n");
    await conn.expect(body, [250]);
  } finally {
    await conn.close();
  }
}

export function isMailConfigured(cfg: any): boolean {
  const provider = String(cfg.emailProvider || "").trim();
  if (provider === "smtp") return Boolean(cfg.smtpHost && cfg.smtpUser && cfg.smtpPass && cfg.smtpFrom);
  if (provider === "tencent-ses") return Boolean(cfg.sesSecretId && cfg.sesSecretKey && cfg.sesFromEmail);
  return Boolean(
    (cfg.sesSecretId && cfg.sesSecretKey && cfg.sesFromEmail) ||
      (cfg.smtpHost && cfg.smtpUser && cfg.smtpPass && cfg.smtpFrom),
  );
}

export async function sendMail(
  env: any,
  options: { to: string; subject: string; text: string; html: string },
): Promise<void> {
  const cfg = await loadAuthConfig(env);
  if (!isMailConfigured(cfg)) throw new Error("Email delivery is not configured yet.");
  const provider = String(cfg.emailProvider || "").trim() || (cfg.sesSecretId ? "tencent-ses" : "smtp");
  if (provider === "smtp") {
    await sendViaSmtp(cfg, options.to, options.subject, options.html, options.text);
  } else {
    await sendViaTencentSes(cfg, options.to, options.subject, options.html, options.text);
  }
}

export async function sendVerificationCode(env: any, to: string, code: string): Promise<void> {
  const subject = "Your WebADB verification code";
  const text = `Your WebADB verification code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`;
  const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1d1d1f">
  <h2 style="margin:0 0 16px;font-size:20px">Verify your email</h2>
  <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#555">Use this code to finish creating your WebADB account. The code expires in 10 minutes.</p>
  <div style="font-size:32px;font-weight:700;letter-spacing:8px;padding:16px 20px;background:#f5f5f7;border-radius:12px;text-align:center">${code}</div>
  <p style="margin:16px 0 0;font-size:12px;color:#888">If you did not request this code, you can safely ignore this email.</p>
</div>`;
  await sendMail(env, { to, subject, text, html });
}
