export type GpuTierId = "T4" | "L4" | "A100-40" | "A100-80";

export interface GpuTier {
  id: GpuTierId;
  name: string;
  label: string;
  totalVramGb: number;
  safeLimitGb: number;
  tightLimitGb: number;
  colabMenuName: string;
  availability: string;
  note: string;
}

export const GPU_TIERS: GpuTier[] = [
  {
    id: "T4",
    name: "T4",
    label: "T4 (15 GB)",
    totalVramGb: 15,
    safeLimitGb: 12.5,
    tightLimitGb: 14.0,
    colabMenuName: "T4 GPU",
    availability: "Free tier & Pro",
    note: "Best for 7B–14B models (optional CPU/MoE offload for larger quants).",
  },
  {
    id: "L4",
    name: "L4",
    label: "L4 (24 GB)",
    totalVramGb: 24,
    safeLimitGb: 20.5,
    tightLimitGb: 22.8,
    colabMenuName: "L4 GPU",
    availability: "Colab Pro",
    note: "Sweet spot for 30B–32B coding models at high quality.",
  },
  {
    id: "A100-40",
    name: "A100",
    label: "A100 (40 GB)",
    totalVramGb: 40,
    safeLimitGb: 35.0,
    tightLimitGb: 38.0,
    colabMenuName: "A100 GPU (40 GB)",
    availability: "Colab Pro / Pro+",
    note: "Fastest for 32B Q8 or 70B compact quants.",
  },
  {
    id: "A100-80",
    name: "A100",
    label: "A100 (80 GB)",
    totalVramGb: 80,
    safeLimitGb: 72.0,
    tightLimitGb: 77.0,
    colabMenuName: "A100 GPU (80 GB)",
    availability: "Colab Pro+ High-RAM",
    note: "Handles 70B models at high precision with generous context.",
  },
];

export function getGpuTier(id: string): GpuTier {
  return GPU_TIERS.find((t) => t.id === id) ?? GPU_TIERS[1];
}

export type FitStatus = "recommended" | "fits" | "tight" | "too-large";

export interface QuantFitResult {
  status: FitStatus;
  badgeLabel: string;
  sizeGb: number;
  minVramGb: number;
  estimatedTotalGb: number;
  utilizationPct: number;
  qualityScore: number;
  quantLabel: string;
  note: string;
  disabled: boolean;
}

const BYTES_PER_GIB = 1024 * 1024 * 1024;

export function bytesToGb(bytes: number): number {
  return bytes / BYTES_PER_GIB;
}

