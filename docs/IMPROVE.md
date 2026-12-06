# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected, what the checks caught locally and what failed in CI (`gh run list --branch <branch>`, then `gh run view <id> --log-failed`).
2. Add each mistake as one line to "Mistakes seen" below, with the change's name. If the same mistake is already there, it has now happened twice. Add the correction to AGENTS.md or docs/review.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Mark the line with what was done.
3. Remove anything out of date, including lines below whose correction is now covered by a check.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Mistakes seen

- dark-mode: work outside the plan that nothing recorded or described: an unused `data-mode` attribute, a test fix and a new doc missing from STATUS.md, and an e2e test checking fixed colours where the plan said to compare tokens. Seen 3 times in one review; added to AGENTS.md ("Before you say a change is done"), which covers all three. docs/review.md now also checks the Proof and unrecorded work; unused code was already its "Described by spec.md" pass. The attribute was removed after the review.
- dark-mode: feedback on the look misread, so the change went the wrong way, and the person had to ask whether the app had been rebuilt. Added to AGENTS.md ("When the person gives feedback on the look").
- dark-mode: Windows Application Control blocked a launcher written by uv, after `uvicorn.exe` in the MVP. The fix is recorded in STATUS.md under "Decisions made while building".
- dark-mode: a flaky drag test (R-PIPE-4) failed CI on `main` and on the branch. Fixed in `e2e/fixtures.ts`.
- dark-mode: once each, caught by the checks: Prettier formatting, CR line endings from a Node-based edit, and gitleaks flagging a backup folder left inside the repo.
