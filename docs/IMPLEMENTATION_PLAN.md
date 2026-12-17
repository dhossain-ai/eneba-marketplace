# Implementation plan — milestone gates

No milestone is marked implemented without verified evidence. Each phase broken into focused tasks, small commits and review gates. Actual task prompts provided by technical partner; use AGENTS workflow. Deadline: seven days from assignment receipt; confirm remaining time, protect final deployment buffer.

| Phase | Deliverable / gate | Model recommendation |
|---|---|---|
| 0 Documentation | 13 docs reviewed, original brief mapped, logs identified, repo status checked | Cheap/medium, reviewer for gaps |
| 1 Foundation/DB/auth | frontend + Go skeleton, configuration, local run, migrations, safe demo seed, provider auth, protected endpoint, CI baseline, early host smoke | Routine cheap/medium; schema/auth strong/high |
| 2 Design system | tokens, shell, responsive header/search, cards, shared states; mobile/desktop screenshots and checks | Cheap/medium; design review |
| 3 Homepage/catalog/search | backend-driven blocks, URL state, filters, sorting, partial/typo search, pagination and responsive storefront | Cheap/medium; search edge cases strong if needed |
| 4 Product/offers | detail, compare sellers and regions, stock, add-to-cart states | Cheap/medium |
| 5 Cart/checkout/keys | guest merge, quote, explicit price reconfirmation, atomic idempotent simulated checkout, order keys, concurrency tests | Strong/high; independent sensitive review |
| 6 Account/admin | history, wishlist, minimal admin protected CRUD and inventory/home content; ensure no exposure | Routine cheap/medium; authorization strong/high |
| 7 Quality/security/UX | regression, critical failure scenarios, authorization, mobile/a11y, explainable code and fix defects | Strong review; cheap routine test work |
| 8 Deployment/submission | reproducible public stack, signed-out smoke, required links, full transcript audit, demo walkthrough | Cheap/medium; strong if deployment/debugging warrants |

Parallelize only independent work in separate branches/worktrees when owner approves. Do not lose time on unnecessary infrastructure. First build a vertical slice through Go+DB+frontend early, rather than polishing static pages that hide integration risk.

## Definition of task done
Acceptance met, diff scoped, tests or manual evidence with limitations, docs/progress updated, logical commit (if authorized), transcript preserved, reviewer accepts or identifies specific remaining verification. Phase completion requires all core gate evidence, not merely code generation.

## First implementation prompt skeleton
Goal: inspect existing repository, bootstrap Phase 1A only. Read AGENTS, PROGRESS, ARCHITECTURE, DEPLOYMENT, relevant DECISIONS. Preserve existing files/config and Git state. Establish frontend and Go API skeleton with health endpoint, environment examples, local run instructions, package locks and baseline tests. No production deploy, auth, schema or commerce logic in this task unless already present; report existing work and conflicts. Verify local builds/tests and record commands; update PROGRESS and README setup with observed facts. Commit only scoped changes if authorized. Report diff, evidence, blockers and next action.
Use routine coding model/medium; fresh session reading docs and actual repo. Reviewer gates later schema/auth tasks separately.
