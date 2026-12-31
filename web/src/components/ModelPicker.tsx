"use client";

import React, { useState } from "react";
import { ArrowRight, Code2, Globe, Loader2, Sparkles, Search, AlertCircle } from "lucide-react";

export interface CatalogModel {
  id: string;
  name: string;
  tagline: string;
  repo: string;
  alias: string;
  category: string;
  recommended_gpu: string;
  ctx: number;
  temp: number;
  top_p: number;
}

interface ModelPickerProps {
  models: CatalogModel[];
  selectedRepo: string;
  loading: boolean;
  error: string | null;
  onSelectCatalogModel: (model: CatalogModel) => void;
  onFetchCustomRepo: (repoInput: string) => void;
}

function getCategoryIcon(category: string) {
  switch (category.toLowerCase()) {
    case "coding":
      return <Code2 className="h-4 w-4" />;
    case "reasoning":
      return <Sparkles className="h-4 w-4" />;
    default:
      return <Globe className="h-4 w-4" />;
  }
}

export function ModelPicker({
  models,
  selectedRepo,
  loading,
  error,
  onSelectCatalogModel,
  onFetchCustomRepo,
}: ModelPickerProps) {
  const [customUrl, setCustomUrl] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");

  const categories = ["All", ...Array.from(new Set(models.map((m) => m.category)))];
  const filteredModels =
    categoryFilter === "All"
      ? models
      : models.filter((m) => m.category === categoryFilter);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUrl.trim() || loading) return;
    onFetchCustomRepo(customUrl);
  };

  return (
    <section className="animate-fade-in space-y-6" aria-labelledby="step-model-heading">
      <div className="space-y-1.5">
        <h2
          id="step-model-heading"
          className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-2xl"
        >
          Choose a model
        </h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Pick a curated starter model or paste any public Hugging Face GGUF repository URL.
        </p>
      </div>

      {/* Custom Hugging Face URL Input */}
      <form onSubmit={handleSubmit} className="space-y-2.5">
        <label
          htmlFor="hf-repo-input"
          className="block text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
        >
          Paste any Hugging Face GGUF URL or repo ID
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              id="hf-repo-input"
              type="text"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="e.g. bartowski/Qwen2.5-Coder-14B-Instruct-GGUF"
              className="w-full rounded-xl border border-zinc-300 bg-white py-3 pl-10 pr-4 font-mono text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
          </div>
          <button
            id="hf-fetch-button"
            type="submit"
            disabled={loading || !customUrl.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading...
              </>
            ) : (
              <>
                Fetch Files
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </form>

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
          <p className="leading-relaxed">{error}</p>
        </div>
      )}

      {/* Divider + Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-5 dark:border-zinc-800">
        <span className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Curated Starter Models
        </span>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                categoryFilter === cat
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "bg-zinc-200/70 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800/80 dark:text-zinc-300 dark:hover:bg-zinc-800"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Curated Model Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        {filteredModels.map((model, idx) => {
          const isSelected = selectedRepo === model.repo;
          const isFeatured = idx === 0 && categoryFilter === "All";
          return (
            <button
              key={model.id}
              id={`model-card-${model.id}`}
              type="button"
              disabled={loading}
              onClick={() => onSelectCatalogModel(model)}
              className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition-all disabled:opacity-60 ${
                isSelected
                  ? "border-amber-500 bg-amber-50/70 ring-1 ring-amber-500/30 dark:border-amber-500/80 dark:bg-amber-950/20"
                  : "border-zinc-200 bg-white hover:border-zinc-300 hover:shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700"
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {getCategoryIcon(model.category)}
                    {model.category}
                  </span>
                  <span className="font-mono text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {isFeatured ? "Featured • " : ""}Rec: {model.recommended_gpu}
                  </span>
                </div>
                <div>
                  <h3 className="text-base font-semibold text-zinc-900 group-hover:text-amber-600 dark:text-zinc-100 dark:group-hover:text-amber-400">
                    {model.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {model.tagline}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
                <span className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {model.repo}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-amber-500" />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
