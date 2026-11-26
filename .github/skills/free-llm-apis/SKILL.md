---
name: free-llm-apis
description: Find, compare, configure and test LLM APIs that have a permanent free tier (Gemini, Groq, OpenRouter, Cloudflare Workers AI, NVIDIA NIM, Cohere, Kilo Code, OVHcloud, AxForge and more), using a bundled snapshot of the community list mnfst/awesome-free-llm-apis. Use when the user asks for free LLM or AI API keys, free tokens, free-tier models, which free provider fits a constraint (no credit card, no signup, EU-hosted, vision, embeddings, coding), OpenAI-compatible base URLs and rate limits, ready-to-paste SDK/curl/aider/litellm config, or whether a free key works. Also triggers on Indonesian requests such as "API LLM gratis", "token AI gratis" or "kunci API gratis". Not for paid pricing questions.
license: CC0-1.0
compatibility: Optional helper scripts need Python 3.8+ (tested on 3.13), standard library only. Network is needed only for the update and test commands.
metadata:
  source: https://github.com/mnfst/awesome-free-llm-apis
  snapshot: "2026-11-24"
---

# Free LLM APIs

Helps the user pick, configure and verify LLM APIs with a **permanent free tier**. Provider data is a snapshot of https://github.com/mnfst/awesome-free-llm-apis (CC0), stored in `data/providers.json` with the exact date in its `snapshot_date` field.

Free tiers change within days: models appear and vanish, limits move, whole providers are added. Treat the snapshot as a starting point and refresh it whenever the network allows.

## Workflow

1. **Clarify only what changes the answer**: use case (chat, coding, vision, embeddings), constraints (no credit card, no signup, region, commercial use, privacy) and the target tool (Python/Node SDK, curl, aider, an IDE agent). If the request already says enough, skip questions.
2. **Refresh** (if online): `python3 scripts/freellm.py update`. It re-downloads the upstream README, rebuilds the data and prints which providers/models were added or removed. If it fails, continue with the snapshot and tell the user its date.
3. **Shortlist** with the CLI, not from memory:
   - `python3 scripts/freellm.py list --tag no-credit-card --no-tag china-based --modality vision`
   - `python3 scripts/freellm.py models -s qwen` (search model names)
   - `python3 scripts/freellm.py show groq` (full limits, notes and caveats)
4. **Answer with a table**: provider, OpenAI-compatible base URL, key page, free limit, caveats. Name the snapshot date. Reply in the user's language.
5. **Configure**: `python3 scripts/freellm.py snippet <id> --lang python|node|curl|env|litellm|aider|all`. Snippets read keys from environment variables.
6. **Verify** only if the user says the key is already in their environment: `python3 scripts/freellm.py test <id>`. Add `--list-models` to discover real model IDs. Never ask for the key itself.

If Python is unavailable, read `references/providers.md` (human-readable) or `data/providers.json` directly.

## Rules

- **Never invent** limits, model IDs, prices or provider names. A `—` or "Not published" in the data means the list does not say; report that as unknown.
- **Privacy**: several free tiers may log prompts or use them for training (tag `may-log-prompts`) or are trial/prototyping only (`not-for-production`). Tell the user not to send personal or confidential data to them.
- **Name the gating before recommending**: phone verification (`phone-verification`), real-name/ID checks (`identity-verification`, mostly mainland-China platforms that the list says cannot be tested from outside China), GitHub-account requirements, non-commercial terms (`non-commercial`, e.g. Cohere), and Gemini's terms (Paid Services are required when your app serves users in the EEA, Switzerland or the UK).
- **Check dates in the notes against today's date** before recommending a model. Footnotes carry shutdown and end-of-life dates, and some will already have passed (example in this snapshot: OVHcloud lists 4 Nov 2026 as end of life for two Mistral models).
- **Display names are not API IDs.** Gemini and Cohere rows are display names. Use `test <id> --list-models` to get the exact ID; the snippet generator marks these cases.
- **Tags are heuristics** derived from README wording by `build_data.py`. Confirm on the provider's own page before the user depends on one.
- **Secrets**: use environment variables, keep `.env` out of git, never paste keys into chat or commit them. Cloudflare also needs `CLOUDFLARE_ACCOUNT_ID` in the environment.
- The list is **not exhaustive**: rows such as "+ 55 more models" (Cloudflare, NVIDIA NIM) point to larger catalogs on the provider side.

## Quick picks (from the 2026-11-24 snapshot; re-check with the CLI)

| Need | Candidates and why |
|---|---|
| No signup, no key | OVHcloud (2 RPM per IP per model, EU-hosted); Kilo Code (200 req/hour per IP, may log prompts); LLM7.io (`turbo` models, undocumented and "can end without notice") |
| Largest stated allowance | Groq (30 RPM, 1,000 RPD, 200,000 TPD on listed chat models); AxForge (3M tokens per 30 days, EU); Cloudflare (10K neurons/day shared, 60+ models); Gonka (~1M tokens/month, phone verification) |
| Vision / multimodal | Gemini (text+image+audio+video); AxForge (Qwen/GLM vision models); Groq `qwen/qwen3.8-27b`; OpenRouter `gemma-4` and `nemotron` multimodal (20 RPM, 50 RPD shared); Runcrate (text+image) |
| Embeddings | Gonka `BAAI/bge-m3`; Cloudflare and NVIDIA NIM list embeddings inside their larger catalogs |
| Coding-oriented | Kilo Code `stealth/glyph-cluster`; LLM7 `codestral-latest` |
| First-party model makers | Aion Labs (15 RPM, 20K tokens/day); Cohere (1,000 calls/month, non-commercial); Gemini; Z AI |
| EU data residency | AxForge (Stockholm); OVHcloud (EU data centers) |
| Likely poor fit outside mainland China | ModelScope, SiliconFlow (real-name verification; README says they cannot be tested from outside mainland China) |

## Reading the data

- `type`: `provider` = the company that trains the model; `inference` = third-party host of open-weight models.
- `openai_base_url` + `openai_compat_status` (`stated` or `assumed`): the list says most providers are OpenAI-compatible; `assumed` means it is not stated for that provider, so verify with `test`.
- Limits glossary: RPM/RPD = requests per minute/day, TPM/TPD = tokens per minute/day, RPS = requests per second. "Neurons" are Cloudflare's billing unit.
- Rate limits shown as "shared" are pooled across all models of that provider.

## Files

| Path | Content |
|---|---|
| `data/providers.json` | Structured providers, models, limits, notes, derived tags |
| `data/README.snapshot.md` | Raw upstream README the data was parsed from |
| `references/providers.md` | Human-readable reference generated from the data |
| `scripts/freellm.py` | CLI: list, models, show, snippet, test, update |
| `scripts/build_data.py` | Rebuilds the data files from the raw README |
| `adapters/universal-prompt.md` | Self-contained prompt for chat UIs without skill support |
| `install.py` | Installs this folder into many agents' skills directories |
