"use client";

import React from "react";
import { ArrowLeft, Check, AlertTriangle, Ban, Sparkles } from "lucide-react";
import { HfGgufFile } from "@/lib/huggingface";
import {
  estimateContextVramGb,
  evaluateQuantFit,
  formatBytes,
  formatContextLabel,
  GpuTier,
  FitStatus,
} from "@/lib/vram";

interface QuantListProps {
  files: HfGgufFile[];
  gpuTier: GpuTier;
  ctx: number;
  selectedFile: string;
  onSelectFile: (file: HfGgufFile, minVramGb: number) => void;
  onCtxChange: (ctx: number) => void;
  onBack: () => void;
}

// Context presets from 4K up to 1M tokens. Very large contexts require a model
// that was trained/supports them and substantially more VRAM for the KV cache.
const CTX_OPTIONS = [
  4096,
  8192,
  16384,
  32768,
  65536,
  131072,
  262144,
  1048576,
];

function statusStyles(status: FitStatus): {
  badge: string;
  bar: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case "recommended":
      return {
        badge:
          "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800",
        bar: "bg-emerald-500",
        icon: <Sparkles className="h-3 w-3" />,
      };
    case "fits":
      return {
        badge:
          "bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
        bar: "bg-emerald-500/80",
        icon: <Check className="h-3 w-3" />,
      };
    case "tight":
      return {
        badge:
          "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
        bar: "bg-amber-500",
        icon: <AlertTriangle className="h-3 w-3" />,
      };
    case "context-warning":
      return {
        badge:
          "bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800",
        bar: "bg-orange-500",
        icon: <AlertTriangle className="h-3 w-3" />,
      };
    case "too-large":
      return {
        badge:
          "bg-red-100 text-red-800 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900",
        bar: "bg-red-500",
        icon: <Ban className="h-3 w-3" />,
      };
  }
}

export function QuantList({
  files,
  gpuTier,
  ctx,
  selectedFile,
  onSelectFile,
  onCtxChange,
  onBack,
}: QuantListProps) {
  const evaluated = evaluateQuantFit(files, gpuTier, ctx);
  const fittingCount = evaluated.filter((f) => !f.fit.disabled).length;
  const ctxVramGb = estimateContextVramGb(ctx);
  const isHighContext = ctx > 32768;
  const hasContextRisk = evaluated.some(
    (f) => f.fit.status === "context-warning"
  );

  return (
    <section className="animate-fade-in space-y-5" aria-labelledby="step-quant-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <h2
            id="step-quant-heading"
            className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-2xl"
          >
            Pick a quantization size
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Showing <span className="font-medium text-zinc-900 dark:text-zinc-100">{fittingCount}</span> of{" "}
            {evaluated.length} selectable files for{" "}
            <span className="font-medium text-zinc-900 dark:text-zinc-100">{gpuTier.label}</span>{" "}
            (safe VRAM budget ~{gpuTier.safeLimitGb.toFixed(1)} GB, including context cache).
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Change GPU
        </button>
      </div>

      {/* Context Length Selector */}
      <div className="space-y-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              Context Window
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Larger context uses more VRAM for the KV cache. Pick what your model and GPU can handle.
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CTX_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => onCtxChange(opt)}
                title={`${opt.toLocaleString()} tokens`}
                className={`rounded-lg px-2.5 py-1.5 font-mono text-xs font-medium transition ${
                  ctx === opt
                    ? "bg-amber-500 text-zinc-950"
                    : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                }`}
              >
                {formatContextLabel(opt)}
              </button>
            ))}
          </div>
        </div>

        {isHighContext && (
          <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span>
              <strong className="font-semibold">
                {formatContextLabel(ctx)} context (~{ctxVramGb.toFixed(1)} GB estimated KV cache
                for a typical model):
              </strong>{" "}
              make sure the model card supports {formatContextLabel(ctx)} tokens. 256K and 1M contexts
              need a model built for them and can exceed a single GPU&apos;s VRAM — 1M may only fit
              small or efficient-attention models, or run with CPU offload.
              {hasContextRisk &&
                " Quants marked “Context Risk” may OOM at this context on the selected GPU."}
            </span>
          </p>
        )}
      </div>

      {/* File List */}
      <div className="space-y-2.5">
        {evaluated.map((item) => {
          const isSelected = selectedFile === item.path;
          const styles = statusStyles(item.fit.status);
          const barWidth = Math.min(100, Math.max(4, item.fit.utilizationPct));
          const displayName = item.path.split("/").pop() ?? item.path;

          return (
            <button
              key={item.path}
              type="button"
              disabled={item.fit.disabled}
              onClick={() => onSelectFile(item, item.fit.minVramGb)}
              className={`w-full rounded-2xl border p-4 text-left transition-all ${
                item.fit.disabled
                  ? "cursor-not-allowed border-zinc-200/70 bg-zinc-100/60 opacity-60 dark:border-zinc-800/60 dark:bg-zinc-900/30"
                  : isSelected
                    ? "border-amber-500 bg-amber-50/70 ring-1 ring-amber-500/30 dark:border-amber-500 dark:bg-amber-950/20"
                    : item.fit.status === "recommended"
                      ? "border-emerald-300 bg-white hover:border-emerald-400 hover:shadow-sm dark:border-emerald-800/80 dark:bg-zinc-900/80 dark:hover:border-emerald-700"
                      : "border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700"
              }`}
            >
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${styles.badge}`}
                    >
                      {styles.icon}
                      {item.fit.badgeLabel}
                    </span>
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {item.fit.quantLabel}
                    </span>
                    {item.isSplitPart && item.splitLabel && (
                      <span className="rounded-md bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                        {item.splitLabel}
                      </span>
                    )}
                  </div>
                  <div className="truncate font-mono text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {displayName}
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    {item.fit.note}
                  </p>
                </div>

                <div className="flex shrink-0 flex-row items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1.5">
                  <div className="font-mono text-base font-semibold text-zinc-900 dark:text-zinc-50">
                    {formatBytes(item.size)}
                  </div>
                  <div className="w-28 space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                      <div
                        className={`h-full rounded-full transition-all ${styles.bar}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <div className="text-right font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                      {item.fit.utilizationPct}% of {gpuTier.totalVramGb} GB
                    </div>
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
