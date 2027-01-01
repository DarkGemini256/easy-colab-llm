"""Reusable helpers for Easy Colab LLM launcher.

Handles COLAB1: Launch Code encoding/decoding, GPU detection and VRAM checks,
llama.cpp server process launching, Cloudflare Quick Tunnel setup, and
authenticated OpenAI-compatible health checks.
"""

from __future__ import annotations

import base64
import json
import os
import re
import secrets
import shutil
import subprocess
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Any

LAUNCH_CODE_PREFIX = "COLAB1:"

REQUIRED_FIELDS = (
    "repo",
    "file",
    "alias",
    "gpu",
    "min_vram_gb",
    "ctx",
    "temp",
    "top_p",
)


@dataclass
class LaunchConfig:
    repo: str
    file: str
    alias: str
    gpu: str
    min_vram_gb: float
    ctx: int
    temp: float
    top_p: float

    def to_dict(self) -> dict[str, Any]:
        return {
            "repo": self.repo,
            "file": self.file,
            "alias": self.alias,
            "gpu": self.gpu,
            "min_vram_gb": self.min_vram_gb,
            "ctx": self.ctx,
            "temp": self.temp,
            "top_p": self.top_p,
        }


def encode_launch_code(config: LaunchConfig | dict[str, Any]) -> str:
    """Encode a launch config dict or LaunchConfig into a COLAB1: string."""
    payload = config.to_dict() if isinstance(config, LaunchConfig) else dict(config)
    compact = json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    encoded = base64.urlsafe_b64encode(compact).decode("ascii").rstrip("=")
    return f"{LAUNCH_CODE_PREFIX}{encoded}"


def decode_launch_code(raw_code: str) -> LaunchConfig:
    """Decode and validate a COLAB1: launch code string.

    Accepts leading/trailing whitespace and missing Base64 padding.
    """
    if not isinstance(raw_code, str):
        raise ValueError("Launch Code must be a text string.")

    cleaned = raw_code.strip()
    # Allow accidental newlines/spaces pasted from mobile clipboards
    cleaned = "".join(cleaned.split())
    if not cleaned:
        raise ValueError(
            "Launch Code is empty. Go to the Easy Colab LLM web wizard, "
            "pick a model, tap 'Copy Launch Code', and paste it here."
        )

    if not cleaned.startswith(LAUNCH_CODE_PREFIX):
        raise ValueError(
            f"Invalid Launch Code format. It must start with '{LAUNCH_CODE_PREFIX}'. "
            "Please copy the full code from the Easy Colab LLM web app."
        )

    body = cleaned[len(LAUNCH_CODE_PREFIX) :]
    if not body:
        raise ValueError("Launch Code has no payload after 'COLAB1:'.")

    padding = "=" * (-len(body) % 4)
    try:
        decoded_bytes = base64.urlsafe_b64decode(body + padding)
        data = json.loads(decoded_bytes.decode("utf-8"))
    except Exception as exc:
        raise ValueError(f"Could not decode Launch Code data: {exc}") from exc

    if not isinstance(data, dict):
        raise ValueError("Decoded Launch Code payload must be a JSON object.")

    missing = [key for key in REQUIRED_FIELDS if key not in data or data[key] in (None, "")]
    if missing:
        raise ValueError(f"Launch Code is missing required fields: {', '.join(missing)}")

    return LaunchConfig(
        repo=str(data["repo"]).strip(),
        file=str(data["file"]).strip(),
        alias=str(data["alias"]).strip(),
        gpu=str(data["gpu"]).strip(),
        min_vram_gb=float(data["min_vram_gb"]),
        ctx=int(data["ctx"]),
        temp=float(data["temp"]),
        top_p=float(data["top_p"]),
    )


