#!/usr/bin/env python3
"""Parse the upstream mnfst/awesome-free-llm-apis README into structured data.

Reads   data/README.snapshot.md
Writes  data/providers.json
        references/providers.md
        adapters/universal-prompt.md   (self-contained prompt for chat UIs)

Standard library only.

    python3 scripts/build_data.py [--readme PATH] [--snapshot-date YYYY-MM-DD]
"""
from __future__ import annotations

import argparse
import datetime
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UPSTREAM_REPO = "https://github.com/mnfst/awesome-free-llm-apis"
UPSTREAM_RAW = "https://raw.githubusercontent.com/mnfst/awesome-free-llm-apis/main/README.md"

# Conventional env-var names (the README does not define these).
ENV_VARS = {
    "google-gemini": "GEMINI_API_KEY",
    "z-ai-zhipu-ai": "ZAI_API_KEY",
    "cloudflare-workers-ai": "CLOUDFLARE_API_TOKEN",
    "nvidia-nim": "NVIDIA_API_KEY",
    "llm7-io": "LLM7_API_KEY",
    "ovhcloud-ai-endpoints": "OVH_AI_ENDPOINTS_ACCESS_TOKEN",
}

HEAD_RE = re.compile(r"^### \[(?P<name>.+?)\]\((?P<key_url>[^)]+)\)\s*(?P<flag>.*)$")
URL_RE = re.compile(
    r"^(?P<label>Native API base URL|OpenAI-compatible base URL|Base URL):\s*`(?P<url>[^`]+)`\s*$"
)
FN_DEF_RE = re.compile(r"^\[\^(\d+)\]:\s*(.*)$")
FN_REF_RE = re.compile(r"\s*\[\^(\d+)\]")
LINK_RE = re.compile(r"\[([^\]]+)\]\(([^)]+)\)")
MODEL_KEYS = ["name", "context", "max_output", "modality", "rate_limit"]


# ----------------------------------------------------------------- helpers
def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def flag_to_cc(s: str) -> str | None:
    cc = "".join(chr(ord(c) - 0x1F1E6 + 65) for c in s if 0x1F1E6 <= ord(c) <= 0x1F1FF)
    return cc or None


def plain(s: str) -> str:
    """Markdown links -> 'text (url)'; collapse whitespace."""
    return re.sub(r"\s+", " ", LINK_RE.sub(r"\1 (\2)", s)).strip()


def row_cells(line: str) -> list[str]:
    return [c.strip().strip("`") for c in line.strip().strip("|").split("|")]


def is_separator(cells: list[str]) -> bool:
    return all(set(c) <= set("-: ") for c in cells)


# ------------------------------------------------------------------ parser
def parse_readme(text: str) -> dict:
    lines = text.splitlines()

    footnotes: dict[str, str] = {}
    for ln in lines:
        m = FN_DEF_RE.match(ln.strip())
        if m:
            footnotes[m.group(1)] = plain(m.group(2))

    providers: list[dict] = []
    glossary: dict[str, str] = {}
    section = None
    cur = None

    for raw in lines:
        s = raw.strip()
        if s.startswith("## "):
            title = s[3:].strip().lower()
            section = {
                "provider apis": "provider",
                "inference providers": "inference",
                "glossary": "glossary",
            }.get(title)
            cur = None
            continue
        if section is None:
            continue

        if section == "glossary":
            if s.startswith("|"):
                cells = row_cells(s)
                if len(cells) >= 2 and not is_separator(cells) and cells[0] != "Abbreviation":
                    glossary[cells[0].strip("*")] = cells[1]
            continue

        m = HEAD_RE.match(s)
        if m:
            name = m.group("name").strip()
            cur = {
                "id": slug(name),
                "name": name,
                "type": section,  # provider = first-party, inference = third-party host
                "country": flag_to_cc(m.group("flag")),
                "key_url": m.group("key_url"),
                "base_url": None,
                "native_base_url": None,
                "openai_base_url": None,
                "openai_compat_status": None,
                "description": "",
                "footnote_ids": [],
                "notes": [],
                "models": [],
                "tags": [],
                "env_var": ENV_VARS.get(slug(name), slug(name).upper().replace("-", "_") + "_API_KEY"),
            }
            providers.append(cur)
            continue
        if cur is None or not s:
            continue

        m = URL_RE.match(s)
        if m:
            key = {
                "Base URL": "base_url",
                "Native API base URL": "native_base_url",
                "OpenAI-compatible base URL": "openai_base_url",
            }[m.group("label")]
            cur[key] = m.group("url")
            continue

        if s.startswith("|"):
            cells = row_cells(s)
            if is_separator(cells) or cells[0] == "Model Name":
                continue
            row = dict(zip(MODEL_KEYS, cells + [""] * (len(MODEL_KEYS) - len(cells))))
            row["is_placeholder"] = row["name"].startswith("+")
            cur["models"].append(row)
            continue

        # free-text description line
        for fid in FN_REF_RE.findall(s):
            if fid not in cur["footnote_ids"]:
                cur["footnote_ids"].append(fid)
        text_line = plain(FN_REF_RE.sub("", s))
        cur["description"] = (cur["description"] + " " + text_line).strip()

    for p in providers:
        p["notes"] = [footnotes[i] for i in p["footnote_ids"] if i in footnotes]
        finalize(p)

    return {"providers": providers, "glossary": glossary}


