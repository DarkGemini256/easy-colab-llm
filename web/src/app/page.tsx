"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun, Terminal, Check } from "lucide-react";
import catalogModels from "@/data/models.json";
import { ModelPicker, CatalogModel } from "@/components/ModelPicker";
import { GpuSelector } from "@/components/GpuSelector";
import { QuantList } from "@/components/QuantList";
import { LaunchCard } from "@/components/LaunchCard";
import { RecentModels, RecentLaunchItem } from "@/components/RecentModels";
import {
  deriveModelAlias,
  fetchGgufFiles,
  HfGgufFile,
} from "@/lib/huggingface";
import { getGpuTier, GpuTierId } from "@/lib/vram";
import { encodeLaunchCode, LaunchConfig } from "@/lib/launchCode";

const STORAGE_KEY = "easy-colab-llm:recent-v1";
const THEME_KEY = "easy-colab-llm:theme";

type WizardStep = 1 | 2 | 3 | 4;

const STEPS: { id: WizardStep; label: string; short: string }[] = [
  { id: 1, label: "Model", short: "Model" },
  { id: 2, label: "GPU", short: "GPU" },
  { id: 3, label: "Quant", short: "Quant" },
  { id: 4, label: "Launch Code", short: "Launch" },
];

export default function HomePage() {
  const [step, setStep] = useState<WizardStep>(1);
  const [isDark, setIsDark] = useState(true);

  const [repoId, setRepoId] = useState("");
  const [alias, setAlias] = useState("");
  const [recommendedGpu, setRecommendedGpu] = useState<string | undefined>();
  const [selectedGpu, setSelectedGpu] = useState<GpuTierId>("L4");
  const [ctx, setCtx] = useState(8192);
  const [temp, setTemp] = useState(0.7);
  const [topP, setTopP] = useState(0.95);

  const [files, setFiles] = useState<HfGgufFile[]>([]);
  const [selectedFile, setSelectedFile] = useState("");
  const [selectedMinVram, setSelectedMinVram] = useState(20);
  const [launchCode, setLaunchCode] = useState("");
  const [launchConfig, setLaunchConfig] = useState<LaunchConfig | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentItems, setRecentItems] = useState<RecentLaunchItem[]>([]);

  // Load saved recent launches and theme preference on mount
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as RecentLaunchItem[];
        if (Array.isArray(parsed)) {
          setRecentItems(parsed.slice(0, 5));
        }
      }
    } catch {
      // Ignore storage errors
    }

    try {
      const savedTheme = window.localStorage.getItem(THEME_KEY);
      const dark = savedTheme ? savedTheme === "dark" : true;
      setIsDark(dark);
      document.documentElement.classList.toggle("dark", dark);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      window.localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  };

  const saveRecentLaunch = (config: LaunchConfig, code: string) => {
    const newItem: RecentLaunchItem = {
      id: `${config.repo}:${config.file}:${config.gpu}:${config.ctx}`,
      savedAt: new Date().toISOString(),
      launchCode: code,
      config,
    };
    setRecentItems((prev) => {
      const next = [newItem, ...prev.filter((i) => i.id !== newItem.id)].slice(
        0,
        5
      );
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleSelectCatalogModel = async (model: CatalogModel) => {
    setError(null);
    setLoading(true);
    try {
      const result = await fetchGgufFiles(model.repo);
      setRepoId(result.repoId);
      setFiles(result.files);
      setAlias(model.alias);
      setCtx(model.ctx);
      setTemp(model.temp);
      setTopP(model.top_p);
      setRecommendedGpu(model.recommended_gpu);
      const recTier = getGpuTier(model.recommended_gpu);
      setSelectedGpu(recTier.id);
      setSelectedFile("");
      setStep(2);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load model files."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFetchCustomRepo = async (repoInput: string) => {
    setError(null);
    setLoading(true);
    try {
      const result = await fetchGgufFiles(repoInput);
      const matchingCatalog = (catalogModels as CatalogModel[]).find(
        (m) => m.repo.toLowerCase() === result.repoId.toLowerCase()
      );
      setRepoId(result.repoId);
      setFiles(result.files);
      setAlias(matchingCatalog?.alias ?? deriveModelAlias(result.repoId));
      setCtx(matchingCatalog?.ctx ?? 8192);
      setTemp(matchingCatalog?.temp ?? 0.7);
      setTopP(matchingCatalog?.top_p ?? 0.95);
      setRecommendedGpu(matchingCatalog?.recommended_gpu);
      if (matchingCatalog?.recommended_gpu) {
        setSelectedGpu(getGpuTier(matchingCatalog.recommended_gpu).id);
      }
      setSelectedFile("");
      setStep(2);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not fetch GGUF files from Hugging Face."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSelectGpu = (gpuId: GpuTierId) => {
    setSelectedGpu(gpuId);
    setStep(3);
  };

  const handleSelectFile = (file: HfGgufFile, minVramGb: number) => {
    const config: LaunchConfig = {
      repo: repoId,
      file: file.path,
      alias: alias || deriveModelAlias(repoId),
      gpu: selectedGpu,
      min_vram_gb: minVramGb,
      ctx,
      temp,
      top_p: topP,
    };
    const code = encodeLaunchCode(config);
    setSelectedFile(file.path);
    setSelectedMinVram(minVramGb);
    setLaunchConfig(config);
    setLaunchCode(code);
    saveRecentLaunch(config, code);
    setStep(4);
  };

  const handleLoadRecent = (item: RecentLaunchItem) => {
    const tier = getGpuTier(item.config.gpu);
    setRepoId(item.config.repo);
    setAlias(item.config.alias);
    setSelectedGpu(tier.id);
    setSelectedFile(item.config.file);
    setSelectedMinVram(item.config.min_vram_gb);
    setCtx(item.config.ctx);
    setTemp(item.config.temp);
    setTopP(item.config.top_p);
    setLaunchConfig(item.config);
    setLaunchCode(item.launchCode);
    setStep(4);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleClearHistory = () => {
    setRecentItems([]);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const handleStartOver = () => {
    setStep(1);
    setError(null);
    setSelectedFile("");
    setLaunchCode("");
    setLaunchConfig(null);
  };

  const canJumpToStep = (target: WizardStep) => {
    if (target === 1) return true;
    if (target === 2) return files.length > 0;
    if (target === 3) return files.length > 0;
    if (target === 4) return Boolean(launchCode && launchConfig);
    return false;
  };

  const activeGpuTier = getGpuTier(selectedGpu);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 transition-colors dark:bg-zinc-950 dark:text-zinc-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-zinc-200/80 bg-zinc-50/90 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/90">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={handleStartOver}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500 text-zinc-950">
              <Terminal className="h-4 w-4 stroke-[2.5]" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Easy Colab LLM
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                One-click GGUF API on Colab
              </div>
            </div>
          </button>

          <button
            id="theme-toggle-button"
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
        {/* Intro Heading */}
        <div className="mb-8 space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            Run any Hugging Face GGUF model on Google Colab
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-base">
            Pick a model, match your Colab GPU, and get a private OpenAI-compatible{" "}
            <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-xs text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
              /v1
            </code>{" "}
            endpoint for Cursor, Cline, Continue, or Python—no server coding required.
          </p>
        </div>

        {/* 4-Step Progress Indicator */}
        <nav aria-label="Wizard progress" className="mb-8">
          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((item) => {
              const isCurrent = step === item.id;
              const isDone = step > item.id && canJumpToStep(item.id);
              const clickable = canJumpToStep(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    disabled={!clickable}
                    onClick={() => clickable && setStep(item.id)}
                    className={`flex w-full items-center gap-2 rounded-xl border px-2.5 py-2.5 text-left transition sm:px-3 ${
                      isCurrent
                        ? "border-amber-500 bg-amber-50 text-zinc-900 dark:bg-amber-950/30 dark:text-zinc-50"
                        : isDone
                          ? "border-emerald-300/70 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-emerald-900/70 dark:bg-zinc-900/60 dark:text-zinc-200"
                          : "cursor-not-allowed border-zinc-200 bg-zinc-100/60 text-zinc-400 dark:border-zinc-800/70 dark:bg-zinc-900/30 dark:text-zinc-500"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                        isCurrent
                          ? "bg-amber-500 text-zinc-950"
                          : isDone
                            ? "bg-emerald-500 text-white"
                            : "bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                      }`}
                    >
                      {isDone ? <Check className="h-3 w-3 stroke-[3]" /> : item.id}
                    </span>
                    <span className="truncate text-xs font-semibold">
                      <span className="hidden sm:inline">{item.label}</span>
                      <span className="sm:hidden">{item.short}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Active Wizard Step */}
        {step === 1 && (
          <ModelPicker
            models={catalogModels as CatalogModel[]}
            selectedRepo={repoId}
            loading={loading}
            error={error}
            onSelectCatalogModel={handleSelectCatalogModel}
            onFetchCustomRepo={handleFetchCustomRepo}
          />
        )}

        {step === 2 && (
          <GpuSelector
            selectedGpu={selectedGpu}
            recommendedGpu={recommendedGpu}
            repoId={repoId}
            onSelectGpu={handleSelectGpu}
            onBack={() => setStep(1)}
          />
        )}

        {step === 3 && (
          <QuantList
            files={files}
            gpuTier={activeGpuTier}
            ctx={ctx}
            selectedFile={selectedFile}
            onSelectFile={handleSelectFile}
            onCtxChange={setCtx}
            onBack={() => setStep(2)}
          />
        )}

        {step === 4 && launchConfig && launchCode && (
          <LaunchCard
            launchCode={launchCode}
            config={launchConfig}
            gpuTier={getGpuTier(launchConfig.gpu)}
            onBack={() => {
              if (files.length > 0) {
                setStep(3);
              } else {
                handleFetchCustomRepo(launchConfig.repo);
              }
            }}
            onStartOver={handleStartOver}
          />
        )}

        {/* Recent Models History */}
        <RecentModels
          items={recentItems}
          onLoadItem={handleLoadRecent}
          onClearHistory={handleClearHistory}
        />

        {/* Hidden state sanity usage for unused setter prevention */}
        <span className="sr-only" data-min-vram={selectedMinVram} />
      </main>

      <footer className="border-t border-zinc-200 py-6 text-center text-xs text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400">
        Open-source MIT • Runs directly in your browser &amp; Google Colab — no API keys or backend required.
      </footer>
    </div>
  );
}
