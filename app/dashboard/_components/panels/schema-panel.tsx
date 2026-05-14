"use client";

import { useState } from "react";

interface SchemaField {
  name: string;
  type: string;
  sampleValue?: any;
}

interface CollectionSchema {
  name: string;
  fields: SchemaField[];
  documentCount?: number;
}

interface SchemaPanelProps {
  knownCollections: string[];
  schemaCache: Record<string, CollectionSchema>;
  lastSchemaSync: string | null;
  onRefresh: () => Promise<void>;
}

export function SchemaPanel({ knownCollections, schemaCache, lastSchemaSync, onRefresh }: SchemaPanelProps) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const collections = Object.values(schemaCache).filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  };

  const typeColors: Record<string, string> = {
    string: "text-amber-600 bg-amber-50 dark:bg-amber-900/20 dark:text-amber-400",
    number: "text-blue-600 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400",
    boolean: "text-purple-600 bg-purple-50 dark:bg-purple-900/20 dark:text-purple-400",
    Date: "text-teal-600 bg-teal-50 dark:bg-teal-900/20 dark:text-teal-400",
    ObjectId: "text-pink-600 bg-pink-50 dark:bg-pink-900/20 dark:text-pink-400",
    object: "text-gray-600 bg-gray-50 dark:bg-gray-900/20 dark:text-gray-400",
    array: "text-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 dark:text-indigo-400",
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-[var(--muted-foreground)]">
            {collections.length} collection{collections.length !== 1 ? "s" : ""} discovered
            {lastSchemaSync && (
              <span className="ml-2">· Last synced {new Date(lastSchemaSync).toLocaleString()}</span>
            )}
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="px-3 py-1.5 text-xs font-medium border border-[var(--border)] rounded-lg hover:bg-[var(--muted)] disabled:opacity-50 transition"
        >
          {refreshing ? "Refreshing..." : "↻ Refresh Schema"}
        </button>
      </div>

      {/* Search */}
      {collections.length > 5 && (
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search collections..."
          className="w-full px-3.5 py-2 border border-[var(--border)] rounded-lg bg-[var(--background)] text-sm outline-none focus:border-emerald-500"
        />
      )}

      {/* Collections */}
      {collections.length === 0 ? (
        <div className="text-center py-12 text-[var(--muted-foreground)]">
          <p className="text-3xl mb-3">🗄️</p>
          <p className="text-sm font-medium">No schema discovered yet</p>
          <p className="text-xs mt-1">The schema is auto-discovered on the first API request, or click Refresh Schema above.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {collections.map((col) => (
            <div key={col.name} className="border border-[var(--border)] rounded-xl overflow-hidden bg-[var(--card)]">
              {/* Collection header */}
              <button
                onClick={() => setExpanded(expanded === col.name ? null : col.name)}
                className="w-full px-4 py-3 flex items-center justify-between hover:bg-[var(--muted)] transition text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="text-base">📁</span>
                  <div>
                    <span className="font-semibold text-sm">{col.name}</span>
                    <span className="text-xs text-[var(--muted-foreground)] ml-2">
                      {col.fields.length} field{col.fields.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {col.documentCount !== undefined && (
                    <span className="text-xs text-[var(--muted-foreground)]">
                      {col.documentCount.toLocaleString()} records
                    </span>
                  )}
                  <svg
                    className={`w-4 h-4 text-[var(--muted-foreground)] transition-transform ${expanded === col.name ? "rotate-180" : ""}`}
                    fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                  </svg>
                </div>
              </button>

              {/* Fields */}
              {expanded === col.name && (
                <div className="border-t border-[var(--border)]">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-[var(--muted)]">
                        <th className="text-left px-4 py-2 text-xs font-semibold text-[var(--muted-foreground)]">Field</th>
                        <th className="text-left px-4 py-2 text-xs font-semibold text-[var(--muted-foreground)]">Type</th>
                        <th className="text-left px-4 py-2 text-xs font-semibold text-[var(--muted-foreground)]">Sample</th>
                      </tr>
                    </thead>
                    <tbody>
                      {col.fields.map((field) => (
                        <tr key={field.name} className="border-t border-[var(--border)] hover:bg-[var(--muted)]/50">
                          <td className="px-4 py-2 font-mono text-xs font-medium">{field.name}</td>
                          <td className="px-4 py-2">
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${typeColors[field.type] || typeColors.object}`}>
                              {field.type}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-xs text-[var(--muted-foreground)] font-mono truncate max-w-[200px]">
                            {field.sampleValue !== undefined
                              ? typeof field.sampleValue === "object"
                                ? JSON.stringify(field.sampleValue).slice(0, 50)
                                : String(field.sampleValue).slice(0, 50)
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