def detect_gpu() -> dict[str, Any]:
    """Return GPU info using nvidia-smi, summing VRAM across ALL visible GPUs."""
    try:
        output = subprocess.check_output(
            [
                "nvidia-smi",
                "--query-gpu=name,memory.total",
                "--format=csv,noheader,nounits",
            ],
            stderr=subprocess.STDOUT,
            text=True,
            timeout=15,
        ).strip()
    except FileNotFoundError as exc:
        raise RuntimeError(
            "No NVIDIA GPU detected (nvidia-smi not found). "
            "In Colab, go to Runtime -> Change runtime type and select a GPU."
        ) from exc
    except subprocess.CalledProcessError as exc:
        raise RuntimeError(
            f"GPU check failed: {exc.output.strip()}. "
            "In Colab, go to Runtime -> Change runtime type and select a GPU."
        ) from exc

    if not output:
        raise RuntimeError(
            "No GPU reported by nvidia-smi. "
            "In Colab, go to Runtime -> Change runtime type and select a GPU."
        )

    gpus: list[dict[str, Any]] = []
    for line in output.splitlines():
        line = line.strip()
        if not line:
            continue
        parts = [p.strip() for p in line.split(",")]
        if len(parts) < 2:
            continue
        vram_mib = float(parts[1])
        gpus.append(
            {
                "name": parts[0],
                "vram_mib": vram_mib,
                "vram_gb": round(vram_mib / 1024.0, 2),
            }
        )

    if not gpus:
        raise RuntimeError(
            "No GPU reported by nvidia-smi. "
            "In Colab, go to Runtime -> Change runtime type and select a GPU."
        )

    total_mib = sum(g["vram_mib"] for g in gpus)
    total_gb = round(sum(g["vram_gb"] for g in gpus), 2)
    if len(gpus) == 1:
        name = gpus[0]["name"]
    else:
        name = f"{len(gpus)} GPUs: " + " + ".join(
            f"{g['name']} ({g['vram_gb']:.1f} GB)" for g in gpus
        )
    return {
        "name": name,
        "vram_mib": total_mib,
        "vram_gb": total_gb,
        "gpu_count": len(gpus),
        "gpus": gpus,
    }


def estimate_context_vram_gb(ctx: int) -> float:
    """Rough KV-cache VRAM estimate (GB) for a typical 7B-14B model with f16 cache."""
    if ctx <= 8192:
        return 1.5
    if ctx <= 16384:
        return 2.1
    return round((ctx / 32768.0) * 3.2, 1)


def build_gpu_split_args(gpu_count: int) -> list[str]:
    """Return llama-server flags to layer-split across multiple GPUs.

    Two identical cards (e.g. Kaggle T4 x2) get an equal tensor split so layers
    are balanced instead of filling GPU 0 first.
    """
    if gpu_count <= 1:
        return []
    return [
        "--split-mode",
        "layer",
        "--tensor-split",
        ",".join(["1"] * gpu_count),
        "--main-gpu",
        "0",
    ]


def recommended_gpu_label(min_vram_gb: float, requested_gpu: str = "") -> str:
    """Provide a friendly recommendation string for Colab's runtime selector."""
    if requested_gpu:
        mapping = {
            "T4": "T4 GPU (15 GB)",
            "L4": "L4 GPU (24 GB)",
            "A100-40": "A100 GPU (40 GB)",
            "A100-80": "A100 GPU (80 GB)",
            "A100": "A100 GPU (40 GB or 80 GB)",
        }
        if requested_gpu in mapping:
            return mapping[requested_gpu]

    if min_vram_gb <= 14.5:
        return "T4 GPU (15 GB)"
    if min_vram_gb <= 23.0:
        return "L4 GPU (24 GB)"
    if min_vram_gb <= 39.0:
        return "A100 GPU (40 GB)"
    return "A100 GPU (80 GB)"


