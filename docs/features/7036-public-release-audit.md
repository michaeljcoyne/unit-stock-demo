# Task #7036 — demo-build T13: Pre-public audit: secrets, internal fleet files and real names

## Summary
Audit before the repository goes public, written up in `docs/public-release-checklist.md`. gitleaks
found no secrets in the tree or in any commit. The build fleet's tooling (`.claude/skills/`) is no
longer tracked and is ignored, `CLAUDE.md` is a pointer to `AGENTS.md`, and the code is MIT-licensed.
Two history items are left for the owner: the fleet tooling in 3 old commits, and the owner's
personal email as author on 17 commits. The owner chose a fresh public repo from filtered
history.

## Files Changed
- `docs/public-release-checklist.md`: new; every check, its result and the owner steps.
- `.claude/skills/`: removed from the index (101 files). The files stay on the worker hosts.
- `.gitignore`: ignores `/.claude/`, `/.agents/` and the fleet's per-checkout state files.
- `CLAUDE.md`: cut down to a pointer to `AGENTS.md` and the CI command line.
- `LICENSE`: new, MIT. `README.md`: a License section.
- `docs/decisions/0004-build-tooling-outside-the-repo.md` and the index: the lasting choice.

## Migration Notes
None.

## Rollout
- who: owner
  where: DevFleet project settings for unit-stock, before this branch merges
  do: set `skills_in_repo` to `false` (done 2026-11-27)
  check: a fresh worker spawn on a slot with no `.claude/skills/` starts
- who: owner
  where: a fresh clone of `main` after this branch merges
  do: run the `git filter-repo` rewrite in docs/public-release-checklist.md (owner step 2), create a new empty public GitHub repository and push to it; keep this repository private
  check: in the new repository `git log --all --format='%ae' | sort -u` shows no personal address, and `git log --all -- .claude` is empty
- who: owner
  where: the new repository's GitHub Settings
  do: turn on secret scanning and push protection, then post the repository URL on the audit task
  check: the repository page and its Actions runs load signed out

## How to Access
Read `docs/public-release-checklist.md`.

## Acceptance Evidence
- [x] Full history scanned for secrets with gitleaks: no leaks (64 commits; the 14 merges add no content of their own)
- [x] `.claude/skills/` removed from the branch and ignored; `CLAUDE.md` short and pointing to `AGENTS.md`
- [x] What history still holds is listed, with options and a recommendation
- [x] Grep for real names, emails, IPs, server paths, hostnames: clean outside the fleet tooling
- [x] `LICENSE` (MIT) added
- [x] Owner decision filed through the decisions inbox (#3064): (1) set `skills_in_repo=false` before merge, (2) "Ready to make public?" with the checklist results
- [x] Owner answered C: `skills_in_repo=false` set; filtered history goes to a new public repository after merge
