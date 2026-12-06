# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what the spec (`docs/spec.md` and the area files in `docs/specs/` for every area the change touches) and its own `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra. This includes how the plan's Proof says tests must check things, and work outside the plan that `docs/STATUS.md` doesn't record.
- **Follows STANDARDS.md:** the change follows every standard in `docs/STANDARDS.md`.
- **Described by the spec:** flag any code that neither `docs/spec.md` nor an area file in `docs/specs/` describes, so either the spec is updated or the code is removed.
- **Spec kept up to date:** every area file the change affects is updated in the same change to describe the product with the change in it, and `docs/spec.md`'s summary and index still match the area files. Flag an area file left describing the product as it was before the change.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.