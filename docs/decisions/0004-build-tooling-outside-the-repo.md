# 0004: Build-fleet tooling stays outside the repository; MIT licence

**Status:** accepted

## Context
The repository is a public portfolio piece. It was built by an AI build fleet whose worker skills
(`.claude/skills/`) were committed into it, and `CLAUDE.md` carried the fleet's own setup. That
tooling describes the fleet's servers, paths and other projects, not this app. The repository also
had no licence, so nobody could reuse the code.

## Decision
- `.claude/`, `.agents/` and the fleet's per-checkout state files are in `.gitignore` and never
  committed.
- The build fleet's project setting `skills_in_repo` is `false` for this repository. With it, the
  fleet gives its workers the skills at start-up from outside the checkout, its skill sync stops
  proposing them as commits, and its review gate refuses any branch that adds them back. Without
  the setting the fleet expects the skills in the checkout and will not start a worker, so the
  setting must be in place before the branch that removes them merges.
- `CLAUDE.md` only points to `AGENTS.md`, which holds every project rule and command for humans
  and agents alike.
- The code is under the MIT licence (`LICENSE`), copyright "The unit-stock authors".

## Consequences
- A contributor sees only the app and its own rules. Agents still find their instructions in
  `AGENTS.md`.
- Older commits still contain the tooling. The owner chose to keep this repository private and
  publish a new repository from filtered history (`docs/public-release-checklist.md`, option C).
- Nothing in the fleet re-adds the files: the sync proposes nothing, and a branch that adds them is
  refused. Removing them is still allowed.
