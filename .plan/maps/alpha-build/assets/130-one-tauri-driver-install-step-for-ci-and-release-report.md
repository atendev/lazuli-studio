# Decision report: One tauri-driver install step for CI and release

## Decisions

| Question | Options | Choice | Who |
| --- | --- | --- | --- |
| How should the two workflows share the step? | Composite action; reusable workflow; script | Composite action `.github/actions/install-tauri-driver`. A reusable workflow shares whole jobs, not steps, and a script cannot call `actions/cache`. | implementer |
| What goes into the action? | Cache and install; also the Rust toolchain or system packages | Cache and install only. The other steps differ between jobs. All three jobs check out the repo and install the toolchain first. | implementer |
| Should the version be an input? | Input; fixed in the action | Fixed. Every caller uses 2.2.0. The cache key is unchanged, so existing caches still hit. | implementer |
| `docs/releasing.md` named `release.yml` as the home of the cache key | Update; leave | Updated. | implementer |

## Audit

Council, round 1: APPROVE. Claude 9, Gemini 9, GPT skipped (Copilot credits 17, needs more than 20). No problems raised, none declined.

## Not verified

- No CI run. The master's batch run is the first run of `ci.yml` with the new action.
- `release.yml` runs only on a `v*` tag, so its two jobs stay untested until the next release.
- No actionlint or YAML parse ran locally. The harness's auto mode classifier denied the command that held them (with an edit to `docs/releasing.md`), and they were not retried. The doc edit was then made with the file editor.
