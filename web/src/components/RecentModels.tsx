"use client";

import React, { useState } from "react";
import { Check, Clock, Copy, Trash2 } from "lucide-react";
import { LaunchConfig } from "@/lib/launchCode";
import { formatContextLabel } from "@/lib/vram";

export interface RecentLaunchItem {
  id: string;
  savedAt: string;
  launchCode: string;
  config: LaunchConfig;
}

interface RecentModelsProps {
  items: RecentLaunchItem[];
  onLoadItem: (item: RecentLaunchItem) => void;
  onClearHistory: () => void;
}

export function RecentModels({
  items,
  onLoadItem,
  onClearHistory,
}: RecentModelsProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (items.length === 0) {
    return null;
  }

  const handleCopy = async (item: RecentLaunchItem) => {
    try {
      await navigator.clipboard.writeText(item.launchCode);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Ignore clipboard failures on restricted contexts
    }
  };

  return (
    <section
      className="mt-10 border-t border-zinc-200 pt-7 dark:border-zinc-800"
      aria-labelledby="recent-models-heading"
    >
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          <Clock className="h-3.5 w-3.5" />
          <h2 id="recent-models-heading">Recent Launch Codes</h2>
        </div>
        <button
          type="button"
          onClick={onClearHistory}
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-500 transition hover:bg-zinc-200/70 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        >
          <Trash2 className="h-3 w-3" />
          Clear history
        </button>
      </div>

      <div className="space-y-2">
        {items.map((item) => {
          const fileShort = item.config.file.split("/").pop() ?? item.config.file;
          const isCopied = copiedId === item.id;
          return (
            <div
              key={item.id}
              className="flex flex-col gap-2.5 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/60 sm:flex-row sm:items-center sm:justify-between"
            >
              <button
                type="button"
                onClick={() => onLoadItem(item)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-zinc-900 hover:text-amber-600 dark:text-zinc-100 dark:hover:text-amber-400">
                    {item.config.alias}
                  </span>
                  <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {item.config.gpu}
                  </span>
                  <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                    {formatContextLabel(item.config.ctx)} ctx
                  </span>
                </div>
                <div className="mt-0.5 truncate font-mono text-xs text-zinc-500 dark:text-zinc-400">
                  {fileShort}
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onLoadItem(item)}
                  className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Load
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy(item)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    isCopied
                      ? "bg-emerald-600 text-white"
                      : "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                  }`}
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
