export interface HfGgufFile {
  path: string;
  size: number;
  isSplitPart: boolean;
  splitLabel?: string;
}

interface HfTreeEntry {
  type?: string;
  path?: string;
  size?: number;
  lfs?: {
    size?: number;
  };
}

/**
 * Normalize either a raw Hugging Face repo ID (`owner/repo-name`)
 * or a full URL (`https://huggingface.co/owner/repo-name/...`).
 */
export function normalizeHfRepo(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("Please enter a Hugging Face repository URL or ID (owner/repo).");
  }

  let candidate = trimmed;

  // Strip protocol & huggingface.co host if present
  if (/^https?:\/\//i.test(candidate)) {
    let url: URL;
    try {
      url = new URL(candidate);
    } catch {
      throw new Error("That does not look like a valid URL. Example: https://huggingface.co/owner/model-GGUF");
    }
    const host = url.hostname.toLowerCase();
    if (host !== "huggingface.co" && host !== "www.huggingface.co" && host !== "hf.co") {
      throw new Error("Please paste a link from huggingface.co (or a repo ID like owner/model-GGUF).");
    }
    candidate = url.pathname;
  } else if (/^(www\.)?(huggingface\.co|hf\.co)\//i.test(candidate)) {
    candidate = candidate.replace(/^(www\.)?(huggingface\.co|hf\.co)\//i, "");
  }

  // Remove leading/trailing slashes and split
  const parts = candidate
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .filter(Boolean);

  if (parts.length < 2) {
    throw new Error(
      "Could not find owner and repository name. Use the format owner/model-name (for example: bartowski/Qwen2.5-Coder-14B-Instruct-GGUF)."
    );
  }

  const owner = parts[0];
  const repo = parts[1];
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
    throw new Error("The repository name contains unsupported characters.");
  }

  return `${owner}/${repo}`;
}

/**
 * Derive a clean short model alias from a Hugging Face repo ID.
 */
export function deriveModelAlias(repoId: string): string {
  const name = repoId.split("/")[1] ?? repoId;
  return name
    .replace(/-GGUF$/i, "")
    .replace(/_GGUF$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "custom-model";
}

function parseSplitInfo(filename: string): { isSplitPart: boolean; part?: number; total?: number } {
  const match = filename.match(/-(\d{5})-of-(\d{5})\.gguf$/i);
  if (!match) {
    return { isSplitPart: false };
  }
  return {
    isSplitPart: true,
    part: parseInt(match[1], 10),
    total: parseInt(match[2], 10),
  };
}

/**
 * Fetch all `.gguf` files and exact byte sizes directly from the public
 * Hugging Face Hub API in the browser.
 */
export async function fetchGgufFiles(repoInput: string): Promise<{
  repoId: string;
  files: HfGgufFile[];
}> {
  const repoId = normalizeHfRepo(repoInput);
  const treeUrl = `https://huggingface.co/api/models/${encodeURIComponent(
    repoId.split("/")[0]
  )}/${encodeURIComponent(repoId.split("/")[1])}/tree/main?recursive=true`;

  let entries: HfTreeEntry[] | null = null;
  let res: Response;

  try {
    res = await fetch(treeUrl, {
      headers: { Accept: "application/json" },
    });
  } catch {
    throw new Error(
      "Could not reach Hugging Face. Check your internet connection and try again."
    );
  }

  if (res.status === 401 || res.status === 403) {
    throw new Error(
      `"${repoId}" is private or gated. Easy Colab LLM only works with public Hugging Face GGUF repos without a login token.`
    );
  }

  if (res.status === 404) {
    throw new Error(
      `Repository "${repoId}" was not found on Hugging Face. Double-check the spelling or URL.`
    );
  }

  if (!res.ok) {
    // Fallback to /api/models/{repo}?blobs=true
    const fallbackUrl = `https://huggingface.co/api/models/${repoId}?blobs=true`;
    const fbRes = await fetch(fallbackUrl, {
      headers: { Accept: "application/json" },
    });
    if (fbRes.status === 401 || fbRes.status === 403) {
      throw new Error(
        `"${repoId}" is private or gated. Please pick a public GGUF repository.`
      );
    }
    if (!fbRes.ok) {
      throw new Error(
        `Hugging Face returned HTTP ${fbRes.status} for "${repoId}". Please try again in a moment.`
      );
    }
    const meta = (await fbRes.json()) as {
      siblings?: { rfilename: string; size?: number; lfs?: { size?: number } }[];
    };
    entries = (meta.siblings ?? []).map((s) => ({
      type: "file",
      path: s.rfilename,
      size: s.lfs?.size ?? s.size ?? 0,
    }));
  } else {
    entries = (await res.json()) as HfTreeEntry[];
  }

  const rawGguf = (entries ?? [])
    .filter(
      (item) =>
        item.path &&
        item.path.toLowerCase().endsWith(".gguf") &&
        (item.type === undefined || item.type === "file")
    )
    .map((item) => ({
      path: item.path as string,
      size: Number(item.lfs?.size ?? item.size ?? 0),
    }))
    .filter((item) => item.size > 0);

  if (rawGguf.length === 0) {
    throw new Error(
      `No .gguf files were found in "${repoId}". Make sure you picked a GGUF quantized repository (often ending in -GGUF).`
    );
  }

  // Group multi-part split files cleanly: keep only part 00001 with combined size labeled
  const groupedSizes = new Map<string, number>();
  const nonSplit: HfGgufFile[] = [];
  const firstParts: { file: { path: string; size: number }; groupKey: string; total: number }[] = [];

  for (const file of rawGguf) {
    // Skip multimodal projector files unless there are no LLM weights
    const split = parseSplitInfo(file.path);
    if (split.isSplitPart && split.part && split.total) {
      const groupKey = file.path.replace(/-\d{5}-of-\d{5}\.gguf$/i, "");
      groupedSizes.set(groupKey, (groupedSizes.get(groupKey) ?? 0) + file.size);
      if (split.part === 1) {
        firstParts.push({ file, groupKey, total: split.total });
      }
    } else {
      nonSplit.push({
        path: file.path,
        size: file.size,
        isSplitPart: false,
      });
    }
  }

  const splitEntries: HfGgufFile[] = firstParts.map(({ file, groupKey, total }) => ({
    path: file.path,
    size: groupedSizes.get(groupKey) ?? file.size,
    isSplitPart: true,
    splitLabel: `${total}-part split (auto-downloaded together)`,
  }));

  // Filter out mmproj files when regular model weights exist
  const combined = [...nonSplit, ...splitEntries];
  const nonMmproj = combined.filter(
    (f) => !/mmproj/i.test(f.path.split("/").pop() ?? f.path)
  );

  return {
    repoId,
    files: nonMmproj.length > 0 ? nonMmproj : combined,
  };
}
