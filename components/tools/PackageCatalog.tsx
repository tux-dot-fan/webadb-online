"use client";

/**
 * The searchable catalogue of known preinstalled packages.
 *
 * The list is rendered on the server (so a crawler sees every entry
 * and its note) and enhanced here with a filter box and a tier
 * dropdown. The filter is pure client state — it hides rows, it does
 * not fetch anything, so the page works with JavaScript disabled
 * except for the filtering itself.
 */

import { useMemo, useState } from "react";

import {
  CATALOG,
  TIER_ORDER,
  type CatalogEntry,
  type PackageTier,
} from "@/lib/tools/catalog";
import { noteFor } from "@/lib/tools/notes";
import type { Locale } from "@/lib/i18n/locales";
import { interpolate, type ToolsMessages } from "@/lib/tools/messages";

export interface PackageCatalogProps {
  locale: Locale;
  table: ToolsMessages["uninstall"]["catalog"]["table"];
  tierLabels: Record<PackageTier, string>;
  /** The tier filter's option labels. */
  allTiersLabel: string;
}

export function PackageCatalog({
  locale,
  table,
  tierLabels,
  allTiersLabel,
}: PackageCatalogProps) {
  const [query, setQuery] = useState("");
  const [tier, setTier] = useState<PackageTier | "all">("all");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATALOG.filter((entry: CatalogEntry) => {
      if (tier !== "all" && entry.tier !== tier) return false;
      if (!q) return true;
      return (
        entry.label.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q) ||
        noteFor(locale, entry.id).toLowerCase().includes(q)
      );
    });
  }, [query, tier, locale]);

  return (
    <>
      <div className="tk-filters">
        <input
          type="search"
          className="tk-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={table.searchPlaceholder}
          aria-label={table.searchLabel}
        />
        <select
          className="tk-select"
          value={tier}
          onChange={(e) => setTier(e.target.value as PackageTier | "all")}
          aria-label={table.tierLabel}
        >
          <option value="all">{allTiersLabel}</option>
          {TIER_ORDER.map((t) => (
            <option key={t} value={t}>
              {tierLabels[t]}
            </option>
          ))}
        </select>
        <span className="tk-count">
          {interpolate(table.count, { count: rows.length, total: CATALOG.length })}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="tk-body">{table.empty}</p>
      ) : (
        <div className="tk-tablewrap is-scroll" tabIndex={0}>
          <table className="tk-table">
            <thead>
              <tr>
                <th scope="col">{table.app}</th>
                <th scope="col">{table.package}</th>
                <th scope="col">{table.tier}</th>
                <th scope="col">{table.note}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.label}</td>
                  <td>
                    <code>{entry.id}</code>
                  </td>
                  <td>
                    <span className={`tk-tier tk-tier-${entry.tier}`}>
                      {tierLabels[entry.tier]}
                    </span>
                  </td>
                  <td>{noteFor(locale, entry.id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
