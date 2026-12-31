"use client";

import React from "react";
import { ArrowLeft, Cpu, Check } from "lucide-react";
import { GPU_TIERS, GpuTierId } from "@/lib/vram";

interface GpuSelectorProps {
  selectedGpu: GpuTierId;
  recommendedGpu?: string;
  repoId: string;
  onSelectGpu: (gpuId: GpuTierId) => void;
  onBack: () => void;
}

export function GpuSelector({
  selectedGpu,
  recommendedGpu,
  repoId,
  onSelectGpu,
  onBack,
}: GpuSelectorProps) {
  return (
    <section className="animate-fade-in space-y-6" aria-labelledby="step-gpu-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <h2
            id="step-gpu-heading"
            className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-2xl"
          >
            Select your Google Colab GPU
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Showing VRAM fit for{" "}
            <span className="font-mono text-xs font-medium text-zinc-800 dark:text-zinc-200">
              {repoId}
            </span>
            . We automatically reserve headroom for context cache.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Change model
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {GPU_TIERS.map((tier) => {
          const isSelected = selectedGpu === tier.id;
          const isRecommended = recommendedGpu === tier.id;
          return (
            <button
              key={tier.id}
              id={`gpu-tier-${tier.id}`}
              type="button"
              onClick={() => onSelectGpu(tier.id)}
              className={`group relative flex flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                isSelected
                  ? "border-amber-500 bg-amber-50/70 ring-1 ring-amber-500/30 dark:border-amber-500 dark:bg-amber-950/20"
                  : "border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                        isSelected
                          ? "bg-amber-500 text-zinc-950"
                          : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                      }`}
                    >
                      <Cpu className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                        {tier.label}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        {tier.availability}
                      </div>
                    </div>
                  </div>
                  {isSelected ? (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-zinc-950">
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    </span>
                  ) : isRecommended ? (
                    <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      Suggested
                    </span>
                  ) : null}
                </div>

                <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {tier.note}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3 font-mono text-xs dark:border-zinc-800/80">
                <span className="text-zinc-500 dark:text-zinc-400">
                  Safe weight limit
                </span>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  ~{tier.safeLimitGb.toFixed(1)} GB
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
