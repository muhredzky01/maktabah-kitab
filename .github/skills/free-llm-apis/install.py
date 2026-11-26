#!/usr/bin/env python3
"""Install the free-llm-apis skill into AI agents' skills directories.

  python3 install.py --list                                   show supported agents and paths
  python3 install.py --agents claude,codex,gemini             user-level (global) install
  python3 install.py --agents all --scope project --project . project-level install
  python3 install.py --agents claude --dry-run                preview only
  python3 install.py --agents claude --force                  replace an existing copy
  python3 install.py --agents claude --uninstall              remove it again

Standard library only; works on Windows, macOS and Linux.
Paths follow the vercel-labs/skills agent table; agent tools evolve, so if a tool
does not pick the skill up, check its own documentation for the skills directory.
"""
from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path

SKILL_NAME = "free-llm-apis"
SRC = Path(__file__).resolve().parent

# agent -> (project-relative dir, global dir)
AGENTS = {
    "claude": (".claude/skills", "~/.claude/skills"),
    "codex": (".agents/skills", "~/.codex/skills"),
    "cursor": (".agents/skills", "~/.cursor/skills"),
    "gemini": (".agents/skills", "~/.gemini/skills"),
    "copilot": (".agents/skills", "~/.copilot/skills"),
    "cline": (".agents/skills", "~/.agents/skills"),
    "opencode": (".agents/skills", "~/.config/opencode/skills"),
    "amp": (".agents/skills", "~/.config/agents/skills"),
    "windsurf": (".windsurf/skills", "~/.codeium/windsurf/skills"),
    "antigravity": (".agent/skills", "~/.gemini/antigravity/skills"),
    "roo": (".roo/skills", "~/.roo/skills"),
    "goose": (".goose/skills", "~/.config/goose/skills"),
    "continue": (".continue/skills", "~/.continue/skills"),
    "kilo": (".kilocode/skills", "~/.kilocode/skills"),
    "kiro": (".kiro/skills", "~/.kiro/skills"),
    "universal": (".agents/skills", "~/.config/agents/skills"),
}
IGNORE = shutil.ignore_patterns("__pycache__", "*.pyc", "*.zip", "dist", ".git", ".DS_Store")


def is_ours(d: Path) -> bool:
    f = d / "SKILL.md"
    if not f.is_file():
        return False
    head = f.read_text(encoding="utf-8", errors="replace")[:400]
    return f"name: {SKILL_NAME}" in head


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--agents", help="comma-separated names, or 'all'")
    ap.add_argument("--scope", choices=["global", "project"], default="global")
    ap.add_argument("--project", default=".", help="project root for --scope project (default: current dir)")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--force", action="store_true", help="replace an existing copy of this skill")
    ap.add_argument("--uninstall", action="store_true")
    a = ap.parse_args()

    if a.list or not a.agents:
        print(f"{'agent':<12} {'project dir':<20} global dir")
        for k, (proj, glob) in AGENTS.items():
            print(f"{k:<12} {proj:<20} {glob}")
        print("\nClaude.ai (web/desktop app): upload the zip under Settings > Capabilities > Skills instead.")
        return 0

    names = list(AGENTS) if a.agents == "all" else [n.strip().lower() for n in a.agents.split(",") if n.strip()]
    bad = [n for n in names if n not in AGENTS]
    if bad:
        print(f"Unknown agent(s): {', '.join(bad)}. Use --list.", file=sys.stderr)
        return 2

    # Group agents by destination so shared dirs (.agents/skills) are handled once.
    dests: dict[Path, list[str]] = {}
    for n in names:
        proj, glob = AGENTS[n]
        base = Path(a.project).resolve() / proj if a.scope == "project" else Path(glob).expanduser()
        dests.setdefault(base / SKILL_NAME, []).append(n)

    rc = 0
    installed = 0
    for dest, who in dests.items():
        label = ", ".join(who)
        if a.uninstall:
            if not dest.exists():
                print(f"[skip]    {label}: nothing at {dest}")
            elif not is_ours(dest):
                print(f"[refuse]  {label}: {dest} is not this skill, leaving it alone")
                rc = 1
            elif a.dry_run:
                print(f"[dry-run] {label}: would remove {dest}")
            else:
                shutil.rmtree(dest)
                print(f"[removed] {label}: {dest}")
            continue

        if dest.resolve() == SRC:
            print(f"[skip]    {label}: {dest} is the source folder itself")
            continue
        if dest.exists():
            if not a.force:
                print(f"[exists]  {label}: {dest} (use --force to replace)")
                continue
            if not is_ours(dest):
                print(f"[refuse]  {label}: {dest} exists but is not this skill; not overwriting")
                rc = 1
                continue
        if a.dry_run:
            print(f"[dry-run] {label}: would install to {dest}")
            continue
        try:
            if dest.exists():
                shutil.rmtree(dest)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copytree(SRC, dest, ignore=IGNORE)
            print(f"[ok]      {label}: {dest}")
            installed += 1
        except OSError as e:
            print(f"[error]   {label}: {e}", file=sys.stderr)
            rc = 1

    if installed and not a.dry_run and not a.uninstall:
        print("\nRestart or reload the agent so it re-scans skills. Then ask e.g. "
              "\"which free LLM API has no credit card and supports vision?\"")
    return rc


if __name__ == "__main__":
    sys.exit(main())
