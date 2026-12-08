"use client";

/**
 * The shell script editor dialog.
 *
 * Two shapes share one component:
 *
 *   • **Palette mode** — a picker column on the left lists the saved
 *     quick commands; the right side edits the selected one. This is
 *     what the sidebar's "Edit" button opens.
 *
 *   • **Single file mode** — no picker; the dialog edits one document
 *     (a script that lives on the device).
 *
 * The editing area is a `CodeEditor`, so the script is highlighted as
 * it is typed (shell by default, Python when the shebang says so).
 */

import { useEffect, useState } from "react";
import { CodeEditor } from "@/components/CodeEditor";
import { detectLang } from "@/lib/code-highlight";
import { useI18n } from "@/lib/i18n/provider";

export interface EditorItem {
  id: string;
  label: string;
  /** Secondary line, e.g. the command text. */
  sub?: string;
}

export interface ShellEditorDialogProps {
  title: string;
  /** Icon shown in the title bar. */
  icon?: string;
  /**
   * Items for the picker column. When omitted the dialog edits a
   * single document and the picker is hidden.
   */
  items?: EditorItem[];
  activeId?: string | null;
  onPick?: (id: string) => void;
  /** Shown as a "＋ New" entry at the bottom of the picker column. */
  onNew?: () => void;
  newLabel?: string;
  /** Label field — palette items have a human readable name. */
  labelValue?: string;
  onLabelChange?: (next: string) => void;
  /** Document body. */
  value: string;
  onChange: (next: string) => void;
  onSave: () => void;
  onDelete?: () => void;
  /**
   * Restores the built-in list. Only offered in palette mode — the
   * caller decides what "the defaults" mean.
   */
  onRestoreDefaults?: () => void;
  onClose: () => void;
  busy?: boolean;
  error?: string | null;
  /** Extra note under the editor (e.g. the detected language). */
  note?: React.ReactNode;
}

export function ShellEditorDialog({
  title,
  icon = "✎",
  items,
  activeId,
  onPick,
  onNew,
  newLabel = "＋ New",
  labelValue,
  onLabelChange,
  value,
  onChange,
  onSave,
  onDelete,
  onRestoreDefaults,
  onClose,
  busy,
  error,
  note,
}: ShellEditorDialogProps) {
  const { t } = useI18n();
  const [pickerQuery, setPickerQuery] = useState("");

  // Escape closes, Cmd/Ctrl+Enter saves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onSave();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onClose, onSave]);

  const filtered = pickerQuery.trim()
    ? items?.filter(
        (it) =>
          it.label.toLowerCase().includes(pickerQuery.trim().toLowerCase()) ||
          (it.sub ?? "").toLowerCase().includes(pickerQuery.trim().toLowerCase()),
      )
    : items;

  const lang = detectLang(value);

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="modal-window sed-window" onClick={(e) => e.stopPropagation()}>
        <div className="modal-titlebar">
          <span className="modal-title-icon" aria-hidden="true">
            {icon}
          </span>
          <span className="modal-title">{title}</span>
          <button
            type="button"
            className="window-ctrl window-ctrl-close modal-close"
            onClick={onClose}
            aria-label={t("Close")}
          />
        </div>

        <div className={`sed-body${items ? " sed-body-split" : ""}`}>
          {items && (
            <aside className="sed-picker">
              {items.length > 4 && (
                <input
                  className="sed-picker-search"
                  placeholder={t("Filter…")}
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                />
              )}
              <ul className="sed-picker-list">
                {(filtered ?? []).map((it) => (
                  <li key={it.id}>
                    <button
                      className={`sed-picker-item${it.id === activeId ? " active" : ""}`}
                      onClick={() => onPick?.(it.id)}
                      aria-current={it.id === activeId}
                    >
                      <span className="sed-picker-label">{it.label}</span>
                      {it.sub && <span className="sed-picker-sub">{it.sub}</span>}
                    </button>
                  </li>
                ))}
                {filtered && filtered.length === 0 && (
                  <li className="sed-picker-empty">{t("No matches")}</li>
                )}
              </ul>
              {onNew && (
                <button className="ghost sed-picker-new" onClick={onNew}>
                  {newLabel}
                </button>
              )}
            </aside>
          )}

          <section className="sed-editor">
            {onLabelChange && (
              <label className="sed-label-row">
                <span>{t("Name")}</span>
                <input
                  value={labelValue ?? ""}
                  placeholder={t("e.g. List users")}
                  onChange={(e) => onLabelChange(e.target.value)}
                />
              </label>
            )}

            <CodeEditor
              value={value}
              onChange={onChange}
              rows={14}
              autoFocus
              ariaLabel="Command script"
              footer={
                <span className="sed-lang">
                  {t("{0} · ⌘/Ctrl+Enter to save", { 0: (lang === "python" ? t("Python") : t("Shell")) })}</span>
              }
            />

            {note && <div className="sed-note">{note}</div>}
            {error && <div className="sed-error">{error}</div>}
          </section>
        </div>

        <div className="modal-foot">
          {onRestoreDefaults && (
            <button
              className="ghost sed-restore"
              onClick={onRestoreDefaults}
              disabled={busy}
            >
              {t("Restore defaults")}</button>
          )}
          {onDelete && (
            <button className="ghost sed-delete" onClick={onDelete} disabled={busy}>
              {t("Delete")}</button>
          )}
          <button className="ghost" onClick={onClose} disabled={busy}>
            {t("Cancel")}</button>
          <button className="primary" onClick={onSave} disabled={busy}>
            {t("Save")}</button>
        </div>
      </div>
    </div>
  );
}
