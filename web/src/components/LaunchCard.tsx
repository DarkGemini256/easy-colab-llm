"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";
import { LaunchConfig } from "@/lib/launchCode";
import {
  estimateContextVramGb,
  formatContextLabel,
  GpuTier,
} from "@/lib/vram";

export const DEFAULT_COLAB_URL =
  "https://colab.research.google.com/github/DarkGemini256/easy-colab-llm/blob/main/launcher.ipynb";

export const DEFAULT_KAGGLE_NOTEBOOK_URL =
  "https://github.com/DarkGemini256/easy-colab-llm/blob/main/kaggle_launcher.ipynb";

type Platform = "colab" | "kaggle";

interface LaunchCardProps {
  launchCode: string;
  config: LaunchConfig;
  gpuTier: GpuTier;
  onBack: () => void;
  onStartOver: () => void;
}

export function LaunchCard({
  launchCode,
  config,
  gpuTier,
  onBack,
  onStartOver,
}: LaunchCardProps) {
  const [copied, setCopied] = useState(false);
  const [platform, setPlatform] = useState<Platform>("colab");

  const colabUrl =
    process.env.NEXT_PUBLIC_COLAB_URL?.trim() || DEFAULT_COLAB_URL;

  const isPlaceholderUrl = colabUrl.includes("YOUR_GITHUB_USERNAME");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(launchCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for older mobile webviews
      const textarea = document.createElement("textarea");
      textarea.value = launchCode;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <section className="animate-fade-in space-y-6" aria-labelledby="step-launch-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <h2
            id="step-launch-heading"
            className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-2xl"
          >
            Your Launch Code is ready
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Same Launch Code works on both Google Colab and Kaggle — pick where you want to run it.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Change quant
          </button>
          <button
            type="button"
            onClick={onStartOver}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Start over
          </button>
        </div>
      </div>

      {/* Platform Switcher: Google Colab vs Kaggle */}
      <div
        role="tablist"
        aria-label="Choose GPU notebook platform"
        className="grid grid-cols-2 gap-2 rounded-2xl border border-zinc-200 bg-zinc-100/80 p-1.5 dark:border-zinc-800 dark:bg-zinc-900/70"
      >
        <button
          id="platform-colab-tab"
          role="tab"
          type="button"
          aria-selected={platform === "colab"}
          onClick={() => setPlatform("colab")}
          className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            platform === "colab"
              ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          }`}
        >
          Google Colab
        </button>
        <button
          id="platform-kaggle-tab"
          role="tab"
          type="button"
          aria-selected={platform === "kaggle"}
          onClick={() => setPlatform("kaggle")}
          className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            platform === "kaggle"
              ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          }`}
        >
          Kaggle (30 hrs/wk free)
        </button>
      </div>

      {/* Config Summary Strip */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/70 sm:grid-cols-4">
        <div className="min-w-0">
          <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Model Alias
          </div>
          <div className="mt-0.5 truncate font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {config.alias}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Required GPU
          </div>
          <div className="mt-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {gpuTier.label}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Min VRAM
          </div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            ~{config.min_vram_gb} GB
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Context
          </div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {formatContextLabel(config.ctx)}
            <span className="ml-1 text-[10px] font-normal text-zinc-500 dark:text-zinc-400">
              ({config.ctx.toLocaleString()})
            </span>
          </div>
        </div>
      </div>

      {config.ctx > 32768 && (
        <p className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <span>
            <strong className="font-semibold">
              High context selected ({formatContextLabel(config.ctx)} tokens, ~
              {estimateContextVramGb(config.ctx).toFixed(1)} GB estimated KV cache):
            </strong>{" "}
            the model must support this context length, and it may need more VRAM than{" "}
            {gpuTier.label} has. If the server fails to start or runs out of memory, choose a
            smaller context window, a smaller quant, a bigger GPU, or enable{" "}
            <code className="font-mono">ENABLE_CPU_OFFLOAD</code> in the notebook.
          </span>
        </p>
      )}

      {/* Single Launch Code Box */}
      <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Single Launch Code
          </span>
          <span className="font-mono text-[11px] text-zinc-500">
            {config.file.split("/").pop()}
          </span>
        </div>

        <div className="max-h-28 overflow-y-auto break-all rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 font-mono text-xs leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-emerald-300">
          {launchCode}
        </div>

        {/* Primary Action Buttons */}
        <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
          <button
            id="copy-launch-code-button"
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold transition ${
              copied
                ? "bg-emerald-600 text-white hover:bg-emerald-500"
                : "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            }`}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 stroke-[2.5]" />
                Copied Launch Code!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy Launch Code
              </>
            )}
          </button>

          {platform === "colab" ? (
            <a
              id="open-in-colab-button"
              href={colabUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400"
            >
              Open in Colab
              <ExternalLink className="h-4 w-4" />
            </a>
          ) : (
            <a
              id="open-kaggle-notebook-button"
              href={DEFAULT_KAGGLE_NOTEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400"
            >
              Get Kaggle Notebook
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>

        {platform === "colab" && isPlaceholderUrl && (
          <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            <span>
              Set <code className="font-mono font-semibold">NEXT_PUBLIC_COLAB_URL</code>{" "}
              in Vercel to point to your GitHub{" "}
              <code className="font-mono">launcher.ipynb</code> URL.
            </span>
          </p>
        )}
      </div>

      {/* Plain-English 3-Step Checklist */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/70">
        {platform === "colab" ? (
          <>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              What to do in Google Colab
            </h3>
            <ol className="mt-3.5 space-y-3 text-sm text-zinc-600 dark:text-zinc-400">
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-xs font-bold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                  1
                </span>
                <span>
                  In Colab, tap{" "}
                  <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Runtime → Change runtime type
                  </strong>{" "}
                  and select{" "}
                  <strong className="font-semibold text-amber-600 dark:text-amber-400">
                    {gpuTier.colabMenuName}
                  </strong>
                  .
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-xs font-bold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                  2
                </span>
                <span>
                  Paste your Launch Code into the{" "}
                  <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                    LAUNCH_CODE
                  </code>{" "}
                  box and tap <strong className="font-semibold text-zinc-900 dark:text-zinc-100">Play (▶)</strong>.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-xs font-bold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                  3
                </span>
                <span>
                  When finished, go to{" "}
                  <strong className="font-semibold text-zinc-900 dark:text-zinc-100">
                    Runtime → Disconnect and delete runtime
                  </strong>{" "}
                  so your GPU stops billing.
                </span>
              </li>
            </ol>
          </>
        ) : (
          <>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              What to do in Kaggle (Free 30 hrs/week GPU)
            </h3>
            <ol className="mt-3.5 space-y-3 text-sm text-zinc-600 dark:text-zinc-400">
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-xs font-bold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                  1
                </span>
                <span>
                  Click <strong className="font-semibold text-zinc-900 dark:text-zinc-100">Get Kaggle Notebook</strong>, download{" "}
                  <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                    kaggle_launcher.ipynb
                  </code>
                  , and import it into{" "}
                  <a
                    href="https://www.kaggle.com/code"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-amber-600 underline decoration-amber-500/40 underline-offset-2 hover:text-amber-500 dark:text-amber-400"
                  >
                    kaggle.com/code
                  </a>
                  .
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-xs font-bold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                  2
                </span>
                <span>
                  In the right-hand <strong className="font-semibold text-zinc-900 dark:text-zinc-100">Settings</strong> panel, set{" "}
                  <strong className="font-semibold text-amber-600 dark:text-amber-400">Accelerator → GPU T4 x2</strong> and turn{" "}
                  <strong className="font-semibold text-amber-600 dark:text-amber-400">Internet → ON</strong>. Then paste your Launch Code into{" "}
                  <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                    LAUNCH_CODE
                  </code>{" "}
                  and click <strong className="font-semibold text-zinc-900 dark:text-zinc-100">Run (▶)</strong>.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-xs font-bold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
                  3
                </span>
                <span>
                  When finished, click <strong className="font-semibold text-zinc-900 dark:text-zinc-100">Stop Session</strong> in Kaggle to preserve your free weekly GPU quota.
                </span>
              </li>
            </ol>
          </>
        )}
      </div>
    </section>
  );
}
