---
last_mapped_commit: e09cbaa2ada9f668ad9f6291d42d8df7f4e0bd24
last_mapped_at: 2026-12-06
---
# External Integrations

**Analysis Date:** 2026-12-06

## APIs & External Services

**Not detected.** The project makes no outbound HTTP, RPC or SDK calls. No `requests`, `urllib`, `http`, `socket` or third-party client imports appear in `kuhn_bayes/`, `scripts/` or `tests/`.

- SDK/Client: None
- Auth: None

## Data Storage

**Databases:**
- Not applicable. No database client, ORM or schema is present.

**File Storage:**
- Local filesystem only for source code. The program does not read or write data files: all datasets are simulated in memory by `simulate()` in `kuhn_bayes/model.py` (seeded `random.Random`).

**Caching:**
- None

## Authentication & Identity

**Auth Provider:**
- Not applicable. No users, sessions or credentials are handled.

## Monitoring & Observability

**Error Tracking:**
- None

**Logs:**
- Results are printed to stdout by the scripts in `scripts/` (`print` only, no logging framework).

## CI/CD & Deployment

**Hosting:**
- Not applicable. The project is not deployed.

**CI Pipeline:**
- Not detected. No `.github/workflows/`, `.gitlab-ci.yml` or similar file is tracked. Tests are run manually with `python3 -m unittest -v`.

## Environment Configuration

**Required env vars:**
- None

**Secrets location:**
- Not applicable. No secrets are used. No `.env*` file exists in the tracked tree.

## Webhooks & Callbacks

**Incoming:**
- None

**Outgoing:**
- None

## Git Remote and Workspace Context

- The project is a git repository (`.git/` at the project root) nested in the `/workspaces/monorepo` workspace, which holds `projects/` as independent repos. Commits are made in this project repo, not in the workspace root.
- Linear and Zotero are used at the workspace level for project tracking and bibliography (see `/workspaces/monorepo/CLAUDE.md`). They are not referenced by any code in this repository.

---

*Integration audit: 2026-12-06*