export function formatBytes(bytes: number): string {
  const gb = bytesToGb(bytes);
  if (gb >= 1) {
    return `${gb.toFixed(2)} GB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(0)} MB`;
}

/**
 * Extract a friendly quantization tag (e.g., Q4_K_M, IQ4_NL, Q8_0) from a filename.
 */
export function extractQuantLabel(filename: string): string {
  const match = filename.match(
    /(UD-)?(I?Q[0-9]+(?:_[A-Z0-9]+)*|BF16|F16|FP16|F32)/i
  );
  return match ? match[0].toUpperCase() : "GGUF";
}

/**
 * Score quantization quality so we can automatically recommend the best
 * quant that fits comfortably within the selected GPU's safe VRAM limit.
 */
export function getQuantQualityScore(filename: string): number {
  const q = extractQuantLabel(filename);
  const table: [RegExp, number][] = [
    [/F32/i, 100],
    [/BF16|F16|FP16/i, 95],
    [/Q8_0/i, 90],
    [/Q6_K_XL|Q6_K_L/i, 85],
    [/Q6_K/i, 82],
    [/Q5_K_M|Q5_K_L/i, 76],
    [/Q5_K_S|Q5_0|Q5_1/i, 72],
    [/Q4_K_XL|Q4_K_L/i, 69],
    [/Q4_K_M/i, 66],
    [/IQ4_NL/i, 64],
    [/Q4_K_S|Q4_0|Q4_1/i, 60],
    [/IQ4_XS/i, 57],
    [/Q3_K_XL|Q3_K_L/i, 50],
    [/Q3_K_M/i, 46],
    [/IQ3_M/i, 43],
    [/Q3_K_S|IQ3_XS|IQ3_XXS/i, 38],
    [/Q2_K_XL|Q2_K_L/i, 32],
    [/Q2_K/i, 28],
    [/IQ2_M|IQ2_S|IQ2_XS|IQ2_XXS/i, 24],
    [/IQ1_M|IQ1_S/i, 14],
  ];
  for (const [pattern, score] of table) {
    if (pattern.test(q)) {
      return score;
    }
  }
  return 40;
}

/**
 * Estimate minimum VRAM required (weights + KV cache / runtime overhead).
 */
export function estimateMinVramGb(fileSizeGb: number, ctx = 8192): number {
  // Base runtime overhead (~1.2 GB) + context KV cache scaling
  const ctxOverhead = ctx >= 32768 ? 3.2 : ctx >= 16384 ? 2.1 : 1.5;
  const overhead = 1.2 + ctxOverhead;
  return Math.max(4, Math.ceil((fileSizeGb + overhead) * 2) / 2);
}

export function evaluateQuantFit<T extends { path: string; size: number }>(
  files: T[],
  tier: GpuTier,
  ctx = 8192
): (T & { fit: QuantFitResult })[] {
  const evaluated: (T & { fit: QuantFitResult })[] = files.map((file) => {
    const sizeGb = bytesToGb(file.size);
    const minVramGb = estimateMinVramGb(sizeGb, ctx);
    const qualityScore = getQuantQualityScore(file.path);
    const quantLabel = extractQuantLabel(file.path);
    const ctxHeadroom = Math.max(0.8, tier.totalVramGb - tier.safeLimitGb - 1.0);
    const estimatedTotalGb = sizeGb + ctxHeadroom;
    const utilizationPct = Math.min(
      140,
      Math.round((sizeGb / tier.totalVramGb) * 100)
    );

    let status: FitStatus;
    let badgeLabel: string;
    let note: string;
    let disabled = false;

    if (sizeGb <= tier.safeLimitGb) {
      status = "fits";
      badgeLabel = "Fits";
      note = `Comfortable fit on ${tier.label} with room for ${ctx.toLocaleString()} context.`;
    } else if (sizeGb <= tier.tightLimitGb) {
      status = "tight";
      badgeLabel = "Tight Fit";
      note = "Close to VRAM limit. Works best at 4K–8K context; reduce context if it OOMs.";
    } else {
      status = "too-large";
      badgeLabel = "Too Large";
      note =
        tier.id === "T4"
          ? "Exceeds T4 VRAM. Pick a smaller quant, switch to L4/A100, or enable CPU offload in Colab."
          : `Likely to run out of memory on ${tier.label}. Choose a smaller quant or a bigger GPU.`;
      disabled = true;
    }

    return {
      ...file,
      fit: {
        status,
        badgeLabel,
        sizeGb,
        minVramGb,
        estimatedTotalGb,
        utilizationPct,
        qualityScore,
        quantLabel,
        note,
        disabled,
      },
    };
  });

  // Pick the highest-quality file that fits comfortably (fallback to smallest tight fit)
  const comfortableCandidates = evaluated
    .filter((f) => f.fit.status === "fits")
    .sort((a, b) => {
      if (b.fit.qualityScore !== a.fit.qualityScore) {
        return b.fit.qualityScore - a.fit.qualityScore;
      }
      return b.fit.sizeGb - a.fit.sizeGb;
    });

  if (comfortableCandidates.length > 0) {
    const bestPath = comfortableCandidates[0].path;
    const target = evaluated.find((f) => f.path === bestPath);
    if (target) {
      target.fit.status = "recommended";
      target.fit.badgeLabel = "Recommended";
      target.fit.note = `Best quality quant that fits comfortably on ${tier.label}.`;
    }
  } else {
    const tightCandidates = evaluated
      .filter((f) => f.fit.status === "tight")
      .sort((a, b) => a.fit.sizeGb - b.fit.sizeGb);
    if (tightCandidates.length > 0) {
      tightCandidates[0].fit.status = "recommended";
      tightCandidates[0].fit.badgeLabel = "Recommended";
      tightCandidates[0].fit.note = `Smallest workable option for ${tier.label} (tight fit — keep context modest).`;
    }
  }

  // Sort: Recommended first, then Fits (best quality first), then Tight, then Too Large
  const rank: Record<FitStatus, number> = {
    recommended: 0,
    fits: 1,
    tight: 2,
    "too-large": 3,
  };

  return evaluated.sort((a, b) => {
    const rDiff = rank[a.fit.status] - rank[b.fit.status];
    if (rDiff !== 0) return rDiff;
    if (a.fit.status === "too-large") return a.fit.sizeGb - b.fit.sizeGb;
    if (b.fit.qualityScore !== a.fit.qualityScore) {
      return b.fit.qualityScore - a.fit.qualityScore;
    }
    return b.fit.sizeGb - a.fit.sizeGb;
  });
}
