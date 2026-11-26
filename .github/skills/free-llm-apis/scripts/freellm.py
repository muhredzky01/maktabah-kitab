#!/usr/bin/env python3
"""freellm - query, configure and test free LLM API providers (stdlib only).

Data comes from data/providers.json, parsed from the community list
https://github.com/mnfst/awesome-free-llm-apis (CC0-1.0).

  freellm.py list     [--tag T] [--no-tag T] [--modality M] [--type provider|inference] [--json]
  freellm.py models   [-p PROVIDER] [-s TEXT] [--modality M]
  freellm.py show     PROVIDER
  freellm.py snippet  PROVIDER [--lang python|node|curl|env|litellm|aider|all] [--model ID]
  freellm.py test     PROVIDER [--model ID] [--list-models] [--base-url URL]
  freellm.py update   (re-download the upstream README, rebuild data, show what changed)

Tags are heuristics derived from README wording - always verify on the provider's own page.
API keys are read from environment variables only and are never printed.
"""
from __future__ import annotations

import argparse
import datetime
import importlib.util
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "providers.json"
UA = "freellm-skill/1.0 (+https://github.com/mnfst/awesome-free-llm-apis)"
ID_RE = re.compile(r"^[A-Za-z0-9@][\w@./:+\-]*$")  # looks like an API model id, not a display name

MODALITY_WORDS = {
    "vision": ("vision", "image", "multimodal"),
    "reasoning": ("reasoning",),
    "code": ("code",),
    "embeddings": ("embedding",),
    "audio": ("audio", "speech"),
    "video": ("video",),
    "text": ("text",),
}


