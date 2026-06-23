## What

<!-- Short description of the change. -->

## Why

<!-- The problem this solves. Link the issue if there is one. -->

## How

<!-- High-level approach + anything reviewers should focus on. -->

## Checklist

- [ ] `pnpm typecheck` passes locally
- [ ] `pnpm -r run test` passes locally
- [ ] New code is covered by unit tests (or doesn't need them — explain below if so)
- [ ] Audit interceptor / ACL evaluator are honoured for every new mutation
- [ ] User-visible strings go through `@angular/localize` / `libs/i18n`
- [ ] README / `docs/DEV.md` updated if the dev workflow changed
- [ ] No new infrastructure dependencies (or justified above)

## Phase alignment

<!-- Which phase from the README roadmap does this belong to? -->
