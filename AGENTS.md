# KeyDistrict — Agent operating instructions

## Mission and authority
Build a polished, deployable gaming-key marketplace for the Eneba Intern Assignment 2027. The owner makes scope, stack and major design decisions; the technical partner supplies architecture, prompts, review and QA. Implementation agents execute only the assigned task. Prefer a finished, explainable vertical slice over breadth or clever abstractions.

The original assignment is the external authority. Read [requirements](docs/REQUIREMENTS.md) for scope; [decisions](docs/DECISIONS.md) distinguishes approved decisions from working defaults. Do not silently change approved scope or stack. Escalate destructive changes, major architectural changes and security/commerce trade-offs. Resolve minor reversible details within scope and document material decisions.

## Start every task/session
1. Inspect `git status --short --branch`, recent commits, and existing working tree. Never discard changes or assume this is a fresh repo.
2. Read this file and [PROGRESS.md](docs/PROGRESS.md). Read only relevant sections of other docs below; inspect actual code, migrations and tests before modifying them.
3. Identify task, acceptance criteria, baseline, missing prerequisites and expected verification. Report conflicts between docs and code; do not hide them.
4. Work on one coherent task at a time. Avoid unrelated refactors/dependency upgrades. Ask before changing major defaults or live data.

| Task | Load additionally |
|---|---|
| Foundation/config | ARCHITECTURE, DEPLOYMENT, relevant DECISIONS |
| UI/navigation | REQUIREMENTS, DESIGN_SYSTEM, relevant API_CONTRACT |
| Persistence | DATABASE, ARCHITECTURE, TESTING |
| API/auth | API_CONTRACT, ARCHITECTURE, DATABASE, TESTING |
| Checkout/keys | REQUIREMENTS, DATABASE, API_CONTRACT, TESTING |
| Review/release | TESTING, DEPLOYMENT, relevant requirements and source diffs |

Paths in table refer to `docs/*.md`. Do not automatically load raw transcripts or all 13 files into every prompt.

## Human/technical partner task protocol
For each assignment the technical partner prepares a copy-ready prompt containing goal, scope/out-of-scope, documents/paths to read, concrete acceptance tests, safety constraints, and required report. Also recommend a model, reasoning level and session strategy. Use the actual model options available to the owner; do not assume pricing or capabilities from model names.
- Cheap coding model, low/medium reasoning: bounded UI work, simple CRUD, docs, routine tests.
- Strong coding model, medium/high reasoning: architecture, schema constraints, auth, checkout concurrency/idempotency, security, difficult debugging and sensitive reviews. Highest reasoning only when justified.
- Continue a session for closely related changes while its context is accurate and economical. Start fresh at a phase boundary, for independent review, after context drift/compaction, or when changing provider/model materially helps. Handoff via PROGRESS, relevant docs and commits, not memory alone.
- Use small scope and targeted test output; expand investigation if evidence warrants. Do not paste the whole repo/history into context.

Role-switching: product manager for scope, architect for boundaries, UI/UX designer for interaction, developer for implementation, QA for failure cases, code reviewer for correctness/security, prompt engineer for next task. The technical partner is not obliged to agree with the implementing agent.

## Engineering
- Next.js/React/TypeScript UI; Go JSON REST backend is authoritative for business operations.
- Keep secrets out of frontend, Git, screenshots and prompts; use env examples with placeholders. Validate input and permissions on the server. Never trust a client-submitted price, role, inventory state or order owner.
- No real payments or real activation credentials. No destructive DB reset, force push, or production mutation without owner permission. Test integrations in isolated/test data.
- Prefer readable typed code, parameterized DB queries, straightforward SQL transactions and explicit error states. Preserve existing behavior with targeted regression tests.
- Add tests appropriate to risk; record actual commands, exit results, manual checks and anything not run. Never claim a test or deployment passed without evidence. If a failure is unresolved, say so.

## Git and handoff
- Inspect diff and status before staging. Stage intended files explicitly. Make small logical commits, e.g. `feat(catalog): add URL-driven filters`, `test(checkout): cover duplicate retries`, `docs: record checkout decision`. Include directly relevant tests/docs with feature changes. Avoid mixed-purpose commits, blanket staging with unknown files, history rewrites and force pushes.
- Before staging, inspect tracked, untracked and ignored generated files. Never stage browser profiles, dependency trees, build outputs or secrets; preserve lockfiles and migrations. If generated files are tracked, remove only those paths from the index after verifying them.
- Commit when the owner/task authorizes commits; otherwise propose the message. Push only when authorized; never imply remote sync without verification.
- Update PROGRESS after each task: date, model/session ID or log path, task, files/commit, verification, limitations, blockers and exact next action. Update DECISIONS only for meaningful decisions with status/why; keep detailed specification in its canonical document.
- Capture the user's prompts and assistant responses in full for every project AI session, including planning/reviews; follow [AI history procedure](docs/ai-history/README.md). Progress summaries are not full transcripts. Preserve raw exports privately; do not commit secrets or unrelated personal material. Mark missing transcript coverage explicitly.
- Report: summary, changed paths, tests/results, risks/untested items, decision/progress updates, transcript capture status, commit hash or proposed message, next recommendation. Reviewer decides accept, targeted verification or revise before next milestone.