def _load_builder():
    spec = importlib.util.spec_from_file_location("build_data", Path(__file__).with_name("build_data.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def load() -> dict:
    if not DATA.exists():
        sys.exit("data/providers.json is missing. Run: python3 scripts/freellm.py update")
    return json.loads(DATA.read_text(encoding="utf-8"))


def find(data: dict, query: str) -> dict:
    q = query.lower().strip()
    ps = data["providers"]
    for p in ps:
        if q in (p["id"], p["name"].lower()):
            return p
    hits = [p for p in ps if q in p["id"] or q in p["name"].lower()]
    if len(hits) == 1:
        return hits[0]
    names = ", ".join(p["id"] for p in (hits or ps))
    sys.exit(f"{'Ambiguous' if hits else 'Unknown'} provider '{query}'. Candidates: {names}")


def matches_modality(p: dict, wanted: str) -> bool:
    words = MODALITY_WORDS.get(wanted, (wanted.lower(),))
    return any(any(w in m["modality"].lower() for w in words) for m in p["models"])


def table(rows: list[list[str]], header: list[str]) -> str:
    cols = list(zip(*([header] + rows))) if rows else [[h] for h in header]
    widths = [max(len(str(c)) for c in col) for col in cols]
    fmt = "  ".join("{:<%d}" % w for w in widths)
    out = [fmt.format(*header), fmt.format(*["-" * w for w in widths])]
    out += [fmt.format(*[str(c) for c in r]) for r in rows]
    return "\n".join(line.rstrip() for line in out)


# ---------------------------------------------------------------- commands
def cmd_list(a, data):
    ps = data["providers"]
    if a.type:
        ps = [p for p in ps if p["type"] == a.type]
    for t in a.tag or []:
        ps = [p for p in ps if t in p["tags"]]
    for t in a.no_tag or []:
        ps = [p for p in ps if t not in p["tags"]]
    if a.modality:
        ps = [p for p in ps if matches_modality(p, a.modality)]
    if a.json:
        print(json.dumps(ps, indent=2, ensure_ascii=False))
        return
    rows = [[p["id"], "1st-party" if p["type"] == "provider" else "host", p["country"] or "-",
             len([m for m in p["models"] if not m["is_placeholder"]]), ",".join(p["tags"]) or "-"] for p in ps]
    print(table(rows, ["id", "type", "cc", "models", "tags (derived)"]))
    print(f"\n{len(ps)} provider(s). Snapshot {data['snapshot_date']} - confirm limits on each provider's page.")


def cmd_models(a, data):
    rows = []
    for p in data["providers"]:
        if a.provider and find(data, a.provider)["id"] != p["id"]:
            continue
        for m in p["models"]:
            if a.search and a.search.lower() not in m["name"].lower():
                continue
            if a.modality and not any(w in m["modality"].lower() for w in MODALITY_WORDS.get(a.modality, (a.modality.lower(),))):
                continue
            rows.append([p["id"], m["name"], m["context"], m["max_output"], m["modality"], m["rate_limit"]])
    print(table(rows, ["provider", "model", "ctx", "max out", "modality", "rate limit"]))
    print(f"\n{len(rows)} row(s). Snapshot {data['snapshot_date']}.")


def cmd_show(a, data):
    p = find(data, a.provider)
    print(f"{p['name']}  [{p['id']}]  {p['country'] or '?'}  ({'first-party' if p['type'] == 'provider' else 'inference host'})")
    print(f"Key page      : {p['key_url']}")
    print(f"Env var       : {p['env_var']}   (convention, not defined upstream)")
    if p["native_base_url"]:
        print(f"Native URL    : {p['native_base_url']}")
    print(f"OpenAI URL    : {p['openai_base_url']}   [{p['openai_compat_status']}]")
    print(f"Tags (derived): {', '.join(p['tags']) or '-'}\n")
    print(p["description"] + "\n")
    print(table([[m["name"], m["context"], m["max_output"], m["modality"], m["rate_limit"]] for m in p["models"]],
                ["model", "ctx", "max out", "modality", "rate limit"]))
    if p["notes"]:
        print("\nNotes (README footnotes):")
        for n in p["notes"]:
            print(f"- {n}")
    print(f"\nSnapshot {data['snapshot_date']}.")


def pick_model(p: dict, override: str | None) -> tuple[str, bool]:
    if override:
        return override, True
    for m in p["models"]:
        if not m["is_placeholder"]:
            return m["name"], bool(ID_RE.match(m["name"]))
    return "<model-id>", False


def url_expr(url: str, lang: str) -> str:
    """Return a language-specific expression for the URL (Cloudflare needs an account id)."""
    if "{account_id}" not in url:
        return json.dumps(url)
    if lang == "python":
        return 'f"' + url.replace("{account_id}", "{os.environ['CLOUDFLARE_ACCOUNT_ID']}") + '"'
    if lang == "node":
        return "`" + url.replace("{account_id}", "${process.env.CLOUDFLARE_ACCOUNT_ID}") + "`"
    return '"' + url.replace("{account_id}", "$CLOUDFLARE_ACCOUNT_ID") + '"'


def key_expr(p: dict, lang: str) -> str:
    anon = "anonymous-access" in p["tags"]
    v = p["env_var"]
    if lang == "python":
        return f'os.environ.get("{v}", "not-needed")' if anon else f'os.environ["{v}"]'
    if lang == "node":
        return f'process.env.{v} ?? "not-needed"' if anon else f"process.env.{v}"
    return f"${{{v}:-not-needed}}" if anon else f"${v}"


def build_snippet(p: dict, lang: str, model_override: str | None) -> str:
    model, is_id = pick_model(p, model_override)
    base = p["openai_base_url"]
    head = []
    if not is_id:
        head.append(f"README lists the display name '{model}', not a verified API id. Run: freellm.py test {p['id']} --list-models")
        model = "<model-id>"
    if p["openai_compat_status"] != "stated":
        head.append("The list says most providers are OpenAI-compatible but does not state it for this one - verify with `test`.")
    if "anonymous-access" in p["tags"]:
        head.append("Key is optional for the anonymous tier (lower limits).")
    cm = {"python": "# ", "node": "// ", "curl": "# ", "env": "# ", "litellm": "# ", "aider": "# "}[lang]
    notes = "".join(f"{cm}{h}\n" for h in head)
    if lang == "python":
        return notes + (
            "import os\nfrom openai import OpenAI\n\n"
            f"client = OpenAI(base_url={url_expr(base, 'python')}, api_key={key_expr(p, 'python')})\n"
            f'resp = client.chat.completions.create(model="{model}", messages=[{{"role": "user", "content": "Hello"}}])\n'
            "print(resp.choices[0].message.content)\n")
    if lang == "node":
        return notes + (
            'import OpenAI from "openai";\n\n'
            f"const client = new OpenAI({{ baseURL: {url_expr(base, 'node')}, apiKey: {key_expr(p, 'node')} }});\n"
            f'const r = await client.chat.completions.create({{ model: "{model}", messages: [{{ role: "user", content: "Hello" }}] }});\n'
            "console.log(r.choices[0].message.content);\n")
    if lang == "curl":
        u = url_expr(base.rstrip("/") + "/chat/completions", "curl")
        return notes + (
            f"curl -sS {u} \\\n"
            f'  -H "Authorization: Bearer {key_expr(p, "curl")}" \\\n'
            '  -H "Content-Type: application/json" \\\n'
            f"  -d '{{\"model\":\"{model}\",\"max_tokens\":64,\"messages\":[{{\"role\":\"user\",\"content\":\"Hello\"}}]}}'\n")
    if lang == "env":
        u = base.replace("{account_id}", "$CLOUDFLARE_ACCOUNT_ID")
        return notes + (f'export OPENAI_BASE_URL="{u}"\n'
                        f'export OPENAI_API_KEY="{key_expr(p, "curl")}"\n'
                        f"# model to select in your tool: {model}\n")
    if lang == "litellm":
        return notes + (
            "import os, litellm\n\n"
            f"r = litellm.completion(model=\"openai/{model}\", api_base={url_expr(base, 'python')},\n"
            f"                      api_key={key_expr(p, 'python')},\n"
            "                      messages=[{\"role\": \"user\", \"content\": \"Hello\"}])\n"
            "print(r.choices[0].message.content)\n")
    if lang == "aider":
        u = base.replace("{account_id}", "$CLOUDFLARE_ACCOUNT_ID")
        return notes + (f'aider --openai-api-base "{u}" \\\n'
                        f'      --openai-api-key "{key_expr(p, "curl")}" \\\n'
                        f"      --model openai/{model}\n")
    raise SystemExit(f"unknown --lang {lang}")


LANGS = ["python", "node", "curl", "env", "litellm", "aider"]


def cmd_snippet(a, data):
    p = find(data, a.provider)
    langs = LANGS if a.lang == "all" else [a.lang]
    for lang in langs:
        if len(langs) > 1:
            print(f"----- {lang} -----")
        print(build_snippet(p, lang, a.model))
    warn = [t for t in p["tags"] if t in ("may-log-prompts", "non-commercial", "phone-verification",
                                           "identity-verification", "not-for-production", "github-account-required")]
    if warn:
        print(f"# Caveats ({p['name']}): {', '.join(warn)}", file=sys.stderr)


def http(method: str, url: str, headers: dict, body: bytes | None = None, timeout: int = 30):
    req = urllib.request.Request(url, data=body, method=method, headers={"User-Agent": UA, **headers})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()
    except Exception as e:  # network, DNS, TLS ...
        return None, str(e).encode()


def cmd_test(a, data):
    p = find(data, a.provider)
    base = a.base_url or p["openai_base_url"]
    if "{account_id}" in base:
        acc = os.environ.get("CLOUDFLARE_ACCOUNT_ID")
        if not acc:
            sys.exit("Set CLOUDFLARE_ACCOUNT_ID first (Cloudflare dashboard > Workers AI).")
        base = base.replace("{account_id}", acc)
    key = os.environ.get(p["env_var"], "")
    if not key and "anonymous-access" not in p["tags"] and not a.base_url:
        sys.exit(f"Set {p['env_var']} (get a key: {p['key_url']}). Keys are read from the environment only.")
    hdr = {"Content-Type": "application/json"}
    if key:
        hdr["Authorization"] = f"Bearer {key}"
    model, is_id = pick_model(p, a.model)
    redact = lambda b: b.decode("utf-8", "replace").replace(key, "***") if key else b.decode("utf-8", "replace")
    t0 = time.time()
    if a.list_models or not is_id:
        if not a.list_models:
            print(f"(README model '{model}' is a display name -> listing /models instead)")
        status, body = http("GET", base.rstrip("/") + "/models", hdr)
        print(f"GET {base.rstrip('/')}/models -> {status} in {time.time() - t0:.1f}s")
        if status == 200:
            try:
                ids = [m.get("id") or m.get("name") for m in json.loads(body).get("data", [])]
                print(f"{len(ids)} model id(s); first 25:")
                print("\n".join("  " + str(i) for i in ids[:25]))
            except Exception:
                print(redact(body)[:400])
            return
    else:
        payload = json.dumps({"model": model, "max_tokens": 16,
                              "messages": [{"role": "user", "content": "Reply with the single word: ok"}]}).encode()
        status, body = http("POST", base.rstrip("/") + "/chat/completions", hdr, payload)
        print(f"POST {base.rstrip('/')}/chat/completions model={model} -> {status} in {time.time() - t0:.1f}s")
        if status == 200:
            try:
                print("reply:", json.loads(body)["choices"][0]["message"]["content"].strip()[:200])
            except Exception:
                print(redact(body)[:400])
            return
    print(redact(body)[:500])
    hints = {401: "bad/missing key", 403: "blocked (region, verification or plan)", 404: "wrong path or model id",
             429: "rate limit / quota exhausted", None: "network or TLS problem (proxy/firewall?)"}
    print("hint:", hints.get(status, "see provider docs"))
    sys.exit(1)


def cmd_update(a, data_old):
    bd = _load_builder()
    print(f"Fetching {bd.UPSTREAM_RAW}")
    status, body = http("GET", bd.UPSTREAM_RAW, {}, timeout=60)
    if status != 200:
        sys.exit(f"Download failed (status {status}): {body[:200]!r}\n"
                 "If your network blocks GitHub, copy the README to data/README.snapshot.md and run scripts/build_data.py.")
    new = bd.build(body.decode("utf-8"), datetime.date.today().isoformat(), ROOT, write_snapshot=True)
    print(f"Updated: {len(new['providers'])} providers, snapshot {new['snapshot_date']}")
    if not data_old:
        return
    old = {p["id"]: p for p in data_old["providers"]}
    cur = {p["id"]: p for p in new["providers"]}
    for pid in sorted(set(cur) - set(old)):
        print(f"+ provider added: {pid}")
    for pid in sorted(set(old) - set(cur)):
        print(f"- provider removed: {pid}")
    for pid in sorted(set(old) & set(cur)):
        om = {m["name"] for m in old[pid]["models"]}
        nm = {m["name"] for m in cur[pid]["models"]}
        for n in sorted(nm - om):
            print(f"+ {pid}: model {n}")
        for n in sorted(om - nm):
            print(f"- {pid}: model {n}")
        if old[pid]["description"] != cur[pid]["description"]:
            print(f"~ {pid}: description changed")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("list"); s.add_argument("--tag", action="append"); s.add_argument("--no-tag", action="append")
    s.add_argument("--modality"); s.add_argument("--type", choices=["provider", "inference"]); s.add_argument("--json", action="store_true")
    s = sub.add_parser("models"); s.add_argument("-p", "--provider"); s.add_argument("-s", "--search"); s.add_argument("--modality")
    s = sub.add_parser("show"); s.add_argument("provider")
    s = sub.add_parser("snippet"); s.add_argument("provider"); s.add_argument("--lang", default="python", choices=LANGS + ["all"]); s.add_argument("--model")
    s = sub.add_parser("test"); s.add_argument("provider"); s.add_argument("--model"); s.add_argument("--list-models", action="store_true"); s.add_argument("--base-url")
    sub.add_parser("update")
    a = ap.parse_args()
    data = json.loads(DATA.read_text(encoding="utf-8")) if DATA.exists() else None
    if a.cmd == "update":
        return cmd_update(a, data)
    if data is None:
        sys.exit("data/providers.json is missing. Run: python3 scripts/freellm.py update")
    {"list": cmd_list, "models": cmd_models, "show": cmd_show, "snippet": cmd_snippet, "test": cmd_test}[a.cmd](a, data)


if __name__ == "__main__":
    main()
