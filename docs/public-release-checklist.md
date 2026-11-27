# Public release checklist

What was checked before this repository is made public, what was fixed, and what is left for the
owner. Audit run on 2026-11-27 against every branch and commit on `origin` (64 commits plus 14
merges).

| # | Check | Result | Action |
|---|---|---|---|
| 1 | Secrets in the working tree | **Clean** | None |
| 2 | Secrets anywhere in git history | **Clean** | None |
| 3 | Build-fleet tooling in the default branch | **Found** (`.claude/skills/`, 101 files) | Removed from the branch and ignored. `skills_in_repo=false` set by the owner |
| 4 | Build-fleet sections in `CLAUDE.md` | **Found** | Cut down to a pointer to `AGENTS.md` |
| 5 | Build-fleet tooling in history | **Found** (3 commits) | Owner chose C: filtered history in a new public repo |
| 6 | Real companies, people, emails in tree | **Clean** | None |
| 7 | Real person's email in commit metadata | **Found** (17 commits) | Owner chose C: mailmapped in the new public repo |
| 8 | IP addresses, server paths, internal hostnames in tree | **Clean** once 3 is done | None |
| 9 | Licence | **Missing** | `LICENSE` (MIT) added |

## 1-2. Secrets

[gitleaks](https://github.com/gitleaks/gitleaks) 8.30.1 (release binary, checksum verified), with its
default rules:

```bash
gitleaks git --log-opts="--all" --redact .   # 64 commits scanned, no leaks found
gitleaks dir --redact .                      # working tree, no leaks found
```

`gitleaks git` reads `git log -p`, which shows no diff for a merge commit, so the 14 merges were
checked separately: none of them adds content of its own (`git diff-tree --cc` is empty for each).

The only credential-shaped strings are test fixtures with made-up project refs and the password
`pw` (`tests/db/reset-demo.test.ts`). No `.env` file other than `.env.example` was ever committed, and that one
holds placeholders only. The Supabase URL and anon key are public by design
(`AGENTS.md`, Environment). The service-role key and database URL exist only as GitHub Actions
secrets.

## 3-4. Build-fleet tooling

`.claude/skills/` held the instructions and scripts of the AI build fleet that wrote this
repository. They describe the fleet, not this project: its servers, filesystem paths, other
projects and their domains, and its internal workflows. On this branch:

- `.claude/skills/` is no longer tracked. That is safe only once the build fleet's project setting
  `skills_in_repo` is `false` for this repository (owner step 1 below, done before this branch
  merged). With the setting, workers get the skills at start-up from outside the checkout, the
  fleet's skill sync stops proposing them, and its review gate refuses any branch that adds them
  back. Without it, the fleet reads the skills from the checkout and refuses to start a worker on a
  checkout that has none, which every checkout becomes once it updates to `main`.
- `.gitignore` ignores `/.claude/`, `/.agents/` and the fleet's per-checkout state files
  (`/.devfleet-*`, `/.worker-lock`, `/.worker-sid`, `/storage/`).
- `CLAUDE.md` is a short pointer to `AGENTS.md` plus the CI command line. `AGENTS.md` already held
  every project rule and command.

Kept on purpose: the "How this was built" section of the README, the `docs/features/` notes and the
task and decision numbers in docs and merge messages. They describe how the work was done and name
no host, address or path. `devfleet.online` appears only as a git author email
(`worker@devfleet.online`), which is fine as the name of the build tool.

## 5, 7. History

Removing files from the branch does not remove them from history. Two things in history are worth
the owner's decision before the repo goes public:

1. **Build-fleet tooling, 3 commits** (the ones that added and updated `.claude/skills/`). The files
   contain one public server IP address, absolute server paths of the fleet's checkouts, the names and
   domains of the owner's other projects and test-account emails on those domains, and the
   fleet's internal API routes and workflow. No passwords, tokens or keys (gitleaks, plus a manual
   read of the one key-related script, which only loads keys from a directory and contains none).
2. **The owner's personal email address** is the author of 17 commits (14 GitHub merges and 3
   early commits). It would be visible to anyone who clones the public repo.

Options:

- **A. Publish as is.** Quickest. Both items above become public.
- **B. Rewrite this repo's history** with `git filter-repo --invert-paths --path .claude --mailmap
  <map>` (map the personal address to the GitHub `noreply` address), then force-push every branch.
  Keeps the commit-by-commit build story. Every SHA changes. Open branches and any clone must be
  re-cloned, and old commits stay reachable on GitHub through cached pull-request refs.
- **C. Fresh public repo** from the same filtered history as B, pushed to a new GitHub repository.
  This private repo stays as it is. Same result as B with nothing left behind, at the cost of
  re-pointing Vercel and the Actions secrets at the new repo (`docs/hosting.md` steps 3 and 4).

Recommendation: **C**. It keeps the history, which is part of what the portfolio shows, and it is
the only option that leaves nothing reachable. Nothing in the docs refers to a commit SHA, so the
rewrite breaks no link.

**Owner's answer (2026-11-27): C.** This private repository stays private and untouched. After this
branch merges, the filtered history goes to a new public repository. Vercel and the Actions secrets
are not connected yet, so nothing needs re-pointing: hosting (`docs/hosting.md`) is set up against
the new repository.

## 6, 8. Names, emails, addresses

Searched the tree and every added line in history for email addresses, IPv4 addresses, absolute
server paths (`/opt`, `/var/www`, `/home`, `/srv`, `/root`) and hostnames, then read each hit:

- **Emails**: only `@staff.millbrook.invalid`, `@example.com` and `@example.invalid` (invented).
- **People**: the staff in `supabase/seed.sql` and the tests (Dana Okafor, Tom Reid, Sam Patel) are
  invented. Product names are generic English place names (Harlow, Ashby, ...), not brands.
- **Companies**: Millbrook Furniture Outlet, Millbrook, Eastgate and Riverside Warehouse are
  fictional.
- **Hostnames**: `unit.tinkerage.dev` (the demo's own public address), Supabase placeholders
  (`example.supabase.co`, made-up project refs), `fonts.googleapis.com` and `unpkg.com` in the design
  export. No internal hostnames.
- **IPs and server paths**: none outside `.claude/skills/` (item 3).
- **Images**: none of the PNGs in `docs/design/frames/` carries text metadata.
- **Design export** (`docs/design/source/`): no names, emails or account ids.

## 9. Licence

`LICENSE` is MIT, as the task asked (no owner comment said otherwise). The copyright line reads "The
unit-stock authors" so that no real name is in the tree. The owner can put their own name there.

## Owner steps to go public

1. **Done 2026-11-27, before merge:** `skills_in_repo` is `false` in the build fleet's project
   settings for unit-stock, so workers start on a checkout with no `.claude/skills/`.
2. **After this branch merges**, from a fresh clone of `main` (not a working checkout), write a
   mailmap that maps the personal address to the GitHub `noreply` address, then:

   ```bash
   git clone --no-local <private repo> unit-stock-public && cd unit-stock-public
   git filter-repo --invert-paths --path .claude --mailmap ../mailmap.txt
   git log --all --format='%ae' | sort -u   # only noreply and worker addresses
   git log --all --oneline -- .claude       # empty
   ```

3. Create the new **public** GitHub repository (empty: no README, licence or `.gitignore`), add it
   as `origin` and push `main`. Post its URL on the task that carried this audit.
4. Turn on secret scanning and push protection in the new repository (Settings, Code security),
   then check that its Actions runs are visible signed out.
5. Set up hosting against the new repository (`docs/hosting.md`).