def validate_vram(
    detected_vram_gb: float,
    min_vram_gb: float,
    requested_gpu: str = "",
    allow_cpu_offload: bool = False,
) -> tuple[bool, str]:
    """Validate that the attached GPU has enough VRAM for the selected quant."""
    # Allow a 0.5 GiB cushion for reported vs nominal GiB differences (e.g. T4 = 14.7 GiB)
    if detected_vram_gb + 0.5 >= min_vram_gb:
        return True, f"GPU VRAM check passed ({detected_vram_gb:.1f} GB available, ~{min_vram_gb:.1f} GB required)."

    rec = recommended_gpu_label(min_vram_gb, requested_gpu)
    if allow_cpu_offload:
        return (
            True,
            f"Warning: {detected_vram_gb:.1f} GB VRAM is below the ~{min_vram_gb:.1f} GB target, "
            "but ENABLE_CPU_OFFLOAD is on so layers will spill to system RAM (slower).",
        )

    return (
        False,
        f"Not enough GPU memory! Detected {detected_vram_gb:.1f} GB VRAM, "
        f"but this model needs ~{min_vram_gb:.1f} GB.\n"
        f"Fix: Go to Runtime -> Change runtime type -> choose {rec}, "
        "then click Save and press Play again (or turn on ENABLE_CPU_OFFLOAD under Advanced).",
    )


def generate_api_key(custom_api_key: str = "") -> str:
    """Use the user's custom key if provided, otherwise generate a strong random key."""
    cleaned = custom_api_key.strip()
    return cleaned if cleaned else f"sk-colab-{secrets.token_hex(16)}"


def find_llama_server_binary() -> str | None:
    """Locate the llama-server binary after installation."""
    candidates = [
        shutil.which("llama-server"),
        os.path.expanduser("~/.llama-app/llama-server"),
        os.path.expanduser("~/.llama-app/llama"),
        "/root/.llama-app/llama-server",
        "/root/.llama-app/llama",
        "/usr/local/bin/llama-server",
    ]
    for path in candidates:
        if path and os.path.isfile(path) and os.access(path, os.X_OK):
            return path
    return None


def build_server_base_cmd(llama_bin: str) -> list[str]:
    """Return the base command for launching the OpenAI-compatible server.

    The unified llama.app binary (`llama`) requires the `serve` subcommand,
    while standalone `llama-server` accepts server flags directly.
    """
    if os.path.basename(llama_bin) == "llama":
        return [llama_bin, "serve"]
    return [llama_bin]


def poll_models_endpoint(
    base_url: str,
    api_key: str,
    timeout_seconds: int = 180,
    interval_seconds: float = 2.0,
    process: subprocess.Popen[Any] | None = None,
) -> tuple[bool, int | None, str]:
    """Poll `{base_url}/v1/models` with Bearer auth until HTTP 200 or timeout."""
    url = base_url.rstrip("/") + "/v1/models"
    deadline = time.time() + timeout_seconds
    last_error = ""
    last_status: int | None = None

    while time.time() < deadline:
        if process is not None and process.poll() is not None:
            return False, last_status, f"Server process exited early with code {process.returncode}."

        req = urllib.request.Request(
            url,
            headers={
                "Authorization": f"Bearer {api_key}",
                "User-Agent": "easy-colab-llm/1.0",
            },
            method="GET",
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                last_status = resp.status
                if resp.status == 200:
                    return True, 200, "OK"
                last_error = f"HTTP {resp.status}"
        except urllib.error.HTTPError as exc:
            last_status = exc.code
            last_error = f"HTTP {exc.code}: {exc.reason}"
        except Exception as exc:
            last_error = str(exc)

        time.sleep(interval_seconds)

    return False, last_status, last_error or "Timed out waiting for /v1/models"


def extract_tunnel_url(text: str) -> str | None:
    """Extract the https://*.trycloudflare.com URL from cloudflared output."""
    match = re.search(r"https://[a-zA-Z0-9-]+\.trycloudflare\.com", text)
    return match.group(0) if match else None


def tail_file(path: str, lines: int = 30) -> str:
    """Read the last N lines of a log file safely."""
    if not os.path.exists(path):
        return f"(Log file {path} not found.)"
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            content = f.readlines()
        return "".join(content[-lines:]).strip() or "(Log file is empty.)"
    except Exception as exc:
        return f"(Could not read log file: {exc})"
