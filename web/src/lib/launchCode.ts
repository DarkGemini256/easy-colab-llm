export const LAUNCH_CODE_PREFIX = "COLAB1:";

export interface LaunchConfig {
  repo: string;
  file: string;
  alias: string;
  gpu: string;
  min_vram_gb: number;
  ctx: number;
  temp: number;
  top_p: number;
}

const REQUIRED_FIELDS: (keyof LaunchConfig)[] = [
  "repo",
  "file",
  "alias",
  "gpu",
  "min_vram_gb",
  "ctx",
  "temp",
  "top_p",
];

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padding = "=".repeat((4 - (normalized.length % 4)) % 4);
  const padded = normalized + padding;
  if (typeof atob === "function") {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(padded, "base64"));
}

/**
 * Encode a LaunchConfig into the exact COLAB1: URL-safe base64 format
 * expected by launcher.ipynb and scripts/server_utils.py.
 */
export function encodeLaunchCode(config: LaunchConfig): string {
  const payload: LaunchConfig = {
    repo: config.repo.trim(),
    file: config.file.trim(),
    alias: config.alias.trim(),
    gpu: config.gpu.trim(),
    min_vram_gb: Number(config.min_vram_gb),
    ctx: Math.round(Number(config.ctx)),
    temp: Number(config.temp),
    top_p: Number(config.top_p),
  };
  const compactJson = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(compactJson);
  return `${LAUNCH_CODE_PREFIX}${bytesToBase64Url(bytes)}`;
}

/**
 * Decode and validate a COLAB1: launch code string.
 * Tolerates surrounding whitespace, line breaks, and missing Base64 padding.
 */
export function decodeLaunchCode(rawCode: string): LaunchConfig {
  if (typeof rawCode !== "string") {
    throw new Error("Launch Code must be a text string.");
  }
  const cleaned = rawCode.trim().replace(/\s+/g, "");
  if (!cleaned) {
    throw new Error("Launch Code is empty.");
  }
  if (!cleaned.startsWith(LAUNCH_CODE_PREFIX)) {
    throw new Error(
      `Invalid Launch Code. It must start with "${LAUNCH_CODE_PREFIX}".`
    );
  }
  const body = cleaned.slice(LAUNCH_CODE_PREFIX.length);
  if (!body) {
    throw new Error("Launch Code has no payload after COLAB1:.");
  }

  let parsed: Record<string, unknown>;
  try {
    const bytes = base64UrlToBytes(body);
    const jsonText = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const raw = JSON.parse(jsonText);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error("Payload is not a JSON object.");
    }
    parsed = raw as Record<string, unknown>;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Could not decode Launch Code: ${msg}`);
  }

  const missing = REQUIRED_FIELDS.filter(
    (key) => parsed[key] === undefined || parsed[key] === null || parsed[key] === ""
  );
  if (missing.length > 0) {
    throw new Error(
      `Launch Code is missing required fields: ${missing.join(", ")}`
    );
  }

  return {
    repo: String(parsed.repo).trim(),
    file: String(parsed.file).trim(),
    alias: String(parsed.alias).trim(),
    gpu: String(parsed.gpu).trim(),
    min_vram_gb: Number(parsed.min_vram_gb),
    ctx: Number(parsed.ctx),
    temp: Number(parsed.temp),
    top_p: Number(parsed.top_p),
  };
}
