"use client";

/**
 * The first-connection guide.
 *
 * Two failures account for most "it will not connect" reports:
 *   1. USB debugging is off, so the browser's device picker is empty.
 *   2. This is the first connection, so the phone is waiting for an
 *      "Allow USB debugging?" tap that the user has not noticed.
 *
 * The guide is a small modal, reachable before connecting, and opened
 * automatically when the connect attempt returns one of those two
 * cases. It is deliberately separate from the warning banners: the
 * banners explain what happened, the guide explains what to do next.
 */

import { useEffect } from "react";
import { createPortal } from "react-dom";

import { useI18n } from "@/lib/i18n/provider";

export type ConnectGuideReason = "setup" | "no-device" | "auth";

/** Turn a low-level WebUSB / ADB error into the guide the user needs. */
export function classifyConnectError(error: string): ConnectGuideReason | null {
  const text = error.toLowerCase();
  if (
    text.includes("no device was selected") ||
    text.includes("no compatible device") ||
    text.includes("no device")
  ) {
    return "no-device";
  }
  if (
    text.includes("access denied") ||
    text.includes("unauthorized") ||
    text.includes("not authorized") ||
    text.includes("authentication") ||
    text.includes("rsa") ||
    text.includes("permission")
  ) {
    return "auth";
  }
  return null;
}

export interface ConnectionGuideDialogProps {
  open: boolean;
  reason: ConnectGuideReason;
  onClose: () => void;
  onRetry?: () => void;
}

export function ConnectionGuideDialog({
  open,
  reason,
  onClose,
  onRetry,
}: ConnectionGuideDialogProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const title =
    reason === "no-device"
      ? t("The browser did not see your phone")
      : reason === "auth"
      ? t("Approve this computer on your phone")
      : t("Connect your phone to WebADB");

  const lead =
    reason === "no-device"
      ? t("The browser's device picker closed without a phone. The usual causes are USB debugging being off, a charge-only cable, or the phone being locked.")
      : reason === "auth"
      ? t("The phone is waiting for you to allow this computer. Keep the phone unlocked and look for the USB debugging prompt on its screen.")
      : t("First time? Turn on USB debugging, plug in with a data cable, pick the phone in the browser, and tap Allow on the phone.");

  const steps = [
    {
      title: t("Turn on USB debugging"),
      body: t("On the phone, open Settings → About phone and tap Build number seven times. Then open Settings → Developer options and turn on USB debugging."),
      detail: t("Developer options are usually hidden until you tap Build number seven times."),
    },
    {
      title: t("Plug in with a data cable"),
      body: t("Connect the phone to the computer with a USB cable that carries data. When the phone asks what the USB is for, choose File transfer / MTP."),
      detail: t("A charge-only cable powers the phone but never appears in the browser."),
    },
    {
      title: t("Pick the phone in the browser"),
      body: t("Press Connect device, then choose your phone in the browser's device dialog. If the list is empty, USB debugging is probably still off."),
      detail: t("Chrome, Edge and Opera on a desktop support WebUSB. Firefox and Safari do not."),
    },
    {
      title: t("Tap Allow on the phone"),
      body: t("On the first connection, unlock the phone and tap Allow on the USB debugging prompt. Check Always allow to skip this prompt next time."),
      detail: t("If the prompt is hidden behind the lock screen, unlock the phone and look again."),
    },
  ];

  const dialog = (
    <div
      className="modal-backdrop connect-guide-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="modal-window connect-guide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="connect-guide-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="connect-guide-head">
          <div>
            <div className="connect-guide-eyebrow">{t("First connection")}</div>
            <h2 id="connect-guide-title" className="connect-guide-title">
              {title}
            </h2>
            <p className="connect-guide-lead">{lead}</p>
          </div>
          <button
            type="button"
            className="connect-guide-close"
            onClick={onClose}
            aria-label={t("Close")}
          >
            ✕
          </button>
        </header>

        <ol className="connect-guide-steps">
          {steps.map((step, index) => (
            <li className="connect-guide-step" key={step.title}>
              <span className="connect-guide-num" aria-hidden="true">
                {index + 1}
              </span>
              <div className="connect-guide-step-body">
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <p className="connect-guide-detail">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>

        <footer className="connect-guide-foot">
          <button type="button" className="connect-guide-btn" onClick={onClose}>
            {t("Close")}
          </button>
          {onRetry && (
            <button
              type="button"
              className="connect-guide-btn primary"
              onClick={() => {
                onClose();
                onRetry();
              }}
            >
              {t("Try connecting again")}
            </button>
          )}
        </footer>
      </div>
    </div>
  );

  return createPortal(dialog, document.body);
}
