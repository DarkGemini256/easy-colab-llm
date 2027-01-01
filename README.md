# Easy Colab LLM

Run large open-source Hugging Face GGUF models on Google Colab in one click—no coding or paid backend required. You get a private, password-protected OpenAI-compatible API endpoint (`Base URL`, `API Key`, and `Model Name`) ready for **Cursor, Cline, Continue, VS Code, or Python**.

[![Try It Live](https://img.shields.io/badge/Try%20It%20Live-easy--colab--llm.vercel.app-f59e0b?style=flat&logo=vercel&logoColor=white)](https://easy-colab-llm.vercel.app/)
[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/DarkGemini256/easy-colab-llm/blob/main/launcher.ipynb)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FDarkGemini256%2Feasy-colab-llm&root-directory=web&env=NEXT_PUBLIC_COLAB_URL)

**Live Web Wizard:** [easy-colab-llm.vercel.app](https://easy-colab-llm.vercel.app/)

---

## How It Works (3 Steps)

1. **Pick a model, GPU & context window in the web wizard:** Choose a curated starter model or paste any public Hugging Face GGUF repo URL, pick your GPU tier (`T4`, `L4`, `A100 40 GB`, or `A100 80 GB`), choose a context window from **4K up to 1M tokens** (256K and 1M included for long-context coding models — watch the KV-cache VRAM warning), and tap the best-fitting quant.
2. **Choose Google Colab or Kaggle & paste your Launch Code:** Tap **Copy Launch Code**, pick either **Google Colab** (`launcher.ipynb`) or **Kaggle** (`kaggle_launcher.ipynb`, 30 free GPU hrs/week), enable the GPU (plus **Internet → ON** on Kaggle), paste your `COLAB1:...` code, and click **Play / Run**.
3. **Copy your API credentials & stop when done:** When the green **DEPLOYED & RUNNING** card appears, paste your `Base URL`, `API Key`, and `Model Name` into Cursor, VS Code (Cline/Continue), OpenCode (`opencode.json`), or Python. **When finished, disconnect/stop the runtime** to save GPU hours.

---

## Repository Structure

```text
easy-colab-llm/
├── README.md                  # Plain-English guide, Colab badge, Vercel deploy button
├── LICENSE                    # MIT License
├── models.json                # Curated starter models catalog
├── launcher.ipynb             # Single hidden-code Colab Form UI launcher
├── kaggle_launcher.ipynb      # Kaggle GPU launcher (same COLAB1: Launch Code)
├── scripts/
│   └── server_utils.py        # Modular Python helpers (COLAB1 decode, GPU check, health check)
└── web/                       # Next.js (App Router) + TypeScript + Tailwind CSS frontend
    ├── package.json
    ├── next.config.ts
    └── src/
        ├── app/               # layout.tsx, globals.css, 4-step wizard page.tsx
        ├── components/        # ModelPicker, GpuSelector, QuantList, LaunchCard, RecentModels
        ├── data/models.json   # Bundled copy of root models.json for standalone Vercel builds
        └── lib/               # huggingface.ts, vram.ts, launchCode.ts
```

---

## Deploy the Web Wizard to Vercel

1. Fork or push this repository to your GitHub account.
2. Go to [vercel.com/new](https://vercel.com/new) and import your repository.
3. Set **Root Directory** to `web`.
4. Add the environment variable:
   ```text
   NEXT_PUBLIC_COLAB_URL=https://colab.research.google.com/github/DarkGemini256/easy-colab-llm/blob/main/launcher.ipynb
   ```
5. Click **Deploy**.

> **Note:** Your Vercel frontend runs 100% in the browser—it fetches `.gguf` metadata directly from the public Hugging Face Hub API and stores your last 5 Launch Codes in `localStorage`. No database or server keys are needed.

---

## Contributing New Models

To add a curated starter model without touching UI code:

1. Edit `models.json` at the repo root (and copy the same update to `web/src/data/models.json` so Vercel picks it up).
2. Add an entry with these fields:
   ```json
   {
     "id": "my-model-id",
     "name": "My Model Name",
     "tagline": "Short one-line description",
     "repo": "owner/Model-Name-GGUF",
     "alias": "my-model",
     "category": "Coding",
     "recommended_gpu": "L4",
     "ctx": 8192,
     "temp": 0.7,
     "top_p": 0.95
   }
   ```
3. Open a pull request!

---

## License

MIT License — see [LICENSE](LICENSE).