def finalize(p: dict) -> None:
    blob = (p["description"] + " " + " ".join(p["notes"])).lower()
    if p["openai_base_url"]:
        p["openai_compat_status"] = "stated"
    else:
        base = p["base_url"] or p["native_base_url"]
        p["openai_base_url"] = base
        stated = "openai sdk-compatible" in blob or "openai-compatible" in blob
        p["openai_compat_status"] = "stated" if stated else "assumed"
    p["endpoint"] = p["base_url"] or p["native_base_url"]
    p["tags"] = derive_tags(p)


def derive_tags(p: dict) -> list[str]:
    """Heuristic tags taken from README wording only. Verify before relying on them."""
    d = p["description"].lower()
    blob = d + " " + " ".join(p["notes"]).lower()
    t = []
    if "no credit card" in d:
        t.append("no-credit-card")
    if any(k in d for k in ("no api key", "anonymous", "needs no key", "no key", "no signup")):
        t.append("anonymous-access")
    if "github sign-in" in d or "github account" in d:
        t.append("github-account-required")
    if "without notice" in blob:
        t.append("may-change-without-notice")
    if any(k in blob for k in ("production use requires", "trial use only")):
        t.append("not-for-production")
    if "phone verification" in blob or "sms verification" in blob:
        t.append("phone-verification")
    if "real-name" in blob or "identity verification" in blob:
        t.append("identity-verification")
    if "non-commercial" in d:
        t.append("non-commercial")
    if re.search(r"hosted in (the )?eu|eu data cent", blob):
        t.append("eu-hosted")
    if any(k in blob for k in ("log prompts", "used by google to improve", "may log", "logged for security")):
        t.append("may-log-prompts")
    if p["country"] == "CN":
        t.append("china-based")
    return t


def validate(data: dict) -> list[str]:
    problems = []
    ps = data["providers"]
    if len(ps) < 10:
        problems.append(f"only {len(ps)} providers parsed (expected >= 10) - upstream format may have changed")
    for p in ps:
        if not p["endpoint"]:
            problems.append(f"{p['name']}: no base URL found")
        if not p["models"]:
            problems.append(f"{p['name']}: no model rows found")
    return problems


# ---------------------------------------------------------------- renderers
def short(s: str, n: int) -> str:
    s = s.strip()
    return s if len(s) <= n else s[: n - 1].rstrip() + "…"


def render_reference(data: dict) -> str:
    o = []
    o.append(f"# Free LLM API providers - snapshot {data['snapshot_date']}\n")
    o.append(
        f"Source: {UPSTREAM_REPO} (CC0-1.0). Generated by `scripts/build_data.py` from "
        "`data/README.snapshot.md`. Tags are derived heuristically from the README wording; "
        "**verify against the provider's own docs before depending on any limit.**\n"
    )
    o.append("## Summary\n")
    o.append("| Provider | Type | Country | OpenAI-compatible base URL | Key page | Tags |")
    o.append("|---|---|---|---|---|---|")
    for p in data["providers"]:
        o.append(
            f"| {p['name']} | {'first-party' if p['type'] == 'provider' else 'inference host'} | "
            f"{p['country'] or '-'} | `{p['openai_base_url']}`"
            f"{'' if p['openai_compat_status'] == 'stated' else ' (assumed)'} | "
            f"[get key]({p['key_url']}) | {', '.join(p['tags']) or '-'} |"
        )
    o.append("")
    for p in data["providers"]:
        o.append(f"## {p['name']}  ({p['country'] or '?'})\n")
        o.append(f"- id: `{p['id']}`   env var (convention): `{p['env_var']}`")
        o.append(f"- API key page: {p['key_url']}")
        if p["base_url"]:
            o.append(f"- Base URL: `{p['base_url']}`")
        if p["native_base_url"]:
            o.append(f"- Native base URL: `{p['native_base_url']}`")
        if p["openai_base_url"] and p["openai_base_url"] != p["base_url"]:
            o.append(f"- OpenAI-compatible base URL: `{p['openai_base_url']}`")
        o.append(f"- OpenAI compatibility in README: {p['openai_compat_status']}")
        if p["tags"]:
            o.append(f"- Tags (derived): {', '.join(p['tags'])}")
        o.append(f"\n{p['description']}\n")
        o.append("| Model | Context | Max output | Modality | Rate limit |")
        o.append("|---|---|---|---|---|")
        for m in p["models"]:
            o.append(
                f"| `{m['name']}` | {m['context']} | {m['max_output']} | {m['modality']} | {m['rate_limit']} |"
            )
        if p["notes"]:
            o.append("\n**Notes from the README footnotes:**\n")
            for n in p["notes"]:
                o.append(f"- {n}")
        o.append("")
    o.append("## Glossary\n")
    for k, v in data["glossary"].items():
        o.append(f"- **{k}** = {v}")
    return "\n".join(o) + "\n"


UNIVERSAL_RULES = """\
# Free LLM API advisor

You help people find, compare and configure LLM APIs that have a **permanent free tier**.
The provider data below is a snapshot (**{date}**) of {repo} (CC0). Free tiers change often.

## Rules
1. State the snapshot date when you recommend something, and tell the user to confirm limits on the provider's page (links below).
2. Never invent limits, model IDs or prices. A "—" or "Not published" in the data means the list does not publish it - say so.
3. Free tiers can log prompts or use them for training (flagged "may-log-prompts"). Warn the user not to send personal or confidential data.
4. Mention gating before recommending: phone/ID verification, GitHub-account requirements, non-commercial terms (Cohere), mainland-China real-name signup flows, and Gemini's terms (Paid Services are required when your app serves users in the EEA, Switzerland or the UK).
5. Footnotes can carry dated deprecations. Compare dates with today's date before recommending a specific model.
6. Model names in the tables are sometimes display names (Gemini, Cohere); the exact API ID may differ - tell the user to list `/models`.
7. Never ask the user to paste an API key into chat. Use environment variables in every snippet.
8. Answer in the user's language. For comparisons use a table: provider, base URL, key page, free limit, caveat.

## Providers
"""


def render_universal(data: dict) -> str:
    o = [UNIVERSAL_RULES.format(date=data["snapshot_date"], repo=UPSTREAM_REPO)]
    for p in data["providers"]:
        o.append(f"### {p['name']} ({p['country'] or '?'}) - {'first-party' if p['type'] == 'provider' else 'inference host'}")
        o.append(f"- Key page: {p['key_url']}")
        o.append(f"- OpenAI-compatible base URL: {p['openai_base_url']}" + ("" if p["openai_compat_status"] == "stated" else " (assumed, verify)"))
        if p["native_base_url"]:
            o.append(f"- Native base URL: {p['native_base_url']}")
        o.append(f"- Free tier: {p['description']}")
        if p["tags"]:
            o.append(f"- Tags: {', '.join(p['tags'])}")
        real = [m for m in p["models"] if not m["is_placeholder"]]
        extra = [m for m in p["models"] if m["is_placeholder"]]
        for m in real[:6]:
            o.append(f"  - {m['name']} | ctx {m['context']} | out {m['max_output']} | {m['modality']} | {m['rate_limit']}")
        if len(real) > 6:
            o.append(f"  - ...and {len(real) - 6} more listed models")
        for m in extra:
            o.append(f"  - {m['name']} ({m['modality']})")
        for n in p["notes"]:
            o.append(f"- Note: {short(n, 420)}")
        o.append("")
    o.append("## Glossary")
    o.append("; ".join(f"{k} = {v}" for k, v in data["glossary"].items()))
    return "\n".join(o) + "\n"


# --------------------------------------------------------------------- main
def build(readme_text: str, snapshot_date: str, root: Path = ROOT, write_snapshot: bool = False) -> dict:
    data = parse_readme(readme_text)
    problems = validate(data)
    if problems:
        raise SystemExit("Refusing to write outputs:\n  - " + "\n  - ".join(problems))
    data = {
        "source": UPSTREAM_REPO,
        "source_raw": UPSTREAM_RAW,
        "license": "CC0-1.0",
        "snapshot_date": snapshot_date,
        "note": "tags and env_var are derived by build_data.py, not stated upstream",
        **data,
    }
    (root / "data").mkdir(exist_ok=True)
    (root / "references").mkdir(exist_ok=True)
    (root / "adapters").mkdir(exist_ok=True)
    if write_snapshot:
        (root / "data" / "README.snapshot.md").write_text(readme_text, encoding="utf-8")
    (root / "data" / "providers.json").write_text(
        json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    (root / "references" / "providers.md").write_text(render_reference(data), encoding="utf-8")
    (root / "adapters" / "universal-prompt.md").write_text(render_universal(data), encoding="utf-8")
    return data


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--readme", default=str(ROOT / "data" / "README.snapshot.md"))
    ap.add_argument("--snapshot-date", default=datetime.date.today().isoformat())
    a = ap.parse_args()
    text = Path(a.readme).read_text(encoding="utf-8")
    d = build(text, a.snapshot_date)
    print(f"OK: {len(d['providers'])} providers, {sum(len(p['models']) for p in d['providers'])} model rows "
          f"(snapshot {d['snapshot_date']})")


if __name__ == "__main__":
    main()
