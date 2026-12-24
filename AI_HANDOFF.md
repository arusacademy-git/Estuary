# AI_HANDOFF.md

## Project Handoff Baseline

- **Project:** Estuary — staff payment requests, approval routing, Finance processing, reconciliation and audit records.
- **Updated:** 22 December 2026. This current baseline and the consolidated update below supersede conflicting historical notes, package counts and old run instructions later in this document.
- **Workspace:** `C:\Users\hp\code\Estuary` is a manual copy-ready documentation/source scaffold. Production replacements are under `generated/src`; their relative paths mirror the separate live Next.js project's `src/` directory. The scaffold has no independent package manifest, runtime, database, full-build runner or Git metadata.
- **Live source:** `C:\Users\hp\OneDrive\Documents\Estuary-main` is read-only during this collaboration. Do not copy into it, deploy, run migrations or mutate live records as part of preparing this handoff. User copies complete files manually. Preserve existing generated shared changes when working on another payment type; generated source is not a complete mirror of the live project.
- **Source baseline:** latest inspected pulled local main HEAD is `a0f2915b0dcb1dd9bca8f5223bab3ca239e83cc4` (merge PR #358), read-only during Claims preparation. Remote GitHub was not fetched. Earlier observed `acbd5efd581022e003923c007e7935798ed154a0` and historical source notes are superseded for this local comparison. Preserve accumulated generated shared changes; it is not a complete live-project mirror.
- **Ownership:** manual-copy repository mode. User prefers existing production files and a full numbered, clickable copy list. Say explicitly when a new production file is necessary. No new production files, schema migrations or environment variables were introduced by the latest Petty Cash and Travel Allowance packages. Afiq owns migration authorization; the user reports he applied the earlier Manager-settings migration.
- **Slack:** user reports SUCCESSFUL development testing through Slack bank approval and Finance completion using the separate personal test workspace/app, Cloudflare Tunnel and localhost. They copied the files, configured development credentials/member ID, invited the bot after `not_in_channel`, sent a fresh list and completed the flow. This is user-reported manual verification, not an agent-observed server/deployment or real bank transfer test; payment type was not specified. Two existing bank files select development credentials only when `ESTUARY_BANK_SLACK_DEV=true`; see generated/FINANCE_BANK_DEV_SLACK_COPY_FILES.md. Afiq's server retains existing credential selection with the switch absent/false; keep its existing env, app Request URL and employee links unchanged.
- **Verification:** focused tests use the separate live project's installed dependencies; browser tests use Chrome with mocked APIs. Type/lint checks read generated source through overlays. There is no independently deployable scaffold or full application build here. These automated checks do not imply live verification. Separately, the user reports the local development Slack approval → Finance completed flow succeeded, as recorded above; this does not verify every payment type or Afiq's deployed environment.

Current workflow decisions:

| Payment type | Manager request/approval policy | Current status |
| --- | --- | --- |
| Invoice | Admin Manager approval defaults OFF; saved per new request. ON adds Manager approval before Director; OFF is notification-only. | Workflow, final request rejection, Manager action panel and Prisma project sub-codes prepared. |
| Cash Advance | Same saved Admin toggle; OFF retains optional signed Manager acknowledgement. Director approval/signature stays ON. | Workflow, Prisma sub-codes, final initial rejection and reconciliation corrections prepared. |
| Petty Cash | Same saved Admin toggle. ON requires **every distinct assigned project Manager** before Director; OFF Managers are notified only. | Workflow, per-expense Prisma sub-codes, real office balance display and form layout/refresh fixes prepared. |
| Travel Allowance | **Only active project Managers can request. No Manager approval stage or toggle.** | Latest 25-file workflow package includes Prisma sub-codes. Director → Finance → existing Slack bank approval → proof upload completes. |
| Payment Voucher | **Managers are notified only. No Manager approval toggle.** | Existing implementation remains; final workflow update still pending and planned last. |
| Claims | All requester roles go directly to Finance; assigned Managers/Director are notified only. No Manager toggle. | Latest 17 existing-file package preserves Afiq forms/sub-codes, adds developer Director testing, final request rejection and proof-to-completed. |

- Initial request rejection for updated Invoice/Cash Advance/Petty Cash/Travel Allowance flows is final, reasoned and retained for audit. Requesters submit a new form rather than amend/resubmit. Cash Advance/Petty Cash reconciliation corrections remain separate and preserve their original deadlines. Existing bank return/retry behavior is distinct from initial request rejection.
- Manager toggles affect **new submissions only**. Existing requests retain saved routing. Do not dynamically reroute existing pending requests when the Admin setting changes.
- Requester identity, not merely selected workspace, prevents self-approval/Finance processing. Keep original requester and eligible employee beneficiary visibility when assignees/statuses change.
- Invoice, Cash Advance and Petty Cash sub-codes use active Admin Prisma rows per selected project; shared A1–A6 is fallback only for a project with zero directory rows. Inactive-only rows and failed lookups do not enable fallback. Save trusted snapshot identity/name/code plus the existing parent project ID. Travel Allowance now uses this same resolver for each travel line/group; later updates supersede earlier notes that it had shared choices only.

## Session update — workflow-aware transaction-proof Slack wording

- Updated ONE existing production file lib/slack/request-thread.ts. Proof notice now says “Transaction proof uploaded” and uses saved submission.current_state_code: COMPLETED explicitly says request completed; nonterminal workflows never claim completion. Claims/Invoice/Travel workflows already complete on proof upload; unchanged persistence.
- Cash Advance nonterminal notice retains requester reconciliation and Finance verification; Petty Cash retains cash-release/reconciliation/Finance verification guidance. Other unfinished legacy/payment workflows indicate remaining steps. Existing CA/PC reconciliation completion notice remains intact. Same thread, targeted mentions, delivery deduplication, subtype labels and credentials unchanged.
- Mocked test covers all six Claims types plus completed Invoice/Travel/PV, unfinished CA/PC, and historical unfinished Invoice. Existing notification/Claims subtype regressions passed; focused TS/lint verification uses live dependencies. No live DB/Slack/full build. No migration or new production file.

## Session update — distinct Internet and Commute Slack submission names

- Updated ONE existing production file lib/slack/request-thread.ts. Submission root uses saved snapshot.lines internetCommuteKind: all INTERNET becomes New Internet Claim request; all COMMUTE becomes New Commute Claim request. Mixed, empty or historical unknown kinds retain Internet/Commute Claim. No form/account-code/sub-code/workflow/env changes or migration.
- Same-thread update routing, recipients, credential selection and delivery deduplication preserved. Existing posted messages are not rewritten; applies to new submissions after manual copy/restart.
- Mocked Claims Slack tests cover Internet, Commute, mixed and missing-kind/empty fallback. Same-thread recipient/delivery regression passed; focused TS/lint verification uses separate live dependencies. No real Slack/DB/full build.

## Session update — Mileage map/distance supporting documents

- Updated THREE existing files: claim-form.tsx, claims/validation.ts and claims/policy.ts; copy guide generated/CLAIMS_MILEAGE_DOCUMENTS_COPY_FILES.md. No new production file or migration. Original Claims package plus these two newly included policy/validation paths now totals 19 existing production files; older 17-file counts describe the earlier package.
- Mileage now exposes existing up-to-two upload/Google Drive controls with map/distance guidance. New submissions require evidence on each trip; client/server validation agree. Drafts may remain incomplete and historical records remain readable. Existing storage and Finance/record evidence viewers already handle these receipts. Missing-document summary no longer exempts Mileage.
- Current Afiq policy/validation bases retain account-code normalization, entitlement settings, project/sub-code behavior and mileage rates; reviewer testing changes preserved. No database/Slack/env/live source mutation.
- Passed mocked repository/API evidence requirement/two-link persistence/unchanged total/incomplete draft tests and actual Chrome Mileage controls plus prior reviewer/rejection regressions. Focused type/lint checked with separate live dependencies. Not a full build or live upload verification.

## Session update — Claims developer Manager and restricted Director choices

- User requested full-width Project Manager (notified) field offer Developer Test Manager; four entitlement claim types permit only Felicia and Developer Test Director. Updated FOUR existing files: claim-form.tsx, claims/types.ts, Claims collection route.ts and claims/prisma-repository.ts. Guide generated/CLAIMS_DEVELOPER_REVIEWERS_COPY_FILES.md; all already in original17-file set. No new production file/schema migration/env.
- Developer project-entry modal dropdown offers assigned project Manager or Developer Test Manager, per entry via optional developerManagerId JSON field. Client draft/table display retains choice; server authenticates developer matching requester/org, checks active same-org ProjectManagerAssignment for test Manager, derives distinct notification recipients and leaves other project Managers intact. No Claims Manager approval/toggle is added. Ordinary users retain read-only assigned Manager. Screenshot field position/classes unchanged.
- Internet/Commute combined type, PD, Tech and Medical developer Director dropdown limited to Felicia email match and Developer Test Director. Server rejects other developer-selected Directors for these types. Switching types defaults back to Felicia unless test Director explicitly selected, with no historical third-Director fallback option on restricted types. Ordinary users keep fixed Felicia. Expense/Mileage Director choices unchanged. This supersedes earlier broad developer-any-Director allowance for non-project Claims.
- Passed extended actual mocked repository/API tests for developer identity/org/active assignment, forged/inactive Manager denial, selected-entry override/other project recipients and four-type Director restriction, plus prior lifecycle guards. Actual form/entry Chrome tests cover option limits, Manager dropdown and preserved ordinary read-only fields; prior Finance rejection UI still passes. Focused TS/lint zero errors. No real DB/Slack/full build. Manual four-file copy; baseline first.

## Session update — same-thread Slack workflow notification mentions

- User receives root submission notification but later thread updates appear silently unless opening channel. Checked official Slack docs: thread notification subscriptions/mentions and user sound/DND preferences govern alerts; cannot force audible sound. Updated only existing lib/slack/request-thread.ts, guide generated/SLACK_THREAD_NOTIFICATIONS_COPY_FILES.md.
- Status/payment-proof/CA-PC completion replies now mention mapped requester and current assignee, preserving same root thread_ts/channel. Mentions are deduplicated with prior special recipients; unlinked members do not stop posting. Existing Finance-only SUBMIT_RECONCILIATION mentions retain requester exclusion. Existing developer mapping mechanism retained; member IDs must match the posting workspace (bank dev workspace ID alone does not link a person in Arus).
- No new roots/DMs/channel-wide broadcasts or @channel/@here, no bank/dev app/token/secret/env change, no approval/workflow change. Existing per-transition/payment/completion delivery markers still prevent duplicates; old messages are not replayed. Applies to future updates. User should enable Get notified about new replies and Slack notification sounds/unpause; personal settings not changed by agent.
- Mocked actual dispatcher test covers targeted recipients, same thread/channel, duplicate/member absence/retry/delivery dedup and Finance-only reconciliation submit. Focused TS/lint and existing CA/PC/Claims Slack regressions checked. No real Slack/DB action, sound or OS preference verification/full build. Baseline first.

## Session update — completed Cash Advance reconciliation table overlap

- User showed Account text overlapping Amount in the completed reconciliation expense table. Added scoped completedReconciliationTable class in existing payment-records/components/cash-advance/cash-advance-detail.tsx and widths/wrapping/right-aligned single-line amounts in cash-advance-records.module.css. Header/row padding retained; table minimum820px within existing scroll wrapper for narrow screens. Only actual-spend table changed, not planned/participant tables or any financial data/actions.
- Two-file guide generated/CASH_ADVANCE_COMPLETED_TABLE_COPY_FILES.md. Existing exact/under/overspend/content/conditional form regression passed, followed by actual rendered CSS/Chrome text-bound checks with long account at1440/1000/650/390 widths. No new production file/migration/live DB/Slack/full build. Baseline stays first.

## Session update — Finance sees submitted Cash Advance receipts

- User reported Finance only saw original Planned expenses/signatures when verifying reconciliation. Shared cash-advance-review-details.tsx lacked rendering of record.reconciliation evidence. Added Submitted reconciliation and receipts before planned expenses for non-draft reconciliations: actual expense date/supplier/description/account/project/sub-code/receipt/amount, actual total, participant/balance proof and requester remarks. Existing original plan/signatures preserved for comparison.
- Two existing copies: shared/cash-advance-review-details.tsx and cash-advance.module.css; guide generated/CASH_ADVANCE_FINANCE_RECEIPTS_COPY_FILES.md. Uploaded PDF/PNG/JPEG with matching base64 MIME prefix support inline preview and download, web receipt links use existing safe DocumentReferenceChip, missing/unsafe files show unavailable. Preview reconciles against currently submitted files to avoid stale evidence on record changes. Draft receipts are not shown as submitted evidence.
- No receipt persistence/API, amounts, status/verification action, deadline/workflow or migration/new production file change. Exposes saved requester evidence; absent historical receipts cannot be recovered by presentation change.
- Passed actual component Chrome fixture with mocked record/signatures for upload preview/download, web links, missing/unsafe fallback, participant/balance proofs, remarks, draft hiding and retained plan; focused TS/lint zero errors. No live DB/Slack/full build. User copies two complete files; baseline remains first.

## Session update — Cash Advance Finance reconciliation typography/layout

- User showed all-uppercase blue deadline notes and overlapping Project/sub-code/Total in Finance rail. Updated THREE existing files: cash-advance-detail.tsx adds deadlineCard class; finance/cash-advance-reconciliation-review.tsx adds financeReconciliationCard class and readable outcome labels; cash-advance.module.css scopes sentence-case muted body notes and full-width wrapping Project plus two-column remaining summary rows, with gaps before buttons/notes.
- Underlying saved EXACT/UNDERSPEND/OVERSPEND values unchanged; displays Fully spent/Balance returned/Overspent. No workflow/action/deadline/calculation/API or persistence changes. Guide generated/CASH_ADVANCE_FINANCE_RECONCILIATION_STYLE_COPY_FILES.md; no new production file/migration.
- Passed actual card/CSS Chrome fixture with mocked data at300/360/420px: no uppercased notes or overflowing project/summary values, verify and reasoned-return controls unchanged. Focused TS/lint overlay zero errors. No live DB/Slack/full build; manual three-file copy. Baseline remains first.

## Session update — reconciliation review matches requester form review

- User requested the reconciliation review look like the initial request's form-review page. Updated TWO existing files: staff/reconciliation/reconciliation-review.tsx and cash-advance.module.css. Reuses existing cashReviewCard/Main/Aside/Title/Section/Grid/Actions classes. Details/expense table/evidence/remarks left; totals/outcome/participant summary and Submit/Back buttons right; stacks below1000px with table overflow contained. Existing parent CA tile/header/Close retained.
- Same props/callbacks/saving state, expense totals/project/sub-code, all exact/under/overspend conditions, participant/balance evidence and remarks retained. No signature/extra acknowledgement requirement added, no API/persistence/workflow/deadline change. Guide generated/CASH_ADVANCE_RECONCILIATION_REVIEW_COPY_FILES.md; no new production file/migration.
- Passed actual React review render matrix, actual review+parent/expense editor Chrome fixture (mocked other panels/APIs) for desktop/mobile layout/no overflow, amounts/project values, submit/back/Close interactions, and focused read-only TS/lint zero errors. No live DB/Slack/full build. User copies two complete files. Baseline remains first.

## Session update — Cash Advance reconciliation inherits original project/sub-code

- User requested expense Project name/Sub-code pull from original CA instead of selecting unrelated values. Updated NINE existing files in generated/CASH_ADVANCE_RECONCILIATION_PROJECT_COPY_FILES.md / tests/cash-advance-reconciliation-project-files.json. No new production file/migration/env. Read-only paired project/sub-code fields replace Division selector; Amount full-width row below and receipt row below that. Add/restored/Appendix-A imported rows inherit saved request values. Missing historical sub-code is shown as not recorded, never fabricated or re-resolved from today's Admin directory.
- Existing CashAdvanceExpense.division stores original projectName for backward compatibility; added optional expense.projectSubCode to existing types/Zod JSON shape. New helper in existing CA policy binds both from original mapped request; client uses it for initial/new/imported rows and outgoing payload. Repository applies it during draft save AND submission, overwriting forged client values. Original historical records untouched. Review expense table and Finance reconciliation summary expose project/sub-code. No amount, receipt, participant, deadline/correction or notification logic changes.
- Passed extended actual mocked CA workflow repository/API regression including forged project/sub-code replaced in draft and submitted reconciliation, plus prior lifecycle/guards/deadline behavior; Chrome actual parent/expense editor check for readonly fields, restored/new/imported rows, draft payload and totals/review/Close/responsive layout; focused changed-file TS/lint zero errors. No live DB/Slack operations/full build; user copies nine files manually. Baseline remains first.

## Session update — Cash Advance reconciliation summary static scrolling

- User requested the reconciliation summary be static when scrolling. Removed sticky behavior within the existing reconciliationContent scope using position:static/top:auto in cash-advance.module.css; summary now scrolls normally with the form. Only existing stylesheet needs recopying. No amount, submission or workflow change. Baseline stays first.

## Session update — Cash Advance opens requester reconciliation directly

- User requested pending Cash Advance omit intermediate record details/Start reconciliation and show reconciliation immediately like Petty Cash. Updated existing payment-records/components/cash-advance/cash-advance-detail.tsx: original requester with PENDING_RECONCILIATION or RETURNED_TO_STAFF at RECONCILIATION opens existing CashAdvanceReconciliation directly. Other viewers/completed records retain existing detail path.
- Existing reconciliation component now accepts optional onClose and shows Close in its shared entry/review header; existing CA stylesheet reserves its header space and styles the close control. CA tile/content gutters retained. Three existing copy files total in updated generated/CASH_ADVANCE_RECONCILIATION_SPACING_COPY_FILES.md. Keep use-client directive first. No status transitions, payloads, calculations, deadline/correction/auth policy changes or new production file/migration.
- Passed actual host preloaded-hook fixture for original requesters across roles/pending/returned states, Close forwarding and other reviewers retaining details. Actual component/CSS Chrome fixture verifies edit-review-edit, draft amounts, responsive gutters and Close. Focused TS/lint overlay includes both changed components. No live DB/API/Slack actions/full build. Baseline stays first.

## Session update — Finance milestones advance after achieved status

- User reported Finance panel felt lagging because Approved in bank stayed amber after approval and proof did not turn green. Found shared finance-current-next-process.tsx mapped achieved milestones as active (one step behind), not evidence of API latency. Updated only that existing source; guide generated/FINANCE_WORKFLOW_PROGRESS_COPY_FILES.md.
- APPROVED_IN_BANK/FINANCE_VERIFIED now completes bank and activates Upload transaction proof; TRANSACTION_PROOF_UPLOADED completes proof and moves to next reconciliation/completion action; PENDING_RECONCILIATION/PENDING_FINANCE_RECONCILIATION/RECON_PENDING_CHILD_CLOSURE maps to reconciliation rather than processing; terminal COMPLETED/PAID/RECONCILED makes all stages green. Reconciliation copy includes requester and Finance responsibilities. Uses actual saved status; no optimistic DB/bank state or new network polling.
- Passed actual shared React render tests across statuses with/without reconciliation and focused read-only TS/lint checks. No API/persistence, callbacks, refresh events, permissions, workflow, production file additions or migration changes. Earlier successful live dev Slack test remains separate. Baseline stays first.

## Session update — Finance reconciliation button wording

- Shortened Finance table reconciliation action label from Review reconciliation to Review in two existing sources: finance-dashboard.tsx and finance-pending-processing.tsx. Action/status routing and reconciliation behavior unchanged; no CSS/migration/new production file. Wording-only change, no additional tests required. Baseline remains first.

## Session update — Cash Advance reconciliation matches Petty Cash spacing

- User requested same full-width reconciliation header/padding with CA tile. Changed TWO existing files: features/payment-request/components/cash-advance/staff/reconciliation/cash-advance-reconciliation.tsx and cash-advance.module.css. Guide generated/CASH_ADVANCE_RECONCILIATION_SPACING_COPY_FILES.md. Header shows CA red type tile, request number/requester/advance amount and persists through entry/review; same32px desktop/18px mobile content gutters,28px/20px top and40px/28px bottom spacing,24px/18px workspace/card padding/gaps. Mobile header stacks. Other CA screens retain styles.
- Existing expense/Google Sheet/participant allowance/balance-proof panels and instructions preserved, as are original30-calendar-day deadline/correction rules, calculations, draft payloads and submission/Slack notification functions. No new production file/migration/env/live change. User copies two complete files manually.
- Passed focused TypeScript and ESLint overlay plus actual component/CSS browser fixture in Chrome (mocked child panels/APIs): CA tile/header retained edit→review→edit, amount100/balance0 and draft payload preserved, gutters/no overflow at1400/1000/650/390 widths. No full build or real DB/Slack test. Baseline remains first.

## Session update — restore full-width reconciliation header and add PC tile

- User superseded the inset-card request: restore earlier full-width header and add payment-type code tile like Invoice. Updated existing petty-cash-detail.tsx requester-reconciliation header to include PC tile and existing petty-cash.module.css to restore the flush full-width header with desktop three-column tile/reference/total layout and mobile stacking. PC uses its established white/navy outlined type treatment. Body gutters/cards remain padded; no workflow changes.
- Copy TWO existing files now (detail TSX plus CSS), guide generated/PETTY_CASH_RECONCILIATION_SPACING_COPY_FILES.md. Responsive CSS fixture check passed at1400/1000/650/390 widths. Earlier inset-card follow-up is historical. Baseline remains first.

## Session update — reconciliation header is an inset card

- User clarified reconciliation header should remain a card, not a full-width modal bar. Updated only existing petty-cash.module.css: header16px radius/border,32px desktop/18px mobile side margins matching content,24px/18px top margin and gap below. Existing Close button is positioned within the card's upper-right reserved space. Earlier flush-header presentation is superseded; no workflow/component changes.
- Updated actual CSS fixture browser assertions; passed inset card geometry, corner radius, gutter alignment and no page overflow at1400/1000/650/390 widths. Recopy the same one stylesheet. Baseline remains first.

## Session update — Petty Cash requester reconciliation overlay spacing

- User showed the requester Petty Cash reconciliation overlay flush to its sides with a large blank band above the header. Updated only existing features/payment-request/components/petty-cash/petty-cash.module.css, scoped to `.reconciliationPage.embeddedRecord`; removed inherited68px top reserve and Back-row space, made header flush to top while reserving room for existing close control, matched review overlay32px desktop/18px mobile gutters and28px/20px content top padding,24px/18px card padding/gaps and40px/28px bottom padding. Mobile header stacks. No component, reconciliation calculation/deadline/correction/upload/submission behavior or standalone page change.
- One-file guide generated/PETTY_CASH_RECONCILIATION_SPACING_COPY_FILES.md. Passed actual CSS geometry in Chrome with representative reconciliation markup at1400/1000/650/390 widths (header top, gutters, padding, no page overflow). No claim of live/real component interaction verification or full build. No new production file/migration/live mutation. Baseline stays first.

## Session update — Travel detail label

- Renamed the completed Travel Allowance expandable label and accessible table name from Daily breakdown to Details at user request. Only existing travel-allowance-record-detail.tsx needs recopying for this wording change; layout and values unchanged. Browser selector updated to match. Project Handoff Baseline remains first.

## Session update — Travel Allowance daily breakdown table

- User requested Daily breakdown as a table for Finance. Updated the same TWO existing record-detail TSX/CSS files linked in generated/TRAVEL_ALLOWANCE_COMPLETED_TABLE_COPY_FILES.md. Keep existing expandable Daily breakdown; content now has one row per employee/travel-date line, ordered by date, with number, employee, date, reason/project/sub-code, meals/rates, special/note and total. Uses existing scoped table layout plus12px top gap. Original record lines are copied before sort; no persisted order, grouping, amounts or workflow changed.
- Completed content/grouping/totals regression passes. Browser layout fixture now expands Daily breakdown and checks its five rows plus headings/amounts/text boundaries for both tables at desktop/narrow/mobile widths. Focused TS/lint uses existing completed-table check. No new production file/migration or live operation. Copy both existing TSX and CSS for this follow-up; baseline stays first.

## Session update — completed Travel table one-line headings and currency

- User showed Special header and RM0.00 wrapping after copying the prior layout. Updated only existing travel-allowance-records.module.css: headings nowrap, Special/Total widened to12% each, other columns rebalanced, Special amount nowrap with note text still allowed to wrap, first-edge16px/last-edge20px padding. Minimum table width820px keeps narrow viewports readable using existing wrapper scrolling. No calculations, workflow or component changes in this follow-up.
- Existing completed content/totals regression and actual CSS/browser text-bound checks passed. Browser regression now also explicitly checks headings and Special/Total currency stay on one line at desktop/narrow/mobile sizes. Copy only the stylesheet for this follow-up; previous two-file package remains the complete table fix. Project baseline remains first.

## Session update — completed Travel Allowance table layout fixed

- User reported overlapping reason/project and meal/rate text after Finance completion. Changed TWO existing files: features/payment-records/components/travel-allowance/travel-allowance-record-detail.tsx and travel-allowance-records.module.css. Guide generated/TRAVEL_ALLOWANCE_COMPLETED_TABLE_COPY_FILES.md. No new production file/migration; original full workflow package remains25 sources plus this stylesheet follow-up.
- Render reason and project on separate lines and each meal label/rate-count as a spaced pair. Scope fixed column widths, normal/anywhere wrapping and top alignment to completedTableWrap/completedTravelTable to avoid list styles/long strings overlapping adjacent cells. Existing responsive wrapper scrolls at narrow widths with740px minimum table width; normal desktop layout fits. Employee grouping/dates/rates/counts/special allowances/totals unchanged.
- Passed existing completed-details/grouped totals regression; actual generated render/CSS in Chrome checked text bounds with long project/purpose at1440/1100/800/390 widths; focused component TypeScript/lint zero errors. No full build or live DB/Slack/application mutation. User copies both files manually.
- Prior Travel approve/reject framework404 remains a separate issue; restart guidance was supplied and no successful retry has been reported. Do not conflate the layout fix with route resolution. Baseline remains first.

## Session update — Travel Allowance HTML404 evidence, restart pending

- User supplied failed request URL ending `/api/v1/payment-requests/travel-allowance/cmxzu2p1h0005tr20sf8esavx/director-approve` and HTML response whose title/body are Next's “404: This page could not be found.” Terminal confirms POST404. This is framework page404, not the JSON401/403/409 emitted by the inspected action handler.
- Exact source filenames checked: both director-approve/route.ts and director-return/route.ts exist in inspected local-main checkout. next.config.ts uses custom distDir `.estuary-next` (earlier default .next check was insufficient); API path is not affected by configured UI-only rewrites. Current `.estuary-next/dev/server/app-paths-manifest.json` has Travel collection/detail but no compiled Director action entries. Dev manifests can be lazy, so this supports runtime route discovery/cache investigation but does not prove a cache defect or which server process is serving the user's port.
- Next non-mutating guidance: stop only Estuary dev terminal and restart `pnpm dev` from C:/Users/hp/OneDrive/Documents/Estuary-main, confirm port3000 and retry. Keep Cloudflare process running. If404 persists, confirm actual running checkout/port and inspect regenerated manifest before changing source or clearing cache. No source, live cache, process, env or record was altered by the agent. No fix verified yet.

## Session update — Travel Allowance approve/reject 404 investigation pending

- User reports generic “Travel Allowance request failed (404)” on both Director actions for TA26-12-03. Read-only inspection confirms generated and separate local-main client post to `/api/v1/payment-requests/travel-allowance/{id}/director-approve` and `/director-return`; both matching route.ts files exist and modal passes record.id.
- These source handlers return JSON message responses for401/403/409 and do not intentionally return404. Screenshot generic fallback therefore suggests missing/unmatched runtime route or another response without message; exact running checkout/build/request remains unconfirmed. Do not claim a workflow/authorization fix or remove guards without runtime evidence. Inspected checkout has no default .next route manifest at checked locations; that alone does not identify which checkout/server the user runs.
- Requested user F12 Network failed Request URL and Response text only, excluding cookies/authorization headers. Waiting for evidence; no source, live server, record or environment changed during investigation. Project baseline remains first.

## Session update — Claims workflow prepared, 17 existing copies

- User confirmed “Notify managers and directors and simultaneously go to finance for verification.” All six types/requester roles have no initial approval/acknowledgement gate. Flow: submission/informational notices → Finance verification/processing → assigned Director bank approval through existing Slack → Finance proof upload → Completed. Claims Admin row is static Not required, not a disabled future toggle. Existing Invoice/CA/PC toggles preserved.
- Guide: generated/CLAIMS_WORKFLOW_COPY_FILES.md; manifest generated/tests/claims-workflow-files.json. Refreshed 15 Claims-specific bases from inspected pulled local main a0f2915 (PR358), then patched existing generated Admin/request-thread files, total17 existing production replacements. No new production file/migration/env. Exact claim-form diff was checked: only developer Director choice and associated checks; Afiq's layout, per-type project/sub-code behavior, receipts, codes, limits/proration and calculations retained.
- Authenticated developer accounts may select active same-org Directors including Developer Test Director on non-project types as well as existing Expense/Mileage dropdowns. Ordinary fixed non-project Director remains enforced on server; forged developer choices and wrong requester/org/inactive Director are rejected. Creator identity comes from auth, not request body.
- Informational in-app notices persist with submission; Slack notice mentions linked project Managers/selected Director/Finance without buttons, using existing regular notification credentials. Draft saving sends none; draft submission sends notices. User explicitly chose no organization-wide Manager broadcast for non-project Claims. Current schema has no requester-to-Manager field and non-project normalization clears Manager IDs; these therefore notify Director/Finance with no invented Manager recipient. Future employee-manager mapping requires separate work.
- Finance request rejection requires a reason, saves REJECTED/closed_at/null assignee plus audit, transition and requester notice, retains original snapshot and blocks edit/resubmit. Legacy returned/rejected states display as closed. Draft editing preserved. Existing bank reservation locks/checks protect Finance rejection. All five Finance action APIs bind signed-in same-org Finance user; repository prevents acting on one's own Claim regardless of selected workspace. Bank self-approval denied. Manager/Director initial endpoints stay retired.
- Proof upload after bank approval completes directly in the same transaction with proof evidence and COMPLETE transition. Historical proof-uploaded records retain compatibility completion endpoint. Existing Slack bank retry remains distinct from final initial rejection; existing bank app development switch/token/secret/channel code untouched. Prior user-reported successful dev Slack flow is not verification of this newer Claims package.
- Passed actual repository/API mocked checks; Chrome actual form/six developer dropdowns/ordinary fixed routing/Finance reason controls; actual Admin no-Claims-toggle check; mocked real Slack notice recipient/closed wording/deduplication checks; existing six-type completed-details regression; focused TypeScript/lint overlays. No real DB/Slack/bank actions, migration, live project writes or full build. User must manually copy17 files, restart and test a new dummy Claim.

## Session update — Claims workflow inspection, clarification pending

- User supplied Claims Finance-first diagram for all requester roles; preserve Afiq's updated claim forms, type-specific project/sub-code behavior and existing calculations. Expense/Mileage already allow Director selection; other claims use a fixed Director. User requests Developer Test Director dropdown access for testing without changing normal fixed routing.
- Read-only local main inspection now observes HEAD a0f2915 (merge PR358), newer than the historical baseline HEAD; remote GitHub was not fetched. Live Claims repository already submits to PENDING_FINANCE_VERIFICATION and retires request-stage Director decisions. Non-project claim Director is fixed both in form and claimProjectRouting server code; a UI-only dropdown change would be overwritten. Any developer override must be authenticated/server-validated and preserve ordinary users' routing.
- Clarification requested and pending: user also asked whether a selected project sub-code adds Director approval, which conflicts with the diagram and current Finance-first implementation. No Claims source changed yet. Confirm whether all Claims remain Finance-first with Director bank approval after processing, or whether project-coded Claims gain initial Director approval. Do not infer this approval rule from presence/absence of a sub-code or silently restore retired approval endpoints.

## Session update — development Slack test succeeded through Finance completion — 22 December 2026

- User confirmed: “done, i've tried until finance completed, it's succeed.” Record the development Slack approval → system status update → Finance completion path as successfully tested by the user. Payment type, real bank execution and every intermediate upload were not independently specified/observed; do not broaden this to all workflows, bank settlement or deployed-server verification.
- Setup used a separate Estuary Dev app in the personal Estuary Dev Test Slack workspace, Cloudflare Tunnel forwarding to localhost, private local development token/signing secret/channel settings and the new workspace member ID for Developer Test Director. User saved the development app Interactivity Request URL, restarted Estuary and sent a fresh list. Initial `not_in_channel` was resolved by inviting the bot; no restart was needed for channel membership.
- Server compatibility was rechecked in source: financeBankSlackConfiguration uses development credentials ONLY when `ESTUARY_BANK_SLACK_DEV === "true"`. When absent/false it uses the existing SLACK_BOT_TOKEN, SLACK_SIGNING_SECRET and SLACK_FINANCE_APPROVAL_CHANNEL_ID. Shared request notification configuration, callback path, Director/org/batch authorization and existing signature validation remain. The credential-selection code was changed in two existing files; do not describe those source files as byte-for-byte unchanged. finance-slack-batch.ts was supplied on request but was not changed by the development-credentials update.
- Keep development-only settings local. Afiq should leave ESTUARY_BANK_SLACK_DEV absent or false on his server and preserve existing credentials, member mappings and the shared app Request URL. Do not copy private local environment values to that server. No server configuration/deployment or live record was modified by the agent in this documentation session.
- User is resting; no additional work requested. When resuming quick-tunnel testing, keep both processes running and update the development app Request URL if a new tunnel hostname is generated. Do not restart resolved member-link troubleshooting based only on older notes. Return-to-Finance, all payment types and production behavior were not confirmed by this successful-test report.

## Session update — separate bank development Slack app — 22 December 2026

- User explicitly authorized isolated bank testing with a separate development token/signing secret while preserving existing Estuary configuration. Changed TWO existing production sources: finance-payment-list.ts and finance-payment-list-preparation.ts. New manual guide: generated/FINANCE_BANK_DEV_SLACK_COPY_FILES.md; no new production file/migration.
- `ESTUARY_BANK_SLACK_DEV=true` selects `SLACK_DEV_BOT_TOKEN`, `SLACK_DEV_SIGNING_SECRET`, `SLACK_DEV_FINANCE_APPROVAL_CHANNEL_ID` together. All are required in development mode with no fallback. Default/false preserves existing bank credentials. Only the selected signing secret is accepted; current timestamp/signature checks and Director/org/batch authorization remain intact. Sending, modal opening, fallback replies and preparation channel preview use the same configuration; regular request notifications are untouched.
- User is installing the development app in their personal test workspace. Next: obtain app credentials privately, invite bot to test channel, add local env settings, set development app's Interactivity Request URL to Cloudflare HTTPS tunnel + `/api/v1/finance/payment-lists/slack/actions`, restart, verify workspace member mapping and send a fresh dummy list. Actual tunnel URL/secrets were not collected. Existing shared app URL must stay unchanged. One instance selects one bank app; old messages remain associated with old app.
- Focused mocked credential-routing/security checks and read-only TypeScript/lint overlays cover the two changed files. No live DB/Slack/bank action, environment edit, tunnel installation or full build. Existing global ESTUARY_SLACK_MODE behavior retained; mock still sends nothing. At the time of this implementation entry the callback was unverified; the newer successful-test session above supersedes that status for the user's development test only.

## Session update — Travel Allowance Prisma sub-code integration — 22 December 2026

- User requested selected-project Admin sub-codes with shared fallback and server validation, matching Invoice/CA/PC. Updated FIVE existing Travel files only (types, validation, repository, create API and form); guide generated/TRAVEL_ALLOWANCE_SUBPROJECTS_COPY_FILES.md. Full workflow manifest remains25 existing files, with the same links now pointing to latest source. No production file, schema/migration or env addition. Shared resolver/types/requester-safe API were compared with live source and match; reused unchanged.
- Server deduplicates normalized project codes, calls existing loadInvoiceSubprojects/validateInvoiceSubproject under Travel aliases, and resolves every line independently. Active same-org parent is required; any Subproject rows select Admin mode with active options only; zero rows use shared A1–A6. Inactive-only, wrong-project suffixes, foreign/inactive parents and lookup failures do not fall back. Zod now accepts normalized Admin alphanumeric suffixes up to existing40-character rule and requires a code for new submissions. API reports directory404/selection400 errors.
- Saves immutable per-line projectSubproject identity/name/code/source and optional real Subproject ID plus existing SubmissionLine.project_id. Client snapshot overrides are ignored. No direct new Subproject FK. Historical snapshots remain readable and already-submitted approvals do not re-resolve changed directories.
- Form/native entry dialog loads each line group's selected-project options, restores valid draft suffixes, clears code/snapshot on project change, refreshes on focus, retries errors and aborts/ignores obsolete fetches. New submission/entry validation checks available suffixes rather than only hardcoded A1–A6; sheet-imported entries also require a valid selected code. Manager-only/no-toggle, final rejection, Director approval, Finance/bank/proof completion and rates/grouping preserved.
- Passed extended travel-allowance-workflow.test.cjs with real resolver and mocked Prisma/auth (multi-project/Admin/shared cases, metadata forgery rejection, immutable snapshots, inactive/error/foreign handling and normalized API400/404/custom code cases, plus prior workflow regressions); travel-allowance-subprojects-browser.cjs with actual form/native dialog (drafts, project changes, late response, inactive/error/retry, custom codes and grouped submission); existing workflow browser and completed-detail regressions; focused workflow TypeScript zero diagnostics and ESLint zero errors. No live database, Slack/bank action or full app build. Baseline remains first.

## Consolidated handoff — latest completed work and next steps

Latest Claims workflow: [17 existing files](generated/CLAIMS_WORKFLOW_COPY_FILES.md), including developer Director testing and final rejection.

Latest sub-code follow-up: [Travel Allowance — five existing files](generated/TRAVEL_ALLOWANCE_SUBPROJECTS_COPY_FILES.md), already included in the full 25-file workflow package.

Latest manual copy packages (linked files always contain the newest generated replacements):

1. **Travel Allowance — 25 existing files:** [TRAVEL_ALLOWANCE_WORKFLOW_COPY_FILES.md](generated/TRAVEL_ALLOWANCE_WORKFLOW_COPY_FILES.md). Active Manager-only form/API, no Manager approval/toggle, assigned Director review, Finance processing, existing bank approval, proof-to-completed in one transaction. Final rejection preserves snapshot/reason/audit and closes the request; edit/resubmit and Manager action endpoints are disabled. Requester/beneficiary visibility is retained; Staff/Director menus hide Travel from non-Managers. Authenticated PDF access remains available across approved processing stages.
2. **Petty Cash — 40 existing files:** [PETTY_CASH_WORKFLOW_COPY_FILES.md](generated/PETTY_CASH_WORKFLOW_COPY_FILES.md). Includes all-Manager ON approval routing, OFF information-only mode, final initial rejection, original-requester reconciliation, per-line Prisma sub-codes and the latest CSS/form changes. Earlier 38/39-file counts are historical.
3. **Petty Cash latest form/CSS follow-ups:** [PETTY_CASH_FORM_REFRESH_COPY_FILES.md](generated/PETTY_CASH_FORM_REFRESH_COPY_FILES.md), [PETTY_CASH_DOCUMENT_LAYOUT_COPY_FILES.md](generated/PETTY_CASH_DOCUMENT_LAYOUT_COPY_FILES.md), [PETTY_CASH_AVAILABLE_BALANCE_COPY_FILES.md](generated/PETTY_CASH_AVAILABLE_BALANCE_COPY_FILES.md). Documents left/remarks right, mobile stacking; developer/alternate Manager selection full width; workflow help full width. Latest balance data is cached separately per office and stays visible during background refresh/failure instead of disappearing.
4. **Cash Advance — 41 existing files:** [CASH_ADVANCE_ALL_COPY_FILES.md](generated/CASH_ADVANCE_ALL_COPY_FILES.md). Includes saved Manager toggle, signatures/optional acknowledgement, final request rejection, Prisma sub-code integration and Invoice-consistent Manager action styling.
5. **Invoice:** [INVOICE_WORKFLOW_COPY_FILES.md](generated/INVOICE_WORKFLOW_COPY_FILES.md), [INVOICE_MANAGER_VIEW_COPY_FILES.md](generated/INVOICE_MANAGER_VIEW_COPY_FILES.md), [INVOICE_SUBPROJECTS_COPY_FILES.md](generated/INVOICE_SUBPROJECTS_COPY_FILES.md). Earlier combined Admin/Invoice guides remain available in `generated/`; latest linked source preserves the later Cash Advance/Petty Cash shared updates too.
6. **Finance action overlay:** [FINANCE_FAST_REVIEW_COPY_FILES.md](generated/FINANCE_FAST_REVIEW_COPY_FILES.md). Immediate existing loading shell, targeted record reads for all six payment types, no all-list barrier or unnecessary full refresh, with stale-result/close handling. Existing mixed-payment auto-next and bank preparation flow retained.
7. **Admin fixed policies:** [ADMIN_FIXED_MANAGER_POLICY_COPY_FILES.md](generated/ADMIN_FIXED_MANAGER_POLICY_COPY_FILES.md). Travel Allowance and Payment Voucher have static “Not required” text rather than switches. Travel submission enforcement is now included in item 1, superseding earlier notes that it awaited a workflow.

Petty Cash balance details:

- The form reads the selected office's active Finance-funded float balance and configured allocation, e.g. **RM230 / RM500**, and shows projected cash after the entered request. The denominator is the office allocation/ceiling, not the historical sum of all top-ups.
- New requests must be positive, **strictly below RM300**, and no more than current available cash; server submission checks and existing locked release checks remain. Example: RM230 cash allows RM230 but not RM230.01; RM500 cash allows RM299.99 but not RM300.
- Submissions **do not reserve or debit cash**. Finance release and verified balance returns update separate Penang/KL ledgers. Preserve existing accounting/idempotency behavior.
- Balance loads on office change, focus, retry and 30-second refresh; successful values remain visible in place. Never show another office's balance during loading. A fresh uncached office may show its initial placeholder. Existing single-file supporting-document limit remains 2.5 MB.

Verification completed:

- Travel Allowance: `travel-allowance-workflow.test.cjs`, `travel-allowance-workflow-browser.cjs`, existing `travel-allowance-completed-details.test.cjs`, and workflow TypeScript/lint overlays passed. Covers Manager-only creation, identity/org binding, no Manager stage, role/self-action/reservation guards, requester visibility, final rejection/no amendment, proof-to-completed and audit-failure rollback. Browser checks exercise actual form/Finance/rejected-detail controls with mocked APIs.
- Petty Cash: workflow/API/Admin/sub-code checks, actual Admin/Manager/form browser cases, reconciliation notice mocks, all **15 office-ledger regressions**, and focused type/lint overlays passed. Later browser additions cover desktop/mobile document placement, full-width workflow help, delayed balance refresh and cached office switching. Full-width Manager selector reuses the existing CSS class.
- Invoice/Cash Advance/Finance fast-review focused checks passed in their recorded sessions; do not present those prior results as a fresh full application test. Exact commands and dependency requirements are recorded in `AGENTS.md` and the copy guides.
- All of the above are mocked/read-only-overlay checks. Manual copying, live persistence/concurrency, actual upload storage, deployed behavior and Slack/bank callbacks still need environment verification.

Next assignee:

1. Read this baseline, then the relevant newest copy guide and actual generated/live sources. Do not restart from historical assumptions or overwrite newer shared generated files with older live copies.
2. If asked for copying, provide complete numbered clickable source lists; user copies them manually. Confirm whether copying happened before diagnosing live behavior as if generated changes were deployed.
3. Verify copied Travel Allowance and Petty Cash workflows with real roles, requester visibility and rejection/reconciliation behavior when the user is ready. The user has since completed an isolated development Slack test successfully; coordinate any shared/deployed-environment testing with Afiq.
4. Continue with the next workflow supplied by the user. Payment Voucher remains last and Managers stay notification-only. Do not add Travel/PV Manager approval toggles. Travel Prisma sub-code integration is now prepared; verify it against live Admin data after copying.

## Historical scaffold baseline — retained for reference

The following is the earlier baseline verbatim, preserved for continuity. Its branch/runtime/authentication/install instructions and old approval policies are historical, not current workspace instructions; use the current baseline above.

- Latest observed live source HEAD is acbd5efd581022e003923c007e7935798ed154a0 (PR #347, 21 December 2026); the live source now contains the user-copied Admin-toggle and Invoice sub-code files (observed 21 December). Earlier remote baseline was bc4577713257b1d549a4717d1fbe27174932ba1f (PR #342). The user reports Afiq integrated the Manager-settings Prisma migration and Slack changes. Schema/migration source presence was checked, but the live database and latest remote head were not queried in this follow-up. Existing generated copies are historical overlays, not a complete mirror of the newest Claims accounting changes. See generated/GITHUB_UPDATE_REVIEW.md. Slack is PAUSED by user instruction.

- Current workspace (17 December 2026): manual copy-ready scaffold at `C:\Users\hp\code\Estuary`; live Next.js project at `C:\Users\hp\OneDrive\Documents\Estuary-main` is read-only during this collaboration. Generated files mirror live destinations under `generated/src`. This scaffold has no independent runtime, dependency manifest or database. Historical baseline notes below describe earlier project stages; current inspected source uses Google authentication, developer personas and Prisma-backed dashboard summaries.

- Project: Estuary
- Summary: The copy-ready request flows use `PaymentRequestDraft` as the canonical store for unsubmitted manual drafts, including Claims and multiple-Payment-Voucher batch snapshots. Each requester may now keep multiple drafts of the same payment type. Fresh saves create separate rows, while Continue draft routes carry a `draftId` and update only the selected row. Saving a bulk PV draft does not allocate PV numbers or create Payment Voucher records; real records are created only when the selected batch is submitted. My Requests renders every shared draft and counts each row independently. Existing legacy DRAFT submission rows require a separate data cleanup/migration and are not silently deleted. Live-project copying and end-to-end verification remain external to this manual scaffold.
- Current Holder: GitHub issue/branch owner (non-exclusive project model)
- Actor Model: OpenAI Codex
- Assigned Agent:
- Skill Loadout:
- Governance Profile:
- Cast ID:
- Homunculus Memo Path:
- Current Branch: agent/add-payment-request-drafts
- Last Updated: 2026-12-17
- Session Status: ACTIVE
- Lock Status: RELEASED / non-blocking compatibility record
- Session Started: 2026-08-12T16:52:22+08:00
- Baseline: full verification chain re-run and passing on 2026-07-06 (see Verification)
- Next Assignee Start Point: run `corepack pnpm install`, then `corepack pnpm lint`, `corepack pnpm test`, and `$env:E2E_PORT='3131'; $env:CI='1'; corepack pnpm test:e2e` before new feature work.
- GitHub publishing setup: origin targets `arusacademy-git/Estuary`; GitHub CLI is installed and authenticated as `afiq-work`.
- Current approval policy (meeting decision, 8 December 2026): Managers are notified only for every payment. Invoice/CA request approval belongs to the assigned Director; Claims go directly to Finance, with Director approval only at payment through the existing Slack flow. Later bank/reconciliation stages remain. Earlier Manager-approval descriptions below are historical and superseded. Later new-submission workflows now support an Admin-controlled Manager approval snapshot for Invoice and Cash Advance (default OFF); Director approval/signature remains ON for both. Cash Advance reconciliation corrections remain available while initial request rejection is final.
- OQ-5: SQL Account CSV sample needed before Phase 6 export build. Blocks Phase 6 only.
- Real Google OAuth / AWS creds are still absent, so auth and integration work remains local or stubbed for now.
- OQ-LocalPostgres: Docker Desktop is not installed on this machine, so `compose.yaml` cannot supply the local Postgres. The initial migration is authored and verified (see changelog); applying it to a persistent local database needs Afiq's call on Docker Desktop vs a native/embedded dev Postgres.
- Port 3000 is often held by the Layar project's Next server on this machine; use `E2E_PORT` (e.g. 3131) for Playwright runs.
- Email delivery is still file-backed only; SMTP handoff is intentionally unwired for now.
- Receipt handling is link/reference-based only; actual upload storage is still future work.
- Real auth/session binding is still absent, so API endpoints trust caller-provided `actorId` in payloads (acceptable for local MVP, not acceptable for production).
- Local JSON repositories are still file-write based with no locking/transaction guarantees under concurrent writes.
- Next.js (TypeScript, App Router) + PostgreSQL (RDS target) + Prisma + NextAuth + AWS SES + S3 + Docker + Lightsail
- Multi-entity from day one: Organization is the top-level partition; SSO with org switcher.
- API-first: every action addressable as REST `/api/v1/`.

## Session update — Manager-only Travel Allowance workflow and final rejection — 22 December 2026

- User supplied flow: Manager request → Slack notice → Director approval → Finance verify/process → selected Director bank approval via existing Slack → Finance proof → completed; no Manager toggle and rejection final/no correction. Prepared generated/TRAVEL_ALLOWANCE_WORKFLOW_COPY_FILES.md with25 existing production destinations, no production file/schema/migration/env addition. Refreshed Travel-specific source from current read-only live files first to preserve newer profile/project-directory and authenticated record visibility changes. Shared existing generated dashboard/Admin/Slack overlays were preserved. No latest remote query/live write.
- Server creation verifies an active ProjectManagerAssignment (same-org active project/membership), canonicalizes requester role to Manager, validates active Director not self and active project codes, saves requester as Manager metadata and only a Director approval step. API binds user/org/name to authenticated session and rejects non-Managers. Removed cross-project single-Manager approval routing because there is no Manager approval stage. Existing meal/special allowance calculations and shared sub-code choices remain; no Travel Prisma subproject integration was introduced.
- Director/Finance action APIs bind authenticated actor, role and organization; repository checks active organization role and prevents own-request decisions/processing. Existing Finance reservation guard and bank retry are retained. Manager review/return functions refuse mutation and their endpoints return410. Original requester and employee beneficiaries retain organization-scoped visibility through approval (regression covers Afiq’s reported disappearance scenario).
- Initial Director/Finance rejection now REJECTED, assignee null, closed_at set, preserving reason/decision/transition/audit/snapshot. Record view displays rejection without correction link, edit form is blocked, PATCH410 and repository resubmission disabled. Director modal hides actions outside pending Director state and requires five-character rejection reason. Shared Slack dispatcher describes final Travel rejection; callback/member-override code unchanged/KIV.
- Finance proof upload goes directly APPROVED_IN_BANK→COMPLETED with proof metadata, audit and closure in one transaction; no extra completion click. Old TRANSACTION_PROOF_UPLOADED compatibility completion kept. PDF form route uses authenticated viewer and stays downloadable across approved Finance/bank/proof/completed states. Progress has no Manager approval stage. Admin row remains Not required, and Staff/Director request menus hide Travel from non-Managers. Manager-only form wrapper handles direct URLs as well.
- Passed travel-allowance-workflow.test.cjs (mocked active Manager restriction/canonical identity/no Manager step, Director ON/self guard, participant/requester visibility/cross-org protection, Finance role/reservation/bank/proof direct completion and audit rollback, final rejection and disabled resubmit, authenticated API binding and notices); travel-allowance-workflow-browser.cjs (actual form role gates, proof requirement/direct completion and rejected details); existing travel-allowance-completed-details.test.cjs (completed details, mixed employees/dates/meals/documents/timing/grouped totals); focused workflow TypeScript zero diagnostics and ESLint zero errors. No live migration/database/Slack/bank/end-to-end execution. Baseline remains first.


## Session update — No Manager toggles for Travel Allowance or Payment Voucher — 22 December 2026

- User clarified Travel Allowance is Manager-requested only and Payment Voucher Managers are notified only; neither should ever get the planned optional Manager approval toggle. User will supply the Travel Allowance workflow next.
- Updated one existing generated production file app/beta/administration/page.tsx: both rows now show static Not required instead of disabled Off switches, with Manager requests only / Managers notified only descriptions. Kept organization settings shape and server fixed-false policies intact; Invoice/CA/PC switches and Claims placeholder remain. No request authorization/routing was changed before the supplied workflow. In particular, Manager-only Travel submission enforcement is follow-on work, not claimed implemented in this UI change.
- Extended existing petty-cash-admin-browser.cjs to expect four switches (three enabled payment types, Claims disabled) and verify no Travel/PV switch, fixed-policy labels, and existing Admin/Invoice behavior. Manual copy: generated/ADMIN_FIXED_MANAGER_POLICY_COPY_FILES.md. No new production file or migration. Baseline remains first.


## Session update — Full-width Petty Cash Manager selection — 22 December 2026

- User requested full-row Manager selection. Updated one existing generated file petty-cash-form.tsx: developer/alternate Manager selector now combines existing reviewerField and reviewerFieldFull classes. Existing CSS already sets reviewerFieldFull to grid-column 1/-1, retaining mobile behavior. Other reviewer fields and workflow/balance behavior unchanged. Manual copy only, no new file/migration. Verified targeted replacement and existing CSS full-width rule; no new test added for this reversible layout-only change. Baseline remains first.


## Session update — Petty Cash workflow-note width and stable balance refresh — 22 December 2026

- User screenshot showed workflow explanation occupying one of six grid columns and balance details disappearing/reappearing on refresh. Updated two existing generated files: petty-cash-form.tsx and petty-cash.module.css. Workflow help now spans the full grid with consistent13px muted text; developer/alternate Manager select uses the existing half-width reviewer field; balance explanation uses compact12px muted text.
- Balance state is now cached per office and is never cleared for a background focus/30second refresh. Successful responses replace only that office's snapshot; failed refreshes keep the last successful balance and show retry. Cached offices display immediately on return; uncached offices retain first-load placeholder, never the other office's data. Abort guards/server submission and release checks remain. Projected-balance row always exists, preventing row collapse during initial loading.
- Extended actual-form Chrome regression: delayed background fetch leaves balance/projected amount visible; cached office switching; full-width workflow explanation using actual stylesheet; existing documents placement/mobile/balance retry/sub-code cases retained. Passed. No API/workflow/ledger changes, migration or new production file. Manual list: generated/PETTY_CASH_FORM_REFRESH_COPY_FILES.md. Baseline remains first.


## Session update — Petty Cash document-left / remarks-right form layout — 22 December 2026

- User requested Cash Advance placement for existing Petty Cash supporting document/purpose section. Updated two existing generated files (petty-cash-form.tsx and petty-cash.module.css): renamed section Documents and remarks; moved single-file upload left and Additional remarks right; aligned 140px upload/textarea areas, stacked below760px, preserved optional PDF/JPG/PNG 2.5MB, file reading/removal, notes/drafts and available-balance/workflow behavior. No drag/drop claim or new upload capability.
- Manual list: generated/PETTY_CASH_DOCUMENT_LAYOUT_COPY_FILES.md. Consolidated workflow guide/manifest now40 existing files including stylesheet; prior38/39 counts are historical. No new production file/migration/live source change. Extended existing actual-form Chrome check to use real Petty Cash CSS and verify desktop left/right alignment and mobile stacking, alongside existing balance/sub-code checks; passed. Baseline remains first.


## Session update — Petty Cash form shows actual Finance-funded office balance — 22 December 2026

- User asked whether form Remaining is linked to Finance top-ups; inspection confirmed it was only RM300 minus entered total. Updated FOUR existing files in generated/PETTY_CASH_AVAILABLE_BALANCE_COPY_FILES.md (types, repository, ledger route, form). Full workflow guide/manifest now contain 39 existing files; previous 38-file session is historical. No production file/migration/env addition; live source read-only.
- Added requester-safe existing-ledger GET `?view=availability&location=...`, authenticated organization from session plus active membership check, returning only selected-office location/balance/allocation. Reads actual active float.current_balance (Finance top-up/release/refund source), allocation from ceiling_amount with existing RM500 default; no fund is created or ledger mutated by GET. Denominator is configured office allocation, not historical sum of repeated top-ups. Existing full ledger/top-up paths retained.
- Form now shows e.g. Penang balance/allocation RM230/RM500 and projected after-request balance. Fetches on office change, focus, retry and every30seconds, aborts/ignores stale responses and does not invent balances on error. Client validation waits for a successful current-office result and rejects totals above available funds; repository rechecks at create, retaining positive/strictly-below-RM300 policy and existing locked release checks. Submission does not reserve/debit cash. Penang/KL stay separate.
- Extended mocked workflow tests for availability scope/minimal payload, active-member/auth checks, exact RM230/overbalance/RM299.99/RM300 boundaries and no reservation. Extended actual form Chrome test for separate offices, top-up refresh and failure/retry, preserving multi-project sub-code regressions. Ran workflow, form browser, all15 ledger regressions and focused type/lint overlays. No live DB, bank or Slack action. Baseline remains first.


## Session update — Petty Cash all-project-Manager workflow and Prisma sub-codes — 22 December 2026

- User confirmed **all assigned project Managers** must approve when the Petty Cash Admin setting is ON. Prepared `generated/PETTY_CASH_WORKFLOW_COPY_FILES.md`: 38 existing production replacements, no new production file/migration/env change. Updated generated overlays only; inspected live source remains read-only. Latest remote head/database were not queried this session.
- Extended existing Admin JSON setting/API/page to Petty Cash, default OFF/new submissions only, preserving Invoice/Cash Advance. New submissions save version-1 workflow including allManagersRequired. ON creates active Manager steps for each distinct project Manager and a pending Director step; per-submission row lock, decision guard and re-read serialize votes. All Managers approve before Director activates; completed voters see no further action, other Managers remain actionable in dashboard summaries/queues. OFF has Director approval and Manager informational notification. Initial Director review remains ON for every requester role.
- Server resolves every expense project through the existing Invoice subproject directory, using Admin rows first and shared A1–A6 only for genuinely empty projects. Requires active same-org projects, validates suffix on server, stores trusted per-line projectSubproject identity/name/code and existing SubmissionLine.project_id; no direct Subproject FK/new migration. Historical snapshots remain readable. Form supports independent multi-project lookups, draft restoration, project reset, focus refresh, abort guards and retry. Existing supporting-document upload/storage behavior retained.
- Requester acting as assigned Manager chooses another active project Manager; authenticated developer persona may choose Developer Test Manager. Director requester must choose another Director. Finance actions exclude requester identity, including Finance in Staff workspace, across verification/process/proof/release/reconciliation. Existing bank behavior/callback mapping is unchanged and remains KIV.
- Initial Manager/Director/Finance rejection is final, reason >=5, REJECTED/closed_at with transition/audit and requester notification. Submitted amendment form is blocked and resubmit endpoint returns 410. Reconciliation corrections remain PENDING_RECONCILIATION, original requester only, with original 24 elapsed hours after release. Shared progress/action panels updated; Manager right rail directly reuses existing review CSS. Manager detail includes action panel from overview MyRequestAction as well as standalone page.
- Preserved office-ledger calculations, locks/idempotency, Penang/KL separation, release debit and unused-balance credit. Reconciliation submission schedules existing Slack dispatcher; mocked notice check verifies Finance mentions excluding requester, existing/new thread, retry/dedup and correction resubmission. No Slack/bank call or live data write occurred.
- Passed petty-cash-workflow.test.cjs (mocked all roles, multiple Manager votes/order/duplicates/bypass/new-only snapshots, dashboard actionability, alternate/developer Managers, per-project Admin/shared validation, immutable snapshots, final rejection/audit, self-action protection and full bank/proof/release/reconciliation with 24h deadline and office balances; authenticated route binding); petty-cash-admin.test.cjs (Admin-only settings/stale-write/audit rollback plus existing Invoice/CA regressions); three actual Chrome browser checks (Admin, shared Manager panel/overlay and multi-project form); petty-cash-reconciliation-slack.test.cjs; all 15 petty-cash-ledger.test.cjs checks; focused type/lint overlays with zero errors. Not a full build or live end-to-end test. Baseline remains first.


## Session update — Finance overview action overlay opens without all-list barrier — 21 December 2026

- User reported action-click delay before Finance overview modal appears. Inspected FinanceDashboard event path and FinancePendingProcessing; current live/generated host was identical. Found action-only overlay gated on full per-type Promise.all + voucher load, and review event unnecessarily incremented full refreshVersion.
- Updated ONE existing source file finance-pending-processing.tsx; guide generated/FINANCE_FAST_REVIEW_COPY_FILES.md. Shows existing standard loading/error/retry overlay immediately for single/bulk review requests. Uses existing authenticated per-record APIs for all six payment types rather than waiting for unrelated lists; no open-triggered full refresh. Existing background list/group loading remains, normal table mode keeps prior initial-load behavior. Lifted existing list-to-row mapping into shared local functions to retain type eligibility; newest timestamp wins when merging targeted details with background list rows.
- Targeted responses must complete before action forms mount. Generation + cleanup guards ignore old results after close/unmount/new selection. Loading/error states share body-scroll/focus handling; background lists do not mark a ready action-only overlay busy. Existing mixed-type verification order, bank steps, reservations and financial mutation/server checks unchanged. No new API/CSS/production file/migration/env changes. View's existing generic record overlay is unchanged.
- Passed finance-fast-review-browser.cjs (actual host/Chrome with five stalled list APIs, timely loading shell, all six single-detail loaders, close/retry/stale-generation handling and mixed Invoice/CA auto-next) and existing finance-processing-overlay-host.cjs (bulk/single verify into exact bank-method/fixed Slack group). Focused finance-fast-review-typecheck.cjs and finance-fast-review-lint.cjs passed with zero errors. Mocks only; no live latency benchmark, deployment, DB mutation or bank/Slack action. Baseline remains first; bank callback issue remains KIV.

## Session update — Cash Advance Manager ON action panel matches Invoice — 21 December 2026

- User screenshot showed crowded Cash Advance Manager ON action panel with full-width Approve followed by small neutral Reject. Updated ONE existing file, cash-advance-manager-acknowledgement.tsx, to directly reuse Invoice's existing shared review-modal actionCard/buttons/rejectPanel/signatureBox styles. Guide: generated/CASH_ADVANCE_MANAGER_STYLE_COPY_FILES.md. No new production/CSS file, migration or workflow/API change. Existing full 41-file guide automatically points to newest source.
- ON now has Invoice kicker/title/body spacing, equal-width stacked primary/red rejection buttons, styled rejection textarea/confirmation/back controls, saved signature preview and Settings link with loading/missing states. Approval still requires active signature; rejection still requires five-character reason and is final. OFF optional signed acknowledgement preserved.
- Updated existing cash-advance-workflow-browser.cjs to load the real live shared stylesheet and verify widths/alignment/gap/font/color, textarea fit, 360px overflow, signature display, approve/reject behavior and saved ON/OFF controls with mocked APIs. Passed and visually inspected generated/tests/artifacts/cash-advance-manager-style.png. Final focused component TypeScript and ESLint checks both passed with zero errors. No live source/database/Slack operation. Baseline remains first.

## Session update — Consolidated Cash Advance copy list — 21 December 2026

- User requested the full Cash Advance file list again. Combined the workflow and Prisma sub-code manifests into generated/CASH_ADVANCE_ALL_COPY_FILES.md: 41 unique existing source destinations, current generated contents, no migration/new production file. Verified every linked source exists. No production changes, new tests, live copy/DB/Slack action. Baseline remains first.

## Session update — Cash Advance Prisma sub-project directory integration — 21 December 2026

- User requested Cash Advance project sub-code integration matching Invoice: selected-project Admin rows first, shared fallback if no data, server validation, existing files/manual copy. Prepared generated/CASH_ADVANCE_SUBPROJECTS_COPY_FILES.md with FIVE existing Cash Advance source replacements, retaining the earlier 40-file workflow package. No new production file/schema/migration. Inspected live Cash Advance still lacks prior generated workflow changes, so preserved generated workflow rather than overwriting with older live files.
- Compared existing shared Invoice subproject types/resolver/requester-safe route with live source: identical. Cash Advance reuses loadInvoiceSubprojects/validateInvoiceSubproject through local aliases, no duplicate resolver or new helper. Active same-org project is mandatory; any directory rows select Admin mode and expose active rows only; zero rows use shared A1–A6. All-inactive, foreign/inactive/missing project and lookup failure never fall back. New submissions require a suffix; API validation accepts normalized Admin alphanumeric suffixes up to 40 characters and reports resolver 400/404 appropriately.
- Form replaces fixed list with current-project lookup, focus refresh, abort/late-response isolation and retry. Valid draft suffixes restore; project change resets selection and stale codes cannot submit. Actual normalized server data determines snapshot; client ID/name/source cannot override. Existing line.project_id references validated parent, CREATE snapshot stores projectSubproject source/project ID/code/optional real Subproject ID/suffix/full code/name. No direct subproject FK added. Historical names/IDs stay immutable and old records remain readable; only new creation consults directory.
- Passed cash-advance-subprojects.test.cjs (actual repository/API mocked Prisma/auth/Slack, precedence/validation/scoping/immutable snapshot plus full existing Manager/signature/final rejection/bank/reconciliation regressions), cash-advance-subprojects-browser.cjs (actual form Chrome with mocked APIs, shared draft, Admin/custom suffix, project changes, stale/late responses, all-inactive, focus/errors/retry and submission), focused TypeScript and ESLint overlays with zero errors. No full build/live source copy, DB write/migration or real Slack call. Slack callback issue remains KIV. Baseline remains first.

## Session update — Cash Advance saved Manager toggle, final rejection and reconciliation notices — 21 December 2026

- User KIV'd the unresolved Slack bank-callback identity issue to meet deadline and explicitly moved to Cash Advance. Requested same per-type Admin Manager toggle as Invoice, Director approval/signature ON, final initial rejection, all requester roles with reconciliation and a Slack notice to Finance on reconciliation submission. Asked whether reconciliation should allow correction; recommended preserving correction because funds were released, and retained the existing correction flow/deadline.
- Refreshed affected source from read-only live app, then prepared generated/CASH_ADVANCE_WORKFLOW_COPY_FILES.md with FORTY existing source files, no new production file/migration. Existing organization JSON settings column already supports payment types. Admin setting schema/API/repository/page accept Cash Advance independently of Invoice, default OFF, share-lock/snapshot on create, existing requests never reread current setting.
- Added workflow helpers to existing Cash Advance policy/types; preserved Director/staff signatures, restored mandatory Manager signature/approval when saved ON, hid approval/rejection for saved OFF while retaining optional acknowledgement. Manager assignment uses active same-org project membership, not an org MANAGER role. Manager self-request selects alternate active Manager; Director cannot self-approve; developer Manager request-only override uses trusted session context. Dashboard/Manager queue retain saved ON Manager state and preview does not bypass required review. Existing Manager detail rail reused for actions, no new Manager component/file.
- Initial request rejection now REJECTED + reason/closed timestamp/audit, existing resubmit API returns 410 and correction form access removed. Historical request-stage RETURNED_TO_STAFF is presented as rejected without DB history rewriting. Reconciliation return remains distinct, IN_REVIEW, same original deadline, correctable on original record. Authenticated API identity/org scope added to affected operations; original requester stays requester across workspaces. Finance cannot process/reject/verify own request; Director/Manager cannot self-approve.
- Reconciliation submit commits before scheduling existing Slack dispatcher with a reconciliation notice. Active same-org linked Finance recipients exclude requester; transition-level delivery markers permit notification for subsequent corrected submissions. Existing no-thread requests can notify at reconciliation. Persistent Finance/approval notifications are transactional; no live Slack call/DB write was performed. finance-slack-batch.ts and bank callback identity configuration remain untouched/KIV.
- Verification: cash-advance-workflow.test.cjs, cash-advance-admin.test.cjs, cash-advance-admin-browser.cjs, cash-advance-workflow-browser.cjs and cash-advance-reconciliation-slack.test.cjs passed mocked lifecycle/Admin/actual Chrome action checks. Actual Cash Advance form browser check also passed (alternate/developer Manager selection, draft restore and project reset). Final focused TypeScript overlay passed with zero changed-file diagnostics and scoped ESLint passed with zero errors; see guide for all commands. Separate live dependencies only; not a full build/deployment/live integration test. Baseline remains first.

## Session update — Developer Slack bank Director override — 21 December 2026

- User explicitly authorized existing-file developer Slack override for ESTUARY_DEV_SLACK_USER_ID while preserving real employee link. Refreshed finance-slack-batch.ts from current live source and changed only directorForSlackUser. One existing copy file: generated/DEVELOPER_SLACK_OVERRIDE_COPY_FILES.md. No new source/migration or live writes.
- Before employee lookup, matching configured member resolves as estuary-developer-director only for a nonempty SLACK_PAYMENT_LIST with every item present, same-org and latest Director assignment matching test Director, plus active same-org Director membership. Normal employee/legacy fallback retained; existing decision handler still revalidates assignments/membership and persists through existing payment-specific functions. No signature/auth callback changes. Restart/redeploy callback server after copying; local changes alone do not affect a hosted callback URL.
- Mocked regression check generated/tests/developer-slack-override.cjs passed for precedence, missing/different env/member, inactive Director, mixed/missing/foreign assignments and empty/wrong/missing batches. No real DB query/update, Slack send/approval or live integration test. Broader Slack work remains deferred outside this authorized override.

## Session update — Slack developer identity mapping diagnosis — 21 December 2026

- User resumed a specific Slack approval diagnosis after receiving explicit unlinked-Director error. Read current live/copy-ready finance-slack-batch.ts and callback route without reading env values or making Slack/DB calls. Callback reaches app; directorForSlackUser reads same-org active Director membership slack_user_id, then SLACK_DIRECTOR_USER_MAP. It does NOT consume ESTUARY_DEV_SLACK_USER_ID (that setting is used in request-thread notifications). Role switching in the website does not identify a Slack callback.
- Guidance: map actual Slack MEMBER ID to estuary-developer-director with SLACK_DIRECTOR_USER_MAP on the server receiving Slack callbacks (or Admin employee membership link); keep assigned bank Director as Developer Test Director. Restart/redeploy that server after env changes. Channel ID is not member ID. No code changes, secrets read, live status change or real Slack test. General Slack work remains deferred beyond this diagnosis.

## Session update — Invoice Developer Test Manager selection — 21 December 2026

- Added requested Developer Test Manager option using THREE existing files: Invoice staff form, create API and Prisma repository. See generated/INVOICE_DEVELOPER_MANAGER_COPY_FILES.md for direct copy links. No migration or new production file, live copy, database/provisioning or Slack action.
- Developer test session form keeps project Manager as default, allows existing estuary-developer-manager for this request, restores existing alternateManagerId draft field and resets override on project change. Ordinary sessions retain existing assignment/alternate rules. API passes trusted session user to persistence; the testing override checks matching requester/org and existing active Manager assignment, rejects self-selection and records routing source/original signed-in developer identity in submission audit. Project assignments are not changed.
- New-submissions-only Manager setting retained: ON sends fresh selected request to test Manager then Director; OFF starts Director and selected test Manager is notified afterward. Existing requests remain unchanged.
- Passed mocked persistence/API tests including forged client flag, wrong actor/org, missing Manager assignment, self-action, saved ON/OFF routing; actual form Chrome selection/reset/submission checks; read-only focused TypeScript and ESLint overlays. Separate live dependencies used; no full build/live DB/Slack verification. Baseline remains first.

## Session update — Manager Invoice View shares Director details; retain new-submissions-only approvals — 21 December 2026

- User showed Admin Invoice toggle ON and old IV26-12-02 (18 December, Pending Director) without Manager actions; asked for dynamic buttons and Director-style left details. Explained saved new-only behavior: switching Admin ON does not add approval to an existing Director-stage record. Asked whether to change existing pending requests too; user instead asked which policy is better. Recommended default OFF + new submissions only and retained their earlier explicit new-only instruction. Do not treat this as authorization for retroactive DB/routing changes.
- Read latest live files and refreshed only three affected generated files from them. HEAD remains acbd5ef; user has now copied Admin and sub-code source. Existing Invoice creation already reads settings and saves the workflow; no backend defect was identified for new requests. The screenshot's legacy Director-stage record is expected to remain information-only.
- Found separate View layout problem: Manager Team rows used shared review only when currently actionable; other Invoice rows opened the older MyRequestAction generic details. Updated manager-notification-overview.tsx to use shared Invoice View/Review for active Invoice rows and preserve local seen behavior; completed rows keep the existing completed receipt/details route. Shared review modal now has explicit saved-OFF information card or already-reviewed status, with right-side Approve/Reject only for assigned pending saved-ON workflow. Regular active invoice-payment-record-detail.tsx also reuses Director InvoicePaymentReviewDetails on the left; completed record template remains intact.
- Manual guide generated/INVOICE_MANAGER_VIEW_COPY_FILES.md has THREE existing source links/destinations. No new source, schema, migration, API, workflow transition, DB update or Slack change. New-only behavior unchanged. To test ON, create a fresh Invoice after enabling and confirm Pending Manager Review for the assigned Manager. Turning OFF later still preserves existing ON request approval.
- Passed invoice-manager-view-browser.cjs (actual Manager overview/shared review/Director detail component and direct record view in headless Chrome, mocked APIs; old/OFF with current Admin ON, new/ON right-side buttons, left detail structure/preview, geometry, actions after Admin OFF, approval completion button removal, reject and role controls), focused type/lint overlays, existing admin-manager-approval.test.cjs and invoice-workflow-view.test.cjs. No real DB writes/approvals/Slack calls or live copying. Baseline stays first.

## Session update — Admin toggle missing: feature source not installed — 21 December 2026

- User reports Afiq integrated the Manager Prisma migration and Slack updates, but cannot find the toggle. Read current live source only. HEAD is acbd5efd581022e003923c007e7935798ed154a0 (PR #347); schema contains payment_workflow_settings and the matching 20261221150000 migration file exists. No DB query/application was performed; rely on user's report for migration execution.
- Actual cause: live Administration page has no workflows/Payment approvals tab, live admin-settings has no workflow settings functions, and settings API route is absent. Therefore database integration alone has not installed the Admin interface or per-request toggle routing. Explain Admin → `/beta/administration` → Payment approvals after source copying; `/beta/administration/overview` is the separate summary page.
- Prepared source-only unified copy guide `generated/ADMIN_TOGGLE_INTERFACE_COPY_FILES.md` with 27 unique source paths combining Admin approval and current Invoice subproject dependencies. It omits Prisma/schema/migration files already integrated by Afiq. The visible feature needs five Admin/settings files plus request-specific workflow/Manager action files for actual behavior. Do not present copying page markup alone as enabling end-to-end approval.
- Read-only compared prepared and current live decideInvoicePaymentInBankInDatabase implementation: same apart from whitespace. No rewrite of Afiq's Slack callback/configuration or bank logic. No production code edits, live copies, new migrations, DB/Slack operations, tests/build or deployment in this diagnosis session; only source inspection and documentation/copy-list delivery. Keep baseline first. User still performs manual copying; do not apply changes to live automatically.

## Session update — Invoice connected to Admin Subproject directory with shared fallback — 21 December 2026

- User authorized Invoice integration with existing Prisma Subproject records, using project-specific Admin codes when present and shared code choices until real data exists. Prepared eight EXISTING source files only; copy guide `generated/INVOICE_SUBPROJECTS_COPY_FILES.md`. No new production file, schema or migration for sub-codes. Pending generated Admin-toggle changes were retained rather than overwritten with the older live Invoice copies; the earlier Admin-toggle column migration still requires Afiq.
- Reused features/administration/subprojects.ts and lib/administration/subproject-directory.ts for pure choices/validation and scoped Prisma lookup. Active project/organization required. Count ALL directory rows before filtering: any rows mean Admin mode with only active choices; zero rows use shared PROJECT_SUB_CODE_OPTIONS A1–A6. Inactive-only data blocks rather than reviving shared codes. DB/network failures never mean fallback.
- Existing /api/v1/administration/subprojects GET adds an explicit routing=1&projectCode=... view for authenticated active members, scoped to session organization and one active project. The full Admin directory and CRUD permissions remain unchanged. Invoice POST accepts custom Admin suffixes using Admin format constraints, requires a sub-code on new submissions, and repository validates current choices server-side inside its existing transaction. Validation failures return 400; unknown/foreign/inactive project returns 404.
- Saved CREATE snapshot gains projectSubproject {source, projectId, projectCode, id? for real Admin record, suffix, code, name}; projectSubCode remains suffix and line.project_id is the validated existing project. This is an immutable audit snapshot of a resolved Subproject, not a new FK relationship. No fake placeholder IDs/rows and no existing Invoice/history rewrite. Later directory changes do not replace saved identity/name. Form refreshes by project/focus, restores and checks draft selections, ignores late responses, blocks unavailable codes, and provides retry on lookup failure.
- Verification: invoice-subprojects.test.cjs exercises actual repository and Invoice/routing API with mocked Prisma/auth/Slack, including Admin precedence, fallback, inactive/foreign/invalid inputs, forged metadata, immutable name/ID and no early writes; invoice-subprojects-browser.cjs passes actual form interactions in headless Chrome with mocked APIs (draft, project changes, delayed response, shared→Admin switch, stale code, load failure/retry, custom suffix submission). Focused type/lint overlays and prior Invoice/Admin/bank-group checks are recorded in the guide. No full runtime build/live DB/end-to-end Slack verification or mutation. Legacy check fixtures/overlays were updated for the required sub-code and shared directory dependencies.
- Handoff baseline remains first. Next: user manually copies base/Admin packages and these eight files, Afiq applies the earlier Admin setting migration, then verify real directory/persistence. Follow following payment workflows only when supplied; do not mistake JSON identity snapshot for a direct SubmissionLine Subproject relation.

## Session update — Invoice sub-project persistence inspection — 21 December 2026

- User asked whether the Invoice workflow work connected project sub-codes to Prisma's existing directory. Inspected generated Invoice repository/types and current live Prisma schema/repository. Invoice projectSubCode is retained inside the CREATE snapshot in SubmissionTransition.metadata_json, but line persistence only sets project_id; it does not resolve/validate against Subproject. The live Subproject model has project_id/suffix/name/is_active; SubmissionLine has project_id and no subproject_id relation.
- Answer: not fully integrated with the existing sub-project directory yet. The workflow/Admin setting packages did not add that integration. Follow-up should use active project-specific Admin subprojects and server validation, preserve an audit snapshot, and explicitly decide whether a new line relation is needed rather than inventing an existing column. Do not recreate the existing Subproject table or claim a direct relationship already exists. Read-only inspection; no production code, DB, migration or live files changed.

## Session update — Admin Manager approval setting; Invoice first; new requests only — 21 December 2026

- User requested Admin-only per-payment-type Manager approval settings, all OFF by default, applying only to newly submitted requests. Clarified scope: Invoice first; add other payment types as their workflows are updated. Only administrators can change the toggle. For an ON Invoice, the assigned Manager has Review → Approve / Reject before initial Director approval.
- Read handoff first, then current live source. Live HEAD remains bc45777 but user has copied the prior Invoice package into the live worktree; new domain/workflow.ts is untracked there and the previous 27 source edits are user-owned. No agent edits to live source, Git state, DB or env. Refreshed affected generated files from that live baseline, including latest Admin UI and settings dependencies; no older Claims accounting overlay copied.
- Delivery: `generated/ADMIN_MANAGER_APPROVAL_COPY_FILES.md` lists all 24 files: 22 source files, existing schema and one additive migration. Existing UI components reused. `data/administration/prisma-admin-repository.ts` and `app/api/v1/administration/settings/route.ts` existed in generated copies but are absent live and must be added there. Their obsolete unbound broad-admin versions were replaced with the authenticated workflow-settings implementation. New SQL `prisma/migrations/20261221150000_add_payment_workflow_settings/migration.sql` adds nullable organizations.payment_workflow_settings JSONB. No new component file.
- Admin Payment approvals tab has six rows; only Invoice switch is available, others remain disabled/OFF. Authenticated isAdministrator plus active organization membership guards reads/writes; no caller org/actor accepted. Settings changes use organization row locking, optimistic expected-flag checks and atomic existing audit events. Invoice submission reads organization settings under FOR SHARE and stores versioned workflow in CREATE snapshot; later transitions, summary normalization, modal buttons, tracker and confirmations use saved workflow. Missing legacy snapshots explicitly keep previous Manager-OFF behavior. Current settings are never read to decide an existing Invoice's approval stage.
- Manager Team requests now opens the existing shared Invoice overlay for assigned approval records; loading uses the existing centered spinner styles. It shows Approve/Reject and immediately refreshes after action. Retained Manager queue and shared record action link support saved ON Invoices. Turning Admin OFF does not remove pending Manager authority; turning ON does not insert it into existing OFF requests. Drafts take settings at submission. Manager rejection is terminal and audit-preserving, as Director/Finance request rejection already are. Initial Director and bank/proof flows remain unchanged. Slack stays paused for Afiq.
- Verification passed: admin-manager-approval.test.cjs (actual settings API/repository mocked SQL/auth/audit, role denials, stale writes/audit rollback, real Invoice snapshot routing/approval/rejection and actual dashboard normalization); admin-manager-approval-browser.cjs (headless Chrome actual Admin page/Manager overview/shared modal with mocked APIs); read-only focused TypeScript and ESLint; prior Invoice workflow/view and finance-bank-groups regressions. Prisma schema validation passed using dummy DATABASE_URL with no database connection. Prisma migrate deploy/generate CLI help verified, but migration/client generation were NOT run against live.
- User must copy package, apply additive migration with the normal live project process, generate client and restart, then verify real persistence/access/notifications/concurrency. Old base Invoice guide now links to this required follow-up because shared workflow/repository source links changed. No additional deletions beyond prior two amendment files. Baseline remains first. Next: live verification, obtain the next payment flow, enable each later setting only after its routing/UI supports request snapshots; PV last.

## Session update — Shared Invoice workflow prepared; initial Director ON, Manager notified only — 21 December 2026

- User supplied the Invoice flow and confirmed initial Director approval ON, Manager approval OFF/notified only. Manager requesters whose project is assigned to themselves must select another active organization project Manager. Finance submitting in Staff workspace follows Staff routing but the stored requester ID still prevents self-processing; Director requester needs another Director.
- Latest answer about later bank Return-to-Finance was interpreted and communicated as leaving existing bank-stage behavior unchanged while Slack is paused. Do not remove/change the bank callback/retry based on this task. Initial Director/Finance request rejection is final and requires a new form.
- Prepared 28 production copy files: one NEW `src/domain/payment-requests/invoice-payment/workflow.ts` plus 27 existing files, freshly based on the pinned live/main bc45777 source. Shared role/stage/status rules, server role/self-action guards, canonical authenticated request/actor IDs, alternate Manager selector and draft persistence, transactional actual-member in-app notifications, rejection audit/closure, blocked resubmit, shared closed/read-only tracker, Finance own-row view-only and requester action-count corrections. Initial Manager functions/endpoints/controls retained behind OFF flag; initial Director remains ON. Proof upload after bank approval now completes atomically; legacy Complete stays compatible/idempotent.
- Manual delivery list: `generated/INVOICE_WORKFLOW_COPY_FILES.md` contains all 28 direct source links and destinations. User must delete exactly two live files after copying: `src/app/beta/payment-requests/invoice-payment/[requestId]/edit/page.tsx` and `src/features/payment-request/components/invoice-payment/staff/invoice-payment-edit.tsx`. Their generated copies were removed. No submitted records/decisions/transitions are deleted; compatibility resubmit APIs reject. Request again opens a new blank form, not prefill.
- Legacy returned Invoice records are mapped read-only to REJECTED without rewriting history. Legacy Manager-held approval routing requires the historical assigned Director step to exist; no silent data repair or migration. Existing manual drafts remain available. No schema change required.
- Verification passed: `invoice-workflow.test.cjs` actual repository mocked persistence plus authenticated route tests; `invoice-workflow-view.test.cjs` actual modal/tracker render checks; `invoice-workflow-typecheck.cjs` read-only focused TypeScript overlay; `invoice-workflow-lint.cjs` scoped ESLint; existing `finance-bank-groups.cjs` regression. No full build/live DB/browser end-to-end or real Slack callback verification. Test manifest `generated/tests/invoice-workflow-files.json` pins only this copy set so old generated Claims accounting files are not overlaid.
- Slack remains PAUSED pending Afiq. Existing Slack hooks and later bank behavior retained; no app configuration, token/env, real Slack send, live source, DB, Git checkout/pull/publish or deployment changed. Handoff baseline stays first. Next: manually copy/verify Invoice, then obtain the next payment-type flow; PV last. Current package supersedes the earlier pending Invoice decision note below.

## Session update — Invoice workflow next; approval functions retained but disabled

- User paused Slack while waiting for Afiq and chose workflow consolidation next, starting with Invoice and leaving PV until last. User will supply Invoice flow; do not implement an assumed new sequence before receiving it.
- Explicit requirement: preserve existing Manager and Director request-approval functions for future reactivation; switch the relevant stages off rather than deleting their implementation. Planned disabled-stage behavior must hide approval actions and route new requests past disabled stages on the server, so they do not remain waiting for a hidden approval. Configuration mechanism and exact routing will be determined from existing files and the supplied Invoice flow, not invented here.
- Do not conflate initial request approval with later Director bank approval, PV signatures or reconciliation. Their changes require the specified flow. Preserve historical approvals/in-flight handling while planning the new workflow. Reuse latest existing GitHub files and provide direct numbered copy links; no production changes in this decision-recording turn.
- Baseline first; Slack remains paused.

## Session update — Read handoff and inspect latest GitHub; Slack paused

- User requested AI_HANDOFF first, then latest GitHub inspection before continuing; existing files and direct numbered manual copy links remain required. Read current handoff/AGENTS, recent source/commit history and verified fresh GitHub heads using git ls-remote. Review timestamp2026-12-21T13:26:35+00:00. No Slack work or sends.
- Current main bc45777 (merge#342), feature8d1c451. Live C:/Users/hp/OneDrive/Documents/Estuary-main HEAD equals GitHub main, branch update/features-payments, clean worktree. Ahead6 is relative to feature branch and consists of commits already on main, not unpublished local changes. No pull/fetch/merge/checkout/source modification needed.
- Inspected #338 staff-welfare Claim account-code change and subsequent #339–342 Finance/data/app/public merges. Current Claims policy exports normalizeClaimInput and current repository/form use it; helper assigns Internet907-001,Commute907-006,Tech907-002,Medical907-003,PD907-004. Expense/Mileage unchanged. Latest public template/icon exist in live/GitHub.
- Generated old Claim form/policy/validation/API/repository and some CSS differ from latest source; do not blindly recopy older packages. No generated production files automatically refreshed in this inspection. Future changes should rebase only affected existing copy files against this pinned source before manual delivery. Full inventory/review generated/GITHUB_UPDATE_REVIEW.md.
- Workspace repository/ is an old d12a2ac reference with pre-existing lint-config edits; left untouched. gh is unavailable on PATH/checked installation paths despite older handoff claim; direct Git remote read worked. No application tests/build run for read-only review; no runtime/DB/live env/source/Git metadata changes. Baseline first.

## Session update — Persistent Slack approval triangle: runtime/config diagnosis

- User asked why Approve still shows warning and whether restart is needed; replied they cannot find tooltip error and channel belongs to Afiq. Clarified Slack app Interactivity Request URL is distinct from channel ownership; user has not supplied URL, Afiq may manage app. No real approval attempted by agent.
- Confirmed current live actions/route.ts contains the prepared immediate-ack/after code. Existing decideFinanceSlackBatch path calls all six per-type bank decisions and records status/audit/checkpoints; no new code replacement justified by current evidence.
- Actual Next env loader boolean checks: configured member map now VALID, contains configured developer Slack member and maps it to estuary-developer-director. Token/channel/signing config present. ESTUARY_SLACK_BASE_URL absent (does not establish actual Slack Request URL). No private values printed.
- Port3000 Node listener found. Live .env modification postdates this process start, so user should restart their running app after env update. Safe GET to local actions route returned405 (expected POST-only), first load8274ms, warm repeat191ms. Could be cold dev compilation; cannot claim it caused external Slack failure because target URL unknown. Read sanitized .estuary-next/dev/logs/next-development.log: no callback POST entries found in available tail, zero decision-reply-error markers. Absence is limited evidence, not proof no callback ever reached any environment.
- Browser/native inspection unavailable: read computer-use skill/guidance/API/confirmations, attempted @oai/sky initialize and CUA browser inventory; both kernels failed sandbox CreateProcessWithLogonW failed:3. No Windows inputs, clicks, auth, settings changes or approvals performed. Asked user for Slack app Interactivity Request URL; user says Afiq owns channel. Next requirement is correct public app/tunnel callback URL from app administrator, same DB/config, keep server running; restarting localhost alone cannot repair another deployment's callback URL.
- No code, live env/source, DB, payment or Slack message mutation. Handoff baseline remains first. Do not claim successful live status synchronization until actual signed callback arrives and authorized test Director approval is observed.

## Session update — Slack grouped bullet lines

- User reported the actual payment list rendered as one continuous line and requested bullets like the type-grouped prototype. Updated TWO existing files only: finance-payment-list.ts now emits type-heading mrkdwn sections with real newline-separated bullet reference/amount lines, and finance-slack-send-dialog.tsx mirrors grouping in the preview. No PDF or requester-name expansion; buttons remain last. Existing callback/auth/mapping unchanged.
- Keeps cent-based totals,500-row/message/section limits, repeated heading after long-group chunk split, and escapes Slack link/mention delimiter characters in references. New messages only; no modification of historical Slack posts. Guide generated/FINANCE_SLACK_BULLETS_COPY_FILES.md with direct links.
- Actual sender with mocked network regression passed for mixed/same-type bullets/newlines and500 rows; preview browser regression passed. Focused changed-file TypeScript and scoped ESLint passed. No real Slack/DB/bank/live-source operation. Baseline first.

## Session update — Existing Slack environment mapping diagnosis (read-only)

- User confirmed Slack channel/member IDs already configured. Inspected environment variable names and boolean validation results only; no token, signing secret, channel/member ID or mapping values printed. Live source/env not edited; no Slack/DB call.
- Found SLACK_FINANCE_APPROVAL_CHANNEL_ID and ESTUARY_DEV_SLACK_USER_ID present. Confirmed actual Next.js loadEnvConfig result: SLACK_DIRECTOR_USER_MAP is configured and VALID JSON, but has no entry keyed by the configured ESTUARY_DEV_SLACK_USER_ID, so that member is not mapped to canonical estuary-developer-director through this env fallback. A preliminary Node util.parseEnv read incorrectly suggested invalid JSON; actual Next loader supersedes it and user was explicitly corrected.
- Callback uses same-org membership slack_user_id first, then SLACK_DIRECTOR_USER_MAP; ESTUARY_DEV_SLACK_USER_ID is only used for notification/mention overrides, not approval authorization. Next user action: add their existing member-ID→estuary-developer-director entry to the existing JSON map without dropping other mappings, restart the app/callback environment and retry with an assigned test Director batch. Did not inspect whether a matching DB membership link exists. Public callback reachability/signing/deployment still independently required; no claim of a proven live callback cause or successful approval.
- Baseline remains first. No production copy changes in this diagnostic turn.

## Session update — Text-only Slack list, buttons last and faster callback acknowledgement

- User requested no PDF, only payment references/amounts with action buttons below, and reported Slack warning triangle on Approve before further work. Updated THREE existing production files: finance-payment-list.ts sender now one chat.postMessage per partition with list sections then action block; finance-slack-send-dialog.tsx preview removes PDF/names/type grouping; actions/route.ts acknowledges valid approval before Director DB lookup/decision and catches lookup failures in existing after job. Existing PDF builder stays exported for compatibility but is no longer invoked by sending. Updated existing finance-payment-list.test.ts sender assertion (optional fourth test copy).
- Found actual old callback awaited directorForSlackUser before ack and outside try; moved into scheduled decision. Missing mapping remains unauthorized, now readable async failure rather than early 403/unhandled lookup failure. Signature verification unchanged. Return modal network call bounded to1.8s; decision auth still enforced. No automatic success or bypass. Existing bank-group send guards/Director partition/idempotence retained.
- Official Slack docs require acknowledgement within3s. Screenshot does not prove actual cause; unreachable Request URL/signing secret/missing Slack→assigned Director mapping can still fail. Developer test form choice does not link a Slack ID. User must test fresh message and verify callback deployment/public URL/same DB and active same-org estuary-developer-director membership slack_user_id (or existing legacy map). No secrets inspected, no real message/approval/DB mutation/live source change. No claim real integration passed.
- Guide generated/FINANCE_SLACK_TEXT_COPY_FILES.md includes direct source links and focused live-test diagnostics. Mocked sender and callback regression passing; actual preview browser regression and scoped type/lint checks listed. No new production file/migration. Baseline first.

## Session update — All Finance types and mixed auto-next copy set

- User clarified auto-next must apply to every payment type and mixed selections, not only Claims. Inspected all six existing forms: preparation callbacks are connected through the shared type-independent host; supplied the complete seven-file host/forms copy set so older live forms are not omitted. Updated all per-type initial verification guidance consistently, removed redundant onPreparePayment && true checks in Claim/Invoice. No server/workflow transition change or new production file.
- Added finance-mixed-auto-review.cjs: actual host plus mocked Finance forms/data runs Claim→PC→INV→PV→TA→CA in deliberately mixed selection order, proving auto-next, only-final method modal, no early processing and exact six-row fixed bulk handoff. Existing per-request form keys/reset and initial-payment-only callbacks remain. Later proof/signature/reconciliation actions unchanged.
- Guide generated/FINANCE_MIXED_AUTO_REVIEW_COPY_FILES.md links all SEVEN existing replacements. Focused type/lint for all seven via finance-mixed-auto-review-checks.cjs; host regression uses mocks, not a full live six-form E2E. No live/DB/bank/Slack operation. Baseline remains first.

## Session update — Developer Test Director option in Slack assignment repair

- User requested Developer Director for testing in the Slack preparation Director dropdown. Existing UI filters by partial stored lockedDirectorId, hiding test Director. Added server-authorized per-row testDirectorId only for developer identity, incomplete assignment, undecided/latest pending step and active canonical estuary-developer-director in the same org; UI includes that additional approved option alongside the stored Director.
- Explicit Save Director can repair an incomplete step/snapshot pair to canonical test Director in developer mode, updating both and auditing previous IDs. Ordinary users, wrong/inactive org roles, completed/decided approvals and already-consistent assignments keep existing protections. Does not create/provision a missing test account or automatically assign/send. Only TWO existing production replacements: finance-slack-send-dialog.tsx and finance-payment-list-preparation.ts. Guide generated/FINANCE_TEST_DIRECTOR_COPY_FILES.md.
- Mocked preparation authorization/repair and actual dropdown/save browser regressions passed. Focused TypeScript/lint check listed in guide. No live/DB/Slack mutation. Baseline first.

## Session update — Automatically advance Finance verification

- User clarified bulk review UX: Verify details should open the next selected request automatically, and the final verification should open the one-by-one/bulk method modal without another Continue click. Updated existing host preparePayment using its immediately computed next verification map, navigation to the next unverified row, automatic final method handoff and missing-row guard. Removed redundant Continue button; Previous/Next remain optional navigation.
- Existing per-type review children now keyed by request to avoid reused checkbox/form state; automatic navigation resets vertical scroll. Fresh review events clear local preparation so cancelled/reopened selections do not inherit prior verification. Claim instructions explain automatic flow rather than prematurely marking processed. Only TWO production replacements: finance-pending-processing.tsx and claim-finance-review.tsx; no new production file/server/schema change. Guide generated/FINANCE_AUTO_REVIEW_COPY_FILES.md, clickable links also provided directly.
- Actual-host mocked regression covers two-item auto-next/auto-method, exact bulk handoff, pending states during verification and fresh single-item selection. Focused read-only TypeScript/ESLint checks recorded in guide. No live/DB/bank/Slack mutation. Baseline first.

## Session update — Verify before bank processing; persisted groups and By payment / By batch

- User authorized corrected Finance flow and two record tabs, existing files/manual copies with any new file identified. Prepared generated/FINANCE_BANK_FLOW_COPY_FILES.md:3 NEW server files (finance-bank-batch.ts, finance-bank-reservation.ts, authenticated payment-batches/route.ts) plus19 existing destinations. No new schema/dependency/env. Uses existing ExportBatch/Item with BANK_PAYMENT_GROUP; no live source/DB/bank/Slack mutation. This supersedes the preceding UI-first all-PAYMENT_PROCESSED gate.
- Existing six Finance forms accept optional preparation callbacks only for embedded initial payment work. Host stages verified date/reference/notes and updated version, does not process yet. Per-type proof, signature and reconciliation paths retain existing actions. New service authorizes actual session Finance/org and validates canonical rows, type/state/version/date/amount. Preparation saves a RESERVED group before individual bank instructions or bulk blank-template download. Bulk membership persists; rejected bank rows are recorded/released without deleting export history. Confirmation reuses the existing six repositories under one transaction; all accepted transitions + outcomes commit/rollback together. Confirm/reserve retries are idempotent.
- Processing repositories share actual submission row locks and a server AsyncLocalStorage transaction/reservation context, blocking other direct processing of RESERVED rows. This is scoped application enforcement, not a claim every workflow edit/raw DB writer is locked. Refreshed the six generated repository baselines from read-only current live versions before applying guards, preserving newer supporting-document and programme-manager routing behavior; initial Director approval/signature functions unchanged.
- Existing sender claims persisted groups, enforces full accepted bulk membership on server, checkpoints live partition deliveries and blocks uncertain retries. Mock is not delivery. No new uncertainty-recovery UI; inspect Slack with maintainer. Existing Slack callback still handles bank decisions; bank approval does not skip later finalization. Old processed ungrouped records remain individually selectable; no fabricated historical group.
- Overview now By payment / By batch, saved group IDs/outcomes/current request states and search/pagination, Resume for reserved groups, fixed Slack review for processed bulk. Generic editable chooser excludes fixed bulk/sent/uncertain entries. Counts remain request-status-based; none selected shows all loaded. Workbook download is still BLANK; prefilled XLSX is next, IDs manual.
- Focused mocked server, actual host, actual method/Slack dialogs and overview-tab browser regressions passing during preparation. Changed-file TypeScript and scoped ESLint passed after fixing resume-listener declaration order. Batch filters share the same request-status classifier, including RECONCILED/PAID closure states; final verification rerun covers this last alignment. No PostgreSQL concurrency or real delivery/bank/XLSX-export end-to-end verification. See copy guide for limits and commands. Baseline remains first.

## Session update — Finance payment-method and Slack review overlays (existing files)

- User explicitly requested UI overlays based on prototypes first, consistent typography/buttons and manual copy; identify new vs existing files. Used THREE existing production files (FinancePendingProcessing TSX, finance-slack-send-dialog.tsx, module CSS), no new production file. Guide generated/FINANCE_PROCESSING_OVERLAYS_COPY_FILES.md.
- Host captures selected request keys. Existing per-type forms/transitions remain; new Continue to bank payment steps is gated by ALL raw PAYMENT_PROCESSED states. Native method dialog shows verified/missing bank details and one-by-one or bulk-workbook modes. One-by-one confirmation leads to editable waiting-payment chooser; bulk manual blank-template link (public path confirmed exists) then exact accepted count/cent total + beneficiary check leads to fixed-group Slack review. No automatic XLSX export or inferred IDs. Supplied-template row/amount bounds enforced.
- Existing Slack dialog now two steps (Choose payments; Review before sending), type tabs/table/include-visible, original explicit missing-Director repair and server send validation retained. Fixed bulk group inclusion cannot change; Director repair allowed. Existing sender/PDF/callback unchanged. Preview groups payment content; does not claim exact Slack render or final filename. Sends only on final button; missing/stale prep blocks. No fake persisted batch IDs/locks.
- Important UI-first limit: records were already processed by prior forms; Cancel does not undo saves, confirmations/method are not persisted and no new bank reservation/duplicate-prevention lock exists. Later workflow/export/batch model must implement prototype locking/cancel transition before promising it. ID Type/Number manual in workbook; auto-fill remains next. Original hidden-formula issue retained, workbook untouched.
- Mocked actual-dialog regression and method/confirmation/fixed-group tests passed; real host fixture proves all-processed gate/exact handoff; read-only TypeScript and scoped lint passed after fixing helper scope. Screenshots inspected. No real Slack/bank/DB operations/live edits. Baseline first.

## Session update — Maybank export scope changed to prefilled XLSX

- User clarified supplied master is XLSX; Finance will manually convert later. Preserve bank and ID Type dropdowns; auto-fill recognised Beneficiary Bank from exact template list, leave ID Type manual. No inferred IDs. Verified other payment fields can still populate; missing bank/ID details need Finance input.
- Updated generated/MAYBANK_TEMPLATE_INSPECTION.md. Automated CSV serialization/known-accepted CSV is no longer a blocker for preparing XLSX; do not claim XLSX itself is bank-upload accepted (template D3 still says CSV). Native dropdown/hidden-sheet preservation must be verified in generated output. Original broken helper formulas noted, no repair/export in this session. No production code/workbook/live/DB changes. Next authorized direction: XLSX preparation workflow, then processing/Slack modals with existing files/manual copy.

## Session update — Supplied Maybank XLSX template inspected (no exporter yet)

- User supplied Downloads/Payment_Template (1).xlsx after proposed Finance processing/bulk CSV/Slack modal design. Applied spreadsheet read-only audit skill; original unchanged. Bundled Artifact Tool import and native XLSX validation extraction agree: batch inputs B3:B6, beneficiary headings A8:H8,100 prepared rows9:108,8 columns including ID Type/Number (no email), hidden bank reference sheets.
- Report generated/MAYBANK_TEMPLATE_INSPECTION.md and exact native-rule JSON generated/template-inspection/maybank-template-inspection.json. Master has hidden I9:I108 with100 broken #REF! formulas, inconsistent C9 vsC10+ numeric validations, max20/message-less-than20 mismatch and leading-space NRIC token/old ID prompt. No blind used-range CSV export or unverified bank-compatible claim. Needs clean current bank template or anonymised known-accepted CSV/format spec before final bank output; no production copies yet.
- Rules visible in supplied file: batch reference<=14, batch description<=20, row reference<=20/description<=40 (letters/digits/spaces), names<=40 letters/spaces, IDs<=20 alphanumeric, MAYBANK12digit/others<=20 per formula, amounts>=RM1 and sum<=RM250000, date TODAY..+90. Capacity100 observed,3PM cutoff not present. Preserve original-to-bank reference mapping (hyphens conflict), leading zeros and integer-cent totals. Current-template evidence is not independent bank-policy verification.
- PV and CA have banking fields; inspected other4 request domain records lack complete bank/ID tuples. Need verified beneficiary profile/Finance inputs and TA multiple-employee payee rule. First mapping/validation, then verified serializer, persisted batch/confirmation, existing Slack review. Download not processed/bank approval; partial acceptance handled explicitly. Empty master may be public after validation, populated exports authenticated only. No live/DB/Slack/bank actions.

## Session update — Move Finance guide into right header slot

- User requested the step-by-step guide in the former header-button position. Moved existing disabled guide from hero copy to right heroActions slot; scoped CSS retains light-blue link styling and right alignment (left on mobile). Insight Back to overview remains. Guide stays disabled per earlier requirement.
- Manual recopy Finance dashboard TSX/CSS. Table processing controls unchanged; no live/DB edits.

## Session update — Remove redundant Finance header bulk shortcut

- User requested removal of header Bulk process payments because all processing controls are already in the table. Removed only that header button; hidden empty hero-actions container preserves existing first/last-child styling. Back to overview still displays in insights. Table selection/bulk review and individual actions unchanged.
- Manual recopy only finance-dashboard.tsx. No live edits, workflow or DB changes.

## Session update — Smaller Finance stat icons

- User requested slightly smaller icons in the five Finance stat cards. Existing Finance CSS now sizes both image tiles and masked stat icons at28x28px (previous image38px/mask30px). Other icon locations unchanged. Manual recopy only finance-dashboard.module.css. No logic/live/DB changes.

## Session update — Finance rejected banner gap and centred empty table

- User requested rejection notice text red, gap before table and centred No requests match these filters. Added scoped existing Finance CSS override for p.rejected to beat inherited paragraph colour/margins;16px bottom gap. Explicit colspan empty-cell alignment overrides last-column right alignment and responsive stacked-row positioning.
- Manual recopy only finance-dashboard.module.css. Reversible style-only change, no workflow/live/DB edits.

## Session update — Compact shared organisation records table

- User requested org-view table match compact Finance overview. Existing DirectorOverviewTable now adds scoped orgRecordsTable class only in readOnly (organisation inspection) mode. Shared Director CSS explicitly sets12px rows/10px sort headings/11px metadata and badges,12x14px cells,32px View buttons with72px minimum width. Header sort buttons override inherited Finance control font size without changing sorting.
- Two existing manual copy files: app/beta/dashboard/director/director-dashboard-org-overview.tsx and director-dashboard.module.css. Shared Finance/Director organisation table benefits; initial approval-table mode unchanged. TSX/CSS parse/format check, no new tests for this reversible style-only change. No live/DB edits.

## Session update — Compact Verify row action

- User requested Verify request shortened to Verify for Finance table alignment. Updated only existing Finance dashboard action label and added72px minimum width/centred text for all row-action buttons. Other stage labels and handlers unchanged. Manual copy finance-dashboard.tsx and finance-dashboard.module.css. No DB/live edits.

## Session update — Finance badge colours and no-wrap responsive status column

- User requested pending yellow, awaiting purple and badge labels on one line without horizontal scrolling. Existing Finance TSX adds data-awaiting for PAYMENT_PROCESSED and AWAITING_*; CSS preserves pending yellow and applies purple awaiting after pending rule.
- Existing Finance CSS uses fixed desktop column allocation,252px status column and nowrap full labels; flexible purpose/requester text wraps instead. At queue container widths<=850px rows stack into labelled records to avoid horizontal table scrolling while retaining full one-line badges. No truncation or status renaming. Manual copy two files finance-dashboard.tsx/CSS; no workflow/DB/live changes.

## Session update — Finance table and banners aligned to Director

- User requested Director-style table/banner presentation in Finance. Updated existing Finance dashboard CSS: bordered rounded12px table frame, same header/background/letter spacing,14x16px cell padding,11px metadata, compact row actions and pending-bank yellow badges; matched blue info/rejected/selection banner spacing with compact inline Slack action.
- Existing Finance TSX pagination now groups Previous/Page N of N/Next in a nav, centred rows-per-page control and left count to match Director. Finance fields/actions/filtering/selection preserved; no fake sort indicators or new sorting/workflow introduced.
- Manual recopy two existing files: finance-dashboard.tsx and finance-dashboard.module.css. TSX/CSS parse/format and mocked browser interaction/layout check run. No live edits or database writes.

## Session update — Blue Unreconciled Finance stat icon

- User requested Unreconciled STAT icon blue to match its label. Changed only that card icon to existing reconciliation-sync-white.png, rendered through the existing currentColor CSS mask using card blue #2458ff. Accounting/Reconciliation tile stays as previously requested. Manual recopy only generated/src/app/beta/dashboard/finance/finance-dashboard.tsx. No logic or live/DB changes.

## Session update — Finance header keeps bulk processing only

- User clarified Finance workspace must not show Request a payment because creation remains available after switching to Staff workspace. Removed the Finance header creation button/dropdown and unused menu import/options/state/ref/effect/recent selection. Bulk process payments is now the sole primary navy header action; insight view retains Back to overview. Staff and other roles untouched.
- Manual recopy only generated/src/app/beta/dashboard/finance/finance-dashboard.tsx. Earlier payment-menu restoration is superseded for Finance only. Existing status counts/filters/pagination/overlays/typography unchanged. Scoped lint and browser fixture checked; no live edit or database change.

## Session update — Finance compact buttons, pending colours and insight chips

- User requested smaller Verify/Process/View buttons, exact public unreconciled-advances-tile.png, yellow pending statuses, and Director-style organisation insight card with icon next to heading and four count chips.
- Updated only existing Finance dashboard TSX/CSS. Row action buttons32px minimum/12px text; pending badge attribute covers explicit PENDING states and Finance pending group (including previous OTHER-grey pending Director rows). Requested public tile used in Unreconciled stat and Accounting/Reconciliation shortcut. Organisation accounting-codes tile sits inline with heading, compact40px insight button, four chips count existing directorAttention flags (7/5/30-day last-update thresholds and rejected-updated-this-month). Reconciliation chip labelled30+ days rather than inventing confirmed due dates.
- Director typography/original Request a payment dropdown preserved. Mocked Finance browser regression and screenshot passed; changed-file TS check passed. Manual recopy only finance-dashboard.tsx and finance-dashboard.module.css. No live edit, DB write or workflow change.

## Session update — Finance typography aligned to Director overview

- User requested Finance font sizes match Director. Compared effective Director imports: Manager hero (34px heading/11px greeting/14px subtitle/13px buttons), shared Staff compact cards (26px counts/13px titles/12px notes/10px selected badge), table (12px body/10px headings/11px metadata),20px section headings and Director14px descriptions.
- Added final scoped typography overrides only in existing generated/src/app/beta/dashboard/finance/finance-dashboard.module.css; retained mobile28px hero,13px controls/pagination and original request-payment menu from previous update. No logic/layout/workflow changes. Manual copy only that CSS file; live untouched.

## Session update — Restore original Finance request-payment control

- User clarified new-payment header control should remain the old version. Restored Request a payment label and original six-type dropdown markup/options/descriptions/colour markers/Recent last-used group from existing Director/Staff pattern. Existing creation routes unchanged, using existing shared Staff menu CSS. Finance stats/table/bulk/insights remain.
- Manual copy only generated/src/app/beta/dashboard/finance/finance-dashboard.tsx for this follow-up. Requires existing shared Staff CSS from previous overview work. No DB or live edits. Prior Finance copy guide's New payment wording superseded by this restore.

## Session update — Finance overview prototype with status cards and bulk reviews

- User provided Finance prototype, requested existing files/public icons, status-driven clickable stats, pagination, Finance-action filters and bulk review; later workflow updates deferred. Four existing production files: Finance dashboard TSX/CSS, finance-dashboard-api.ts and FinancePendingProcessing. Manual guide generated/FINANCE_OVERVIEW_COPY_FILES.md.
- New layout hero/New payment six routes/Bulk shortcut/disabled guide, organisation-insight/back existing panels, five compact cards (no selected card initially = all), search/type/action filters,5/10/20 pagination, safe cross-page selection totals and existing review overlays. Finance bank-waiting separated from pending for all six types. Source/filter changes clear stale selections. Child new actionsOnly mode receives multi-key review events, opens existing per-payment actions sequentially with stable missing-row cursor and modal keyboard/focus/body-lock behavior. No new mass mutation or bank-approval bypass. Existing standalone queue remains available.
- Sent card means PAYMENT_PROCESSED (not verified Slack delivery); Prepare Slack payment list uses existing editable dialog. Summary chart truthfully labelled Completed totals by last update, not actual release dates. SQL tile counts persisted pending/correction rows only, shows Unavailable on read failure. CA+PC outstanding receipts counted; Finance reconciliation submissions count pending. Former CA-only reminder shortcut replaced by unified filter; no reminder API changed. Organisation last-update attention labelled as such; oldest-submitted ordering rather than fabricated overdue dates. Existing summary caps apply.
- Mocked browser dashboard/status helpers: default all statuses/counts/filter/search/pagination/cross-page review keys/bank disabled/menu/insights and430px overflow passed; real child engine mocked review/data sequence/cursor/Escape test passed; six-type classifier test passed; changed-file TS and scoped ESLint zero errors. Screenshot generated/finance-overview-prototype.png uses fixture data. Earlier overview/reminder fixtures historical. No live edits/DB writes/real payment or Slack actions. Sandbox runner unavailable1920; fallback used. Baseline first.

## Session update — Payment Voucher Slack bank status for single/multiple/bulk records

- User requested existing-file PV PAYMENT_PROCESSED awaiting bank approval via Slack covering single/multiple/Google Sheet bulk, initial Director signature unchanged. Four-file manual guide generated/PAYMENT_VOUCHER_SLACK_STATUS_COPY_FILES.md: shared review modal, existing detail, tracker, Director API.
- Shared paymentVoucherBankStatus adds distinct bank/Finance/proof/recipient/requester/final verification/completed info; suppresses initial panel after initial stages. Preserved original signature preview/button disabled condition, callbacks and controller signature IDs. Detail next-action gets processed/approved-bank cases; tracker waiting text names Slack. API includes PV assigned bank-waiting Pending/View-only behavior, retains all previous types.
- Bulk importer creates existing voucher records; no import/submission/bulk signature logic modified. Old BulkVoucherReviewModal used for requester signature follow-up remains untouched. Overview modal uses existing15sec/focus refresh prerequisite; standalone detail retains existing hook (no new poller, reload/reopen for external changes).
- Actual shared modal mock-render tests passed single/multiple/imported-record-shaped fixtures, missing signature disabled/present enabled initial approval, no processed actions, downstream stages distinct. Zero changed-file TS/lint errors. No actual Sheet import, signature persistence, Slack send or DB write. Live untouched; fallback runner used after sandbox process failed. Baseline first.

## Session update — Travel Allowance Slack bank status and Petty Cash verification

- User requested TA PAYMENT_PROCESSED awaiting bank approval via Slack, initial Director approval unchanged; checked PC too. Existing TA Director file contains both standalone and shared modal, so two-file copy set with director-dashboard-api.ts. Guide generated/TRAVEL_ALLOWANCE_SLACK_STATUS_COPY_FILES.md.
- Removed standalone TA bank buttons/API/function; shared travelAllowanceBankStatus provides processed/approved/proof/completed/Finance info. Shared modal suppresses initial controls at later stages and shows real status badge. Original approve/return handlers/controls preserved. Standalone polls15sec/focus and emits overview refresh event on status change; bank tracker text points to Slack. API adds TA to assigned bank-waiting Pending/View-only helper, retains PC and other prior types.
- Focused rendered TA and PC mock regressions passed. Existing generated PC files already contain Slack waiting, no bank controls, polling and separate reconciliation; no PC production edit. TypeScript/lint checks run. No live edits, DB writes or Slack sends. Command sandbox failed CreateProcessWithLogonW1920; authorized fallback runner used. Baseline remains first.

## 18 December 2026 — Finance organisation overview missing account prop

- Screenshot TS2741 reproduced in generated Finance dashboard: shared DirectorDashboardOrgOverview now requires account, but Finance caller still passed only now/records. Passed existing authenticated Finance account to the shared component; no role conversion or signature weakening.
- Manual copy: generated/src/app/beta/dashboard/finance/finance-dashboard.tsx only. Added focused read-only Finance/shared overview TypeScript overlay check. No live edits/database writes.

## 18 December 2026 — Developer Finance/Director switch repair

- User reports Finance/Director still show Staff after Prisma cleanup. Inspected code: persona API checks existence/org but not effective roles, allowing success with stripped role grants. Separate Finance localStorage preference can select Staff dashboard even with valid Finance identity. Actual DB not queried; repair remains user-run.
- Prepared existing developer-personas.ts (persisted permission validator), persona route (409 recovery guidance before audit/cookie when required grants absent), beta-shell.tsx (explicit Finance workspace on Finance selection), plus existing provisioning script. Guide generated/DEVELOPER_ROLE_SWITCH_COPY_FILES.md lists all four and REQUIRED manual provisioning command. No auth bypass or auto-provision-on-login.
- Mocked actual route regression passed missing roles/no cookie writes and restored Director/Finance/Admin switch. Changed-file TS overlay run. Admin Staff overview + Administration is intended. No live edits, DB writes or secrets read. User must run provisioning and sign in again; source alone cannot restore deleted data.

## 18 December 2026 — Developer role recovery after Prisma cleanup

- User confirmed deletion in Prisma except Admin/project data; exact rows vs dropped schema not confirmed. Auth requires persisted persona memberships/roles and active Manager assignment, which can be absent after cleanup and leave Staff fallback.
- Prepared existing live scripts/provision-developer-access.ts under generated/scripts and generated/DEVELOPER_ROLE_RECOVERY.md with manual env-aware node --import tsx commands. Script restores isolated persona records/role grants and DEV-TEST Manager assignment, refuses identity conflicts, no payment deletion. No DB execution or live modification. Actual dropped tables require schema recovery first; script does not restore other deleted application data.

## 18 December 2026 — Developer role reset diagnosis (awaiting deletion scope)

- Read live auth/developer-personas.ts, persona API, beta-shell and existing scripts/provision-developer-access.ts. No live files/database touched.
- Missing/invalid signed persona cookie defaults to staff. Role switching requires persisted persona user and active same-org membership; missing records return 409 Test persona is unavailable. Manager role derives from active project-manager assignment, so removing DEV-TEST assignment can resolve Manager persona as staff.
- Existing provision-developer-access.ts restores isolated five persona users/roles/memberships and DEV-TEST manager assignment with identity conflict checks. Do not execute until deletion scope/environment known. User asked whether browser data, payment rows or DB tables were deleted; awaiting answer. No evidence yet establishing which cause applies.

## 18 December 2026 — Finance Slack integration copy synchronized

- Inspected live sender/callback: live already implements PDF upload, return modal, async bank decisions; generated routes were obsolete integrationPending placeholders. Synchronized three existing files from live into generated, preserving current generated batch service/all Claims mappings.
- Send route now authenticates via auth(), scopes selected items through prepareFinancePaymentList(session.user,...), derives sender from session instead of trusting browser financeId. Added invalid timestamp format rejection to signature verifier.
- Manual guide generated/FINANCE_SLACK_INTEGRATION_COPY_FILES.md lists four existing files and setup prerequisites. No env secrets read, no live edits, no network/Slack sends or database writes. Callback mock regression passed; scoped TypeScript check run. Afiq config/scopes/reinstall, Director identity map, public callback and same DB still required for real testing.

## 18 December 2026 — Petty Cash Slack bank-status follow-up

- Updated existing shared Petty Cash modal and standalone Director review: PAYMENT_PROCESSED is informational Awaiting bank approval via Slack; removed standalone bank buttons, retained initial approval/preview and reconciliation stages.
- Standalone polls every 15 seconds/on focus; current Director parent polling remains prerequisite. Added PETTY_CASH to bank-waiting Pending helper; bank-stage records stay View-only and unselectable for initial bulk review.
- Manual copy guide: generated/PETTY_CASH_SLACK_STATUS_COPY_FILES.md (three existing source files). Live project untouched, no real Slack or database writes. Real callback test awaits Afiq and matching environment.
- Focused rendered-modal test added; shared Director typecheck/lint now include the Petty Cash standalone file.

## Session update — 17 December 2026: Cash Advance Slack-primary bank status

- User requested Cash Advance PAYMENT_PROCESSED awaiting Slack, existing files/manual copy, initial Director approval unchanged. Three-file guide generated/CASH_ADVANCE_SLACK_STATUS_COPY_FILES.md: shared CA review modal, standalone Director CA review and Director dashboard API. Shared cashAdvanceBankStatus helper covers processed/approved/proof/reconciliation/Finance reconciliation/completed/Finance stages. Shared initial action cards hidden at bank/later stages even without readonly; original approve/sign/return markup and signature requirement retained.
- Standalone CA review removes decideCashAdvanceInBank function/import/buttons, reuses status helper and polls15sec/on focus, dispatching summary refresh after status change. Existing initial act function/signature ID/notification handlers unchanged. Existing common overview modal polling from prior Claim update retained. directorAwaitingBankDecision now includes CA alongside Claim/Invoice, so processed assigned records remain pending but View-only/nonselectable. No endpoint/transition/auth changes, no new file/migration/CSS and no live edits.
- Browser cash-advance-slack-status-preview.cjs passed real shared modal with mocked detail/tracker/signature/API: awaiting panel/no bank actions, simulated poll/focus updates and Pending count decrease/no focus jump, reconciliation state, missing signature disables initial approval and existing initial API signature ID preserved; zero bank writes. Changed-file TypeScript and ESLint passed including standalone CA file. Real callback/DB/signature/route end-to-end remains manual and Slack-dependent on Afiq/matching environment. Baseline first.

## Session update — 17 December 2026: Invoice Slack-primary bank status

- User requested same update for other payment types, starting Invoice. Three-existing-file copy guide generated/INVOICE_SLACK_STATUS_COPY_FILES.md: shared Invoice review modal, standalone Director Invoice review, Director dashboard API. Shared invoiceBankStatus helper provides processed Awaiting bank approval via Slack / approved / proof / completed / With Finance messages. Shared bank-stage info suppresses initial action cards even if readOnly omitted. Initial Director Approve/Return handlers retained. Standalone removes bankDecision function/import/buttons and polls15sec/on focus, reusing helper; common overview modal polling from prior Claim update remains.
- directorAwaitingBankDecision now includes Invoice as well as Claims, using existing participant IDs for UI count/filter. PAYMENT_PROCESSED Invoice still pending but View-only/nonselectable. No current-assignee Finance mismatch, no new endpoint/transition or altered callback authorization. Bank APIs retained for Slack/other existing consumers. Only generated files changed; no real DB/Slack/bank actions or migration.
- Browser invoice-slack-status-preview.cjs passed actual Invoice modal with mocked details/tracker/API: no bank controls/writes, simulated poll/focus approved/return status update, Pending count decrease, no focus jump, and initial Director approval still calls existing handler. Changed-file TypeScript and ESLint passed including standalone Director Invoice. Prerequisite latest director-dashboard.tsx common refresh and Manager approverIds retained. Actual local route/callback/database and Afiq Slack setup end-to-end remains manual. Baseline first.

## Session update — 17 December 2026: Claim PAYMENT_PROCESSED uses Slack bank decision status

- User approved Slack-primary bank stage for Finance PAYMENT_PROCESSED. Three-existing-file manual guide generated/CLAIM_SLACK_STATUS_COPY_FILES.md: existing Claim Director file, Director parent, Director API. Claim overlay/standalone now informational Awaiting bank approval via Slack / Approved in bank / With Finance / proof/completed messages, no in-app bank controls or decideClaimInBank call. Existing backend/Slack actions untouched. Other five initial Director approvals retained.
- Claims no longer directorCanReview/selectable; new directorAwaitingBankDecision keeps assigned processed Claims in Pending count/filter with View and disabled checkboxes. Existing participant hint used; no backend access change. Open overview modals poll15sec/on focus, retain content, focus only on initial load, and dispatch summary refresh on detected status change; standalone Claim page same poll. True state reflected by existing ClaimWorkflow with refreshed record. Slack approval is not final completed; Finance proof/completion later. Same callback/app database requirement remains.
- Mocked browser claim-slack-status-preview.cjs passed no controls/writes, disabled selection, pending count decrease after simulated external approved state via registered poll, return-to-Finance focus update, and no focus jump. No real Slack/DB operation. Earlier Claim bank-action browser fixture is historical/superseded. Changed-file TS/lint run; other shared approval regression retained. No live edits/migration. Baseline first.

## Session update — 17 December 2026: Discuss Slack as primary bank-decision channel

- User asks whether in-app Approved in bank is needed when Finance sends Slack payment-list PDF/actions, and wants Slack decisions reflected automatically in Estuary. Read-only inspection confirms Slack actions route verifies signature/maps Director and invokes decideFinanceSlackBatch; batch uses existing per-type bank decisions including Claims, writes database states and schedules status notices. No code changed in this discussion.
- Current overview polls summary every30sec/on focus; an already-open shared review overlay loads its own request once, so it can remain stale after an external Slack decision. Proposed next work (not yet applied): Slack-primary bank-stage UI, in-app awaiting-bank/status panel rather than duplicate routine action, refresh open modal/status to hide actions/progress on Slack update; keep initial Director request approvals intact. Must use same callback environment/database: deployed Slack callback does not update separate localhost database. Finance proof/completion still follows bank approval; APPROVED_IN_BANK is not final completed. Developer Slack notification override does not grant Slack callback Director authorization. Baseline remains first.

## Session update — 17 December 2026: Existing Claim Director overlay with bank decision

- User requested Claim Director approval overlay using existing file. Inspected backend: initial director-forward/return explicitly disabled; actual Claims approval is bank decision after PAYMENT_PROCESSED, exact snapshot directorApproverId and active Director, return reason>=5. Preserved that flow. Five-existing-file guide generated/CLAIM_DIRECTOR_OVERLAY_COPY_FILES.md: claims/director/claim-director-review.tsx, Director parent/org-overview/API, Manager API record type. No new production file/CSS/migration/live changes.
- Existing ClaimDirectorReview file exports shared-style ClaimDirectorReviewModal using existing ClaimReviewDetails/ClaimWorkflow and PV modal CSS. Bank panel Approved in bank / Return to Finance, min5 reason, no signature. Original standalone requestId route entry remains and uses same modal/API (no old ClaimRecordDetail wrapper). Overview Claims View now uses modal readonly; Review/selection eligible for PAYMENT_PROCESSED summary approval participant Director even with Finance current assignee; fresh fetch exact Director/status check remains authoritative along with server. Added optional approverIds to Manager record type and mapped existing summary participant list in Director API. No API scope broadening or initial Claims approval stage.
- Parent queue uses fetchClaimRequest/decideClaimInBank; success refreshes/advances, bank-specific feedback. Existing bank-decision route already schedules Slack status notice; no Slack change/send here. Payment Records still needed for shared progress/CSS and other consumers; do not delete folder.
- Browser generated/tests/claim-director-overlay-preview.cjs passed actual existing Claim modal export with details/tracker mocked, Finance-first readonly, Finance-assignee processed Claim eligible, bank approval without signature, reason length and bank API payloads; no old director-forward calls. Changed-file TypeScript and lint passed, including Claim modal/shared details. Other shared-review fixture adapted for new Claim lazy export/API imports. Actual real bank transition/receipts/direct route/Slack verification remains manual. Baseline first.

## Session update — 17 December 2026: Standard Claim-style Director review loading

- User requested the Claim loading appearance instead of the large blank Director request panel. Existing Director parent now uses local reusable ReviewState for detail fetch and lazy-modal Suspense: centred 30px blue spinner, 16px/650 heading, muted 12px reading-record copy, type-specific label, compact pale panel and corner Close. Uses same visual metrics as existing Claim State without adding a dependency on Payment Records. Error state shows unavailable/error with no spinner; Escape/focus/scroll handling retained; reduced-motion animation disabled. Only Director parent TSX/CSS need manual recopy. No workflow/API changes or live edits; baseline first. Added delayed/mock detail browser fixture generated/tests/director-review-loading-preview.cjs and preview generated/director-standard-loading.png.

## Session update — 17 December 2026: Director overview uses shared approval modals

- User identified desired source as shared PaymentVoucher/PettyCash/Invoice/CashAdvance review modals plus TravelAllowanceReviewModal from existing Director Pending Approvals, rather than Payment Records detail/full review pages. Prepared eight-existing-file manual guide generated/DIRECTOR_SHARED_REVIEW_COPY_FILES.md. Director parent now loads current typed records and these five shared modal exports directly; org-overview forwards non-Claims View to controller. Existing shared modals gain optional readOnly=false to hide action cards for non-actionable views, keeping trackers/details. Status badges use actual record statuses. Shared Invoice Director panel corrected from obsolete Manager-approval/info copy to Director approve/return, retaining onMarkSeen fallback for legacy callers. Claims and other role requester views still depend on Payment Records: folder NOT deleted.
- Controller requires summary + freshly fetched Director assignment/pending state; reuses existing individual approve/return APIs, PV/CA signature IDs, existing Invoice/CA/TA notification helpers. Backend authorization remains authoritative. Selected queue Previous/Next uses original modal header, successful individual action refreshes/advances (closes at end), errors retain modal. Selection/navigation never submits. Focus/body-scroll/Escape preserved without nesting native page wrapper around shared modal. Existing return/reject semantics unchanged; future permanent-rejection/new-form workflow remains deferred.
- Browser generated/tests/director-shared-review-preview.cjs passed shared-export wiring, CA/INV mixed queue navigation, API/signature arguments/reason, auto-advance, readonly/no actions, fresh-assignee mismatch, missing signature. API mutations/signatures/notifications/modal bodies mocked; no real DB/Slack operations. Changed-file TypeScript and ESLint passed including five shared modal sources. Old overview/bulk browser fixtures have historical full-review-page stubs; current shared-review test supersedes those controller checks. Actual shared modal visual/actions/attachments/signature end-to-end and legacy Pending Approvals regression still require manual local test. Live source untouched, no file deletions/migration. Baseline first.

## Session update — 17 December 2026: Director selected approvals review queue

- User requested bulk ticks and selected-review bar opening each selected request's own details/Director actions. Updated only generated Director parent TSX, org-overview TSX and Director CSS; manual recopy those three files. Existing eligibility guard reused (pending Director/current assignee/not own). Disabled checkboxes for ineligible rows; header selects eligible current-page rows with indeterminate partial state; eligible selection spans pages. Count/amount/Clear/navy Review selected. Selection scoped to current status/type, cleared across filter changes without resurrection; updatedAt-based record keys invalidate changed revisions.
- Review selected revalidates against current summary then opens stable ordered queue using existing lazily loaded review bodies; Previous/Next remount each request details. Individual row Review remains. Close/Escape refresh summary. No approve-all/new decision endpoint, no mutation on selection/navigation, existing individual signature/decision/auth checks retained. Queue selected count stable while open; backend guards remain authoritative if eligibility changes externally.
- Browser fixture generated/tests/director-bulk-review-preview.cjs passed current-page select-all, disabled rejected/other-assignee, across-page count/sum, mixed-type CA/INV review navigation, Clear/filter-reset/no resurrection/stale eligibility removal. Found and fixed existing pagination token restoring an old page on returning to an earlier type: explicit filter/size/sort resets and external status-change guard now keep page1. Changed-file TS/lint checks passed using read-only live tooling; no real DB/Slack or approval action. Preview generated/director-bulk-review-selection.png. Real existing review/signature actions still manual. Baseline first; guide appended with three-file follow-up.

## Session update — 17 December 2026: Compact Director insight cards, icons and attention circles

- User requested Organisation insights icon beside heading, compact project/type cards, no horizontal scroll in organisation payment type table, old-style coloured attention circles and icons in Where things are stuck. Updated generated Director parent TSX, org-overview TSX and Director CSS only. Heading icon now inline beside title; insight grid top-aligns compact padded cards instead of stretching sparse project card to table height. Type-summary-only fixed four-column layout overrides inherited request-table minimum widths, leaving general request tables intact. Nonzero attention orange circles; zero muted circle. Four attention cards use existing public PNG alpha-mask icons (clock/sandglass/sync/shield) with orange/blue/purple/red tiles. Counts/filter/workflow logic unchanged. Live untouched; baseline first. Browser fixture extended for no internal type-table overflow desktop/mobile, six attention circles and four icons.

## Session update — 17 December 2026: Director two-tab overview, shared requester and separate insights

- Prepared six-existing-file manual copy set generated/DIRECTOR_OVERVIEW_COPY_FILES.md: Director parent/CSS/org-overview/API plus Manager MyRequest entry/API type. No new production files or live source edits. Parent has Approvals/My requests only, Approvals initial, no stat selected = all scoped assigned/related records. Original creation menu labels/links/Recent/toggle retained; tabs under button; guide disabled. Org insights opened by separate callout/button with Back.
- Three approval cards Pending/Rejected/Completed, existing public icons, one sortable/type-filtered paginated table (5/10/20 default10). Review requires pending Director state AND currentAssigneeId equal current Director, not own request. Existing PV/INV/CA/PC/TA/CL review components lazy-loaded in native overlay; original actions/signature guards retained, closing refreshes summary. Other records View. No new rejection transition or Request again feature. Rejected returned distinction preserved; PAYMENT_PROCESSED not falsely completed. My requests existing entry enables shared Staff embedded supplied-record body for Director too, no duplicate header/Staff fetch; Manager unchanged.
- Insights rewrites existing org-overview file with project completed-record totals by update month, six-type overview, attention filters and pagination. Data labels explicit: summary lacks actual paid timestamps/stage-entry/reconciliation due/sub-project totals, so no fabricated paid-month/subproject charts or overdue receipts claims. Attention uses last update ages 7/5/30 days and rejected updated Malaysia current month. Summary cap1000 retained. Insights View opens read-only summary only, no decision controls; full workflow detail on Overview.
- Summary scoped fetch refreshed every30sec/focus/Finance event without blocking content; persona isolation and load warnings. Existing backend access unchanged, no DB writes/Slack sends/migrations. Browser fixture passed two tabs/all-default/cards/current-assignee guard/review wiring/pagination/own isolation/original menu/insights-readonly/mobile/refresh. Changed-file TypeScript and ESLint passed using live read-only overlays; heavy review bodies/API mocked. Actual real review modals/actions/signature/callbacks remain manual; existing Back/settings links inside reviews retain normal navigation. Preview PNGs generated/director-overview-approvals.png, director-overview-mine.png, director-overview-insights.png, director-overview-mobile.png. Baseline first.

## Session update — 17 December 2026: My requests rejection banner wording

- User requested exact prototype banner in the shared Staff/Manager My requests body: bold “Rejected requests can’t be edited.” followed by “Use ‘Request again’ to start a new request with the same details filled in.” Updated generated Staff dashboard TSX only. This is display copy for the future workflow; Request again prefill/edit enforcement not implemented here. Team rejection wording unchanged. Manual recopy staff-dashboard.tsx. Live files untouched; baseline remains first.

## Session update — 17 December 2026: Manager description typography and rejection copy

- Team activity description now explicitly matches Manager hero description (14px, inherited font, 400 weight, #647b98), correcting inherited default paragraph sizing/colour. Rejected card says closed with a reason/requester submits a new form; rejected description and red banner follow supplied prototype: closed requests cannot be amended and require a new form with corrected details. This is UI wording for the user-confirmed future policy only; no rejection transition, edit restriction or Request again prefill action was implemented. Manual recopy Manager notification-overview TSX and Manager CSS only. Live source untouched; baseline remains first.

## Session update — 17 December 2026: Consistent Show all statuses button

- Shared Staff CSS clearFilter now explicitly uses 13px font, 20px line height, 700 weight, 9px/14px padding and 40px minimum height. This removes Manager Team parent-font inheritance differences so Team approvals and My requests use the same button metrics. Recopy only generated/src/app/beta/dashboard/staff/staff-dashboard.module.css. Low-impact CSS adjustment; no live edits or workflow changes. Baseline remains first.

## Session update — 17 December 2026: Reuse existing Manager My Request file

- User requested reuse of manager-dashboard-my-request.tsx rather than a new manager-personal-overview.tsx. Updated existing generated file: exported wrapper renders shared Staff requester body for Manager, otherwise delegates to the intact legacy requester body for Director within the same file. Manager parent imports existing path again. Removed obsolete generated manager-personal-overview.tsx and corrected guide/check paths. Seven-file copy set still applies, with existing manager-dashboard-my-request.tsx replacing the proposed new file. Only manager-notification-overview.tsx is new. No live changes; baseline remains first. Earlier session references to the proposed personal-overview file are superseded by this entry.

## Session update — 17 December 2026: Manager Team overview and reused Staff My requests

- User requested Manager tabs matching prototype, no selected card = all, pagination/public icons, unchanged payment dropdown. Prepared seven-file copy guide generated/MANAGER_OVERVIEW_COPY_FILES.md: Manager parent TSX/CSS, NEW manager-notification-overview.tsx, NEW manager-personal-overview.tsx, Manager API mapper (submittedAt preserved), Staff dashboard TSX/CSS (optional embedded supplied-record mode). Initial Staff prerequisite files still required. Live source untouched.
- Manager parent retains existing payment menu routes/Recent styling; tabs move below button inside hero actions; guide disabled. Team records exclude own/draft/cancelled/inactive, use server-returned Manager visibility only. Team three cards Notified/Rejected/Completed toggle with no default selection, one sortable/type-filtered paginated table. Notified covers eligible non-rejected/non-completed team statuses across all six types, not just old three-type flag. Claims remain Finance-first; PAYMENT_PROCESSED is not paid. Authentic rejection reason/actor remains inside existing details, not invented.
- View uses existing request detail overlays. New/Mark all as seen are local mounted-view markers plus existing managerViewed, not database persistence or approval. Existing Manager-only notification policy remains; no new decision controls. My requests reuses exact Staff body with supplied Manager-owned records, skips Staff fetch and duplicate hero, retaining tracker/four cards/action messages/pagination. Original legacy Team/MyRequest components used by Director left intact; Manager imports new components instead.
- Refresh every 30 seconds/focus/Finance event without full-screen loading; new persona hides old records. Pagination defaults 10 with 5/10/20, resets on filters/size and clamps on refresh. Counts cover existing summary cap 1000. No DB writes, migrations or Slack sends.
- Browser Manager fixture passed team/own isolation, default/filter toggles, pagination/type, local seen, embedded view/no extra Staff fetch/hero, original menu links, mobile overflow and refresh counts. Standalone Staff fixture regression passed. Changed-file TypeScript and ESLint passed using read-only live dependency/source overlays. Heavy detail bodies/APIs mocked; actual live transitions/role scope/detail actions still manual. Preview PNGs generated/manager-overview-team.png, manager-overview-mine.png, manager-overview-mobile.png.

## Session update — 17 December 2026: Restore original Staff payment dropdown

- User clarified Request a payment must retain the old anchored menu matching Manager, rather than the newly introduced modal chooser. Restored exact Manager create-option labels/descriptions/routes, right-aligned dropdown below the hero button, Recent/Last used from latest request type, and coloured payment-type markers. Button toggles; Escape/outside click close. Existing creation form navigation unchanged; disabled guide remains. Pending card label now yellow/amber to match its icon/selected state. Four-card filters, one table and pagination preserved.
- Manual follow-up copy files: generated/src/app/beta/dashboard/staff/staff-dashboard.tsx and staff-dashboard.module.css only. No live edits. Changed-file lint passed; browser fixture updated for anchored position, Recent links and menu close interactions; TypeScript check run against read-only live overlays. Project Handoff Baseline remains first.

## Session update — 17 December 2026: Single Staff request table, Completed and pagination

- User requested removal of duplicate Latest activity. Staff overview now has one request table, all submitted records by default with no stats selected. Four status cards include Completed; click the selected card again or Show all statuses to clear it. Payment-type filter intersects the status; counts summarize all loaded submitted requests. Status helper returns COMPLETED for existing shared completed statuses. New Completed card uses public completed-check-icon.png with green alpha-mask colouring.
- Added client-side pagination over existing loaded summary: default 10, options 5/10/20, Previous/Next SVG icons, row range/page count; status/type/size changes reset page 1; current page clamps on refresh. Existing detail overlays, action notices, payment tracker and disabled guide preserved. Removed the duplicate all-records dialog with Latest activity.
- Follow-up manual recopy: generated Staff dashboard TSX/CSS and staff-overview-status.ts only. Full initial setup remains six files per generated/STAFF_OVERVIEW_COPY_FILES.md. Live project untouched; no database/Slack operations. Browser fixture passed four counts, initial-all/toggle/clear/completed/type/pagination/empty/refresh/mobile checks. Changed-file lint/TS results recorded by tools. Database-backed transitions remain manual. Existing summary cap of 1,000 remains.

## Session update — 17 December 2026: Compact Staff stats and public icons

- Reduced Staff status-card padding, count font (26px), icon tile (30px) and selected badge; compact minimum height 154px desktop/140px mobile. Replaced Unicode symbols with existing public PNG alpha masks: in-progress-clock-icon.png, rejected-inactive-shield-white.png, reconciliation-sync-icon.png. Masks preserve orange/red/blue status colours without new assets. Only generated Staff dashboard TSX/CSS need recopying; live source untouched. Existing status counts/filter behaviour unchanged. Baseline remains first.

## Session update — 17 December 2026: Staff overview prototype and status filters

- User requested the Staff overview first, matching three supplied prototype states: Pending, Rejected and Reconciliation. All work remains manual-copy only; live VS Code files, database and Slack were not changed.
- Copy guide: [STAFF_OVERVIEW_COPY_FILES.md](generated/STAFF_OVERVIEW_COPY_FILES.md). Six files: Staff dashboard TSX/CSS, new `staff-overview-status.ts`, Staff dashboard API mapper, shared personal-payment-tracker TSX/CSS. Only the status helper is new. User has received links; copying into the live project has not been confirmed.
- Cards and their tables share a status classifier and counts. REJECTED/PAYMENT_REJECTED are separate from returned requests. Returned requests remain Pending with correction prompts. CA/PC reconciliation includes requester reconciliation and pending Finance reconciliation, with distinct instructions. Drafts are excluded from this submitted-request overview; completed/closed/cancelled/inactive records are not counted as Pending.
- Needs-action messages reuse existing signature, correction and reconciliation states. Existing `MyRequestAction` embedded detail modals handle View/Open/Reconcile/Take action. No new rejection transition or workflow policy was implemented. Rejection reasons remain in existing details because summary data does not contain them.
- Latest activity displays one current status update per request, with All/In progress/Completed tabs, payment-type filter and sortable columns. View all records and the payment-type chooser open native modal overlays. Selecting a creation type uses its existing full form route to preserve current form/draft behaviour. Guide button is disabled. View buttons are white with navy hover.
- Summary refreshes every 30 seconds, on focus and the existing Finance queue event; background loads keep the page visible. Previous persona records are hidden while another persona loads. Summary `submittedAt` is preserved instead of treating `updatedAt` as submission time. Tracker retains existing timing rules, excludes reconciliation states, and uses the joined prototype layout; its shared styling also affects other roles using that component.
- Verification passed: `node generated/tests/staff-overview-preview.cjs` (browser fixture: status counts, rejected vs returned, reconciliation review, filters, detail-action wiring, native overlays, disabled guide, mobile overflow and count change on focus without full loading); `node generated/tests/staff-overview-typecheck.cjs` (zero changed-file TypeScript diagnostics via read-only live overlays); `node generated/tests/staff-overview-lint.cjs` (formatting and zero changed-file ESLint errors). Browser summary/timing APIs and heavy detail bodies were mocked; this is not a full live-app or database verification.
- Previews: [desktop](generated/staff-overview-desktop.png), [mobile](generated/staff-overview-mobile.png). No Prisma migration is needed.
- Limits/open work: existing summary endpoint caps results at 1,000; counts reflect loaded records. Actual database transitions, real embedded detail actions and persona scope must be checked manually after copying. Authentic rejection reasons/actors and reconciliation deadlines require future summary fields if needed. Other roles' overview redesigns and guide content remain deferred.
- Slack blocker from the previous session remains external: Finance payment-list sending returned `missing_scope`. Afiq manages the Slack app; user was given a message requesting verification of `files:write` and `chat:write`, reinstall after scope changes, and private token update if needed. Exact missing scope was not confirmed from the screenshot. No Slack permissions or sends were changed here.

## Session update — 16 December 2026: Finance initial-load lint correction

- Replaced the synchronous initial-load state update inside useEffect with a guarded render-time adjustment, preserving the first-load-only loading screen and visible table during refresh. Updated generated copy-ready Finance component only; live source untouched. Focused refresh rendering regression passed. User should recopy finance-pending-processing.tsx.

## Session update — 16 December 2026: Editable Finance Slack send list and missing Director

- User explicitly chose both choose/remove send items and assign a missing Director via async clarification. Prepared six-file copy set generated/FINANCE_EDITABLE_SLACK_COPY_FILES.md. Existing queue opens new native send dialog: per-item include checkboxes, selected count/total, actual configured channel ID, persisted missing-Director Save separate from Send. Excluded rows remain waiting; financial fields/status unchanged. New authenticated prepare POST/PATCH service scopes to session org, active Finance/Director memberships and PAYMENT_PROCESSED; repairs only missing approval step/snapshot director fields in serializable transaction with audit, refuses existing/conflicting/completed assignments, idempotent repeats. Existing recorded Director locks repair choice; Cancel does not undo Save. Existing batch validator fixed to accept all six Claims enums under CL in create/decide while preserving other guards. Prior Finance refresh fix preserved. No live code edits, DB writes or Slack sends. Tests passed server mocked guards/step+snapshot/audit/idempotence, browser selection/Cancel/Save/selected-only send, changed-file TS overlays, Finance refresh rendering. Screenshot generated/finance-payment-list-editable.png. Actual local DB/callback/Slack test remains manual; notification dev override is not callback approval authorization.

## Session update — 16 December 2026: Finance refresh loading flicker

- Inspected live Pending Processing page and usePaymentVouchers hook. Hook raises isLoading on mount/forced refresh; parent loading || vouchersLoading replaced the entire table, including 30-second refresh and close-review refresh. Based generated component on current live source and added initialLoadComplete latch: blocking screen only before first completed load, existing table stays mounted during subsequent refresh; root aria-busy reflects activity. No polling/data-fetch removal or hook/global behavior change. One-file manual recopy finance-pending-processing.tsx; live files untouched.

- Finance refresh verification: generated/tests/finance-refresh-render.cjs passed initial/loaded/refresh table and overview rendering checks with mocked services. Copy guide generated/FINANCE_REFRESH_COPY_FILES.md; actual local polling/review-close behavior remains manual verification.

## Session update — 16 December 2026: Invoice developer Manager dropdown

- Replaced Invoice read-only Project manager (notified) input with a controlled select using existing availableBetaAccounts(account), filtering Managers/project-manager accounts and excluding Directors. Includes provisioned Developer Test Manager for developer sessions. Existing project-assigned/default Manager effect, draft/payload validation and information-only policy retained; manual choices update existing managerApproverId state. Recopy only generated invoice-payment-form.tsx. Mock test account directory updated; live files untouched.

## Session update — 16 December 2026: Cash Advance developer Manager option

- Cash Advance Manager list now uses existing availableBetaAccounts(account) instead of static betaAccounts, preserving role filtering and including provisioned Developer Test Manager for developer sessions. Recopy generated cash-advance-form.tsx only. Added mock browser/render regression assertion for developer Manager option alongside Director. Live files untouched.

## Session update — 16 December 2026: Petty Cash amount label alignment

- Shortened planned-expense label Estimated amount (RM) to Est. amount (RM) so it fits on one line with adjacent account/project/sub-code labels at the existing desktop widths. Recopy only generated Petty Cash petty-cash-form.tsx. No behavior changes or live file edits.

## Session update — 16 December 2026: Claims account field toggle and chevron

- Account combobox input pointer presses now toggle its options, so clicking the field itself opens/closes while typing still opens/filters. Replaced small text glyph with 16px SVG chevron (2.4px rounded stroke) in a centred grid icon button. Recopy only claim-account-picker.tsx and claims.module.css. Added browser assertions for field-click close/reopen and icon vertical centring; live files untouched.

## Session update — 16 December 2026: Claims dependent field styling and searchable account picker

- Added explicit grey disabled sub-project styling until project selection, white enabled state. Replaced modal native account select with new claim-account-picker.tsx using the existing CLAIM_ACCOUNT_TYPES options: filter by code/name, scroll list, click/Arrow/Enter selection, Escape close, combobox/listbox ARIA and required-value preservation (unselected free text cannot become an account code). Recopy only form TSX, CSS and new picker component; full Claims copy guide now lists eight files. Browser regression checks passed disabled/enabled colours, account scroll option count, filtered selection/Enter, all six modal saves and existing review/submit/backend-policy checks. Final TypeScript overlay check being collected; live project untouched.

- Final searchable-picker verification: TypeScript overlay check passed with zero changed-file diagnostics, including the new component. Browser checks passed; ready for manual three-file recopy.

## Session update — 16 December 2026: Claims review allocation details and fresh-form navigation

- Moved project/sub-code metadata out of review table Category cells into Request details, listing unique project/code pairs so multiple allocations remain correctly paired. Category retains account/subtype only. Confirmation Create new claim now always navigates to /beta/payment-requests/claims/new; previous in-place reset left stage=REVIEW and reopened review. Recopy generated claim-form.tsx only. Browser regression extended for allocation location and actual navigation to mocked fresh form URL. Live files untouched.

## Session update — 16 December 2026: Claims account-code validation mismatch

- User's Internet/Commute submission failed with Choose an account code for every claim entry. Read live policy.ts confirmed accountType required for ALL six types; prior modal/client validator exposed/required it only for Expense. Moved existing account selector out of Expense-only branch so all modals including Mileage show it; client validation now requires it before saving/review. Preserved backend requirement and project/sub-code distinction. Recopy form TSX, validation.ts, claims.module.css only. Added regression checks against actual live validateClaimInput (previously policy was mocked) plus every modal's account selection. No live code/DB changes.

## Session update — 16 December 2026: Claims review Submit button navy

- Scoped compactReviewActions primary button to shared navy #203b60 with white text and #172f50 hover. Review page is outside claimsPrototype wrapper, so this explicitly covers Submit claim/Submit draft. Recopy generated Claims claims.module.css only; live files untouched.

## Session update — 16 December 2026: Claims summary actions and warning gap

- Moved existing declaration/draft-status/review/draft action footer from the main Claims sheet into its right summary card. Actions are full-width stacked with Continue to review first and outlined Save as draft below, matching CA/PC. Added 24px margin before the form columns only when a preceding budget warning/notice element is rendered. Recopy generated Claims claim-form.tsx and claims.module.css. Existing handlers/validation retained; live files untouched.

## Session update — 16 December 2026: Claims receipt helper wording

- Added visible empty-upload text: No file chosen · PDF, PNG or JPG · max 1 file · 10 MB. Fixed empty-string filename fallback by using || rather than ?? so text is visible before selection. Screenshot's max 5 files/combined wording would misrepresent existing one-receipt-per-entry storage; explained that distinction to user without changing upload behavior. Recopy generated Claims claim-form.tsx only. Live files untouched.

## Session update — 16 December 2026: Claims Add expense button hover

- Changed only the itemised section's Add expense/action button to white background/navy text by default and dark navy #203b60 with white text on hover. Recopy generated Claims claims.module.css only. Other primary/empty-state buttons retained. Live files untouched.

## Session update — 16 December 2026: Claims developer Slack

- Read-only live inspection confirmed Claims starts at PENDING_FINANCE_VERIFICATION, assigned Finance, with Director bank approval only after PAYMENT_PROCESSED (APPROVED_IN_BANK). Existing create/submit and bank-decision route scheduling is reused. Generated shared request-thread.ts now recognizes all six Claims types for development-only requester Slack override (five provisioned persona IDs), root Finance-first wording and explicit requester re-mention on bank approval thread reply. Normal mapped requester IDs and other request types preserved. No initial Director/Manager approval stage added, no employee mapping/auth/DB/live code changes or Slack sends. One-file guide generated/CLAIMS_SLACK_COPY_FILES.md. Expanded mocked test covers six Claims types' submit/approval mentions, production exclusion, normal mapping, same-thread/dedup and earlier workflows; passed.

## Session update — 16 December 2026: Claims shared sub-code and prototype sizing

- Prepared seven-file manual copy set generated/CLAIMS_PROJECT_SUB_CODE_COPY_FILES.md using read-only inspected live baselines (types, validation, Claims form/CSS, review shared, record detail, multipart API). Reused existing six entry modals with project/shared A1–A6 code; reset code on project change; draft/payload/review/detail support. Added optional internetCommuteKind entry metadata (INTERNET/COMMUTE) with light-blue radio hover/focus/checked states; claim type remains INTERNET_COMMUTE/Prisma INTERNET_COMMUTE_CLAIM and combined cap unchanged. Existing repository spreads entry snapshots, no migration/repository copy needed. Matched PV/Invoice/CA typography/card width and navy bold primary buttons. Added explicit active Director dropdown/draft value and both review/submit validation value (found missing final submit director argument in full browser test). Existing caps/receipt storage/mileage receipt exemption/timing/Slack scheduling retained. Browser/API mocked checks passed six modal saves, subtype/code retention/rejection, review/final submit, snapshots, desktop/mobile. Initial changed-file TS overlay check passed; final run pending collection. No live file edits, DB or Slack calls. Screenshots generated/claims-layout-desktop.png, mobile.png, claims-internet-commute-modal.png. PDF and further per-type refinements/Claims developer Slack remain follow-up.

- Final Claims verification complete: full mocked modal/review/submit suite passed and final changed-file TypeScript overlay check reported zero diagnostics. Ready for the user's seven-file manual copy and local DB/storage/policy checks.

## Session update — 16 December 2026: TA sub-project group badge

- Moved sub-project code out of the per-person Reason cell into its own blue badge next to the project/date group header. Group keys now include date/project/sub-code to prevent mixing different codes under one badge; project totals still cover all codes. Two-file manual recopy: shared travel-allowance-grouped-table.tsx and its module CSS. Extended browser checks for header badges, clean reason text and two codes on the same project/date. Live files untouched.

## Session update — 16 December 2026: Full TA projects and modal button font

- User requested all projects rather than only DEV-TEST. Generated TA form now uses the complete existing TRAVEL_ALLOWANCE_PROJECTS list from domain types plus assigned extras (retains DEV-TEST), passing the same list to validation. Existing project-manager routing requirements remain. Modal footer buttons now use font-weight 750 matching Continue to review, same inherited font family. Recopy only generated TA form TSX and CSS. Browser checks extended for full project option count and matching button font family/weight; live files untouched.

## Session update — 16 December 2026: Compact Travel Allowance employee options

- Fixed modal text-input sizing leaking into employee checkboxes: scoped employee dropdown checkbox is 16px tall with no input padding. Set compact flex rows (34px minimum, 7px vertical padding, 2px list gap) and natural-case 12px names, retaining light-blue selected states. Recopy only generated Travel Allowance staff CSS. Added browser row-height/checkbox-height checks; live files untouched.

## Session update — 16 December 2026: Explicit Travel Allowance modal centring

- User's live screenshot showed native dialog at top-left. Added fixed positioning, inset 0, auto margins and fit-content height to scoped entryDialog, retaining viewport max-height and vertical scrolling. Overrides typical global dialog margin resets. Recopy only generated Travel Allowance staff CSS. Added browser assertions for horizontal/vertical viewport centring even with a global dialog margin:0 reset. Live files untouched.

## Session update — 16 December 2026: Travel Allowance spacing/alignment

- Removed inherited nested padding from scoped Travel entries heading so section 2 badge/heading aligns with section 1; top-aligned numbered headings consistently. Added 18px space below the empty-state description before Add entry. Recopy only generated Travel Allowance staff CSS. Extended browser preview assertions for badge X alignment and visible button gap. Live files untouched.

## Session update — 16 December 2026: Travel Allowance developer Slack

- Read-only inspected live TA create/Director approval routes and initial assignment: scheduling already exists, initial assignee is Project Director, approval code APPROVE_BY_DIRECTOR already mapped. Extended generated shared request-thread.ts approval mention to TRAVEL_ALLOWANCE, preserving PV/Invoice/CA/PC behavior and development-only ESTUARY_DEV_SLACK_USER_ID override without employee mapping changes. One-file manual guide: generated/TRAVEL_ALLOWANCE_SLACK_COPY_FILES.md. Extended isolated Slack regression test to TA and real approval code; no live file writes, DB mutations or Slack sends.

## Session update — 16 December 2026: Travel Allowance modal/table and sub-code

- Prepared eight-file manual copy set in generated/TRAVEL_ALLOWANCE_PROJECT_SUB_CODE_COPY_FILES.md. Matches PV/Invoice/CA page/card proportions and typography, numbered sections, adds native Add/Edit dialog with multi-employee manager picker/light-blue chips, Save/Save & add another, table Edit/Duplicate/Remove, blank duplicate date, Cancel/Escape rollback. Preserved requested Travel entries description exactly. Shared A1–A6 per-entry sub-code clears on project change; form validation/drafts/API create+resubmit/review grouped table support included. Optional entryGroupId preserves employee grouping through snapshot readback/amendment; old rows remain individual. Existing whole-input live repository snapshots require no migration/copy. API files based on inspected live versions preserve Slack, multi-manager fields/document links; types preserve live progress helpers and previous calendar compatibility. Live files untouched. Browser/mocked API tests pass and changed-file TS overlay check initially passed; final grouping-field check is being rerun before delivery. Actual local DB round trips, PDF, Sheets and added developer Slack override remain outside this change. Screenshots: generated/travel-allowance-layout-desktop.png, mobile.png and entry-modal.png.

- Final verification completed: browser/mocked API suite passed including Save & add another and final review; final TypeScript overlay run reported zero diagnostics for the changed files after entryGroupId support. No live DB/Slack calls or live file edits.

## Session update — 16 December 2026: Correct Petty Cash total colour threshold

- User corrected the earlier below-RM300 red preference. Summary total now uses pettyTotalOverLimit only at total >= PETTY_CASH_REQUEST_LIMIT (RM300), navy below. Exact RM300 remains invalid under the existing below-RM300 policy. Recopy only generated petty-cash-form.tsx and petty-cash.module.css. Extended computed-colour checks for RM0/299.99/300/300.01 and corrected copy guide. Supersedes earlier below-limit colour entry; live files untouched.

## Session update — 16 December 2026: Petty Cash developer Slack

- Read live Petty Cash create/Director approval routes and repository: scheduling already exists, requester records use PETTY_CASH_TOPUP and APPROVE_BY_DIRECTOR. Extended shared generated request-thread.ts assigned-Director mention to that payment type and renamed Slack label to Petty Cash. Development-only override and PV/Invoice/CA behaviors preserved. One-file manual guide generated/PETTY_CASH_SLACK_COPY_FILES.md. Extended mocked Slack regression coverage for PC. No live files, DB or Slack sends changed.

## Session update — 16 December 2026: Petty Cash below-limit total colour

- User explicitly requested red amount below RM300 like CA. Added scoped red #e31843 to Petty Cash request summary total when total < PETTY_CASH_REQUEST_LIMIT; explained that below RM300 is valid for PC and colour is visual only. Kept existing >=RM300 policy rejection. Recopy only petty-cash-form.tsx and petty-cash.module.css from generated copy set. Added computed-colour assertion to isolated preview check. Live files untouched.

## Session update — 16 December 2026: Petty Cash form consistency and per-expense sub-code

- Prepared seven-file manual copy set: generated/PETTY_CASH_PROJECT_SUB_CODE_COPY_FILES.md. Shared A1–A6 projectSubCode lives on each planned-expense row; clears on project change, required by form (including old drafts), API validates supplied values with legacy omission allowed. Reuses full-row draft/payload handling and existing live CREATE/RESUBMIT snapshot readback. Updated form review, shared approver detail and active/completed requester details. Matched PV/Invoice/CA title/section/label/field/summary/button typography, 1480px page width, 1.7fr/0.78fr cards, numbered 1–3 prototype sections and responsive expense grids. Preserved developer directory/previous assignment support and existing live additional project options. Read live routes: both use separate schema.ts; only that schema is copied, not the older generated route.ts, preserving existing Slack scheduling. No migration/repository copy or live file writes. Mocked test generated/tests/petty-cash-sub-code-preview.cjs passed per-row A3/A1 retention, invalid-code rejection/legacy handling, draft restore/review, RM299.99/300 policy, developer Director, typography/card proportions and mobile overflow; screenshots generated/petty-cash-layout-desktop.png and mobile.png. Real DB round trips, PDFs and Slack additions remain outside this session.

## Session update — 16 December 2026: Cash Advance developer Director dropdown

- Replaced generated Cash Advance form's fixed betaAccounts Director filter with existing live useActiveDirectors hook already used by PV/Invoice. Hook includes estuary-developer-director for account.developer sessions and loads normal Directors from people API. Added directory error display. Recopy only generated/src/features/payment-request/components/cash-advance/staff/cash-advance-form.tsx; existing live shared hook is required and was read-only inspected. Extended isolated form test to assert the developer option. Live project untouched.

## Session update — 16 December 2026: Cash Advance developer Slack

- Inspected live create and Director approval routes read-only: both already schedule Slack. Extended generated shared request-thread.ts approver mention to CASH_ADVANCE and included actual APPROVE_BY_DIRECTOR status action. Preserves PV/Invoice behavior, development-only ESTUARY_DEV_SLACK_USER_ID override and ordinary membership mapping. One-file manual copy guide: generated/CASH_ADVANCE_SLACK_COPY_FILES.md. Extended isolated Slack regression check to actual approval action codes for all three workflows; no live edits, DB mutations or Slack sends.

## Session update — 16 December 2026: Cash Advance form consistency and sub-code

- Matched form typography/card proportions to PV/Invoice, four numbered prototype sections and responsive layout. User explicitly confirmed adding shared A1–A6 project sub-code with draft/review/submission handling. Added optional input type, form-required validation, shared API schema refinement (used by create/resubmit), confirmation/approver/record displays. Live repository already snapshots whole input/spreads mapped snapshot, so no migration/repository copy required. Preserved red sidebar and breakdown below RM300; navy/green at RM300+. Fixed account-holder error marker location. Guide: generated/CASH_ADVANCE_PROJECT_SUB_CODE_COPY_FILES.md (10 files plus existing shared constants prerequisite). Mocked browser/validation checks passed for RM0/299.99/300/450.50, draft restore, API validation, numbered sections, typography/proportions and mobile overflow. Live project untouched; no DB/Slack calls. PDF sub-code and Cash Advance developer Slack override are not part of this update.

## Session update — 16 December 2026: Invoice Slack submission and approval

- Inspected live Invoice routes and repository read-only: submission/status/payment scheduling already exists, current initial assignee is Director, Manager is information-only, and approval records REVIEW_BY_DIRECTOR. Extended generated shared request-thread.ts approver mention to Invoice and added that status code. Retains PV behavior and development-only Director Slack override without changing employee mapping. Manual guide: generated/INVOICE_SLACK_COPY_FILES.md. No live files, database or Slack messages changed; isolated mock verification is provided separately.

## Session update — 16 December 2026: Invoice typography matches single PV

- Matched Invoice header/section/number/label/input/help/radio-description/upload/amount-word/summary/checklist/note/button text sizes to current single PV (30px title, 15px section title, 13px fields, 10px labels, 29px summary amount, 12px buttons). Existing card proportions, sub-code logic and blue radio states preserved. Recopy only generated/src/features/payment-request/components/invoice-payment/staff/invoice-payment-form.module.css; live project untouched.

## Session update — 16 December 2026: Restore PV/Invoice card proportions

- Restored single PV and Invoice main/summary desktop proportions to 1.7fr/0.78fr (approximately 69%/31%), following the user's older-size reference. Recopy only each form's CSS; retained new sections/sub-codes, blue Invoice radio states and mobile stacking. Live project untouched.

## Session update — 16 December 2026: Invoice project sub-code and prototype

- Prepared ten copy-ready Invoice files for shared temporary A1–A6 sub-code, project-gated selector, draft capture/restore, form/API validation, review/confirmation/shared and saved details. Existing repository snapshots whole input and spreads it on read, so no repository/schema/migration change needed.
- Matched prototype overview three fields, amount two fields, sections 1–5 and right summary. Radio hover/selected/focus use #2563ff/#eef4ff; navy main actions retained. Kept Director review/Manager information workflow; no extra Manager approval stage. PV Google Sheet deferred.
- Guide generated/INVOICE_PROJECT_SUB_CODE_COPY_FILES.md. Changed-file TypeScript zero diagnostics. Mocked draft/review/amount/API retention/invalid-code and headless Chrome desktop/mobile/blue hover checks passed; screenshots inspected. Live project/DB/Slack untouched; actual submit/readback remains manual after copy.

## Session update — 16 December 2026: Average bulk entry tabs

- Refined entry tabs to 36px minimum height, 12px text and 7px/16px padding per user feedback. Recopy only generated/src/features/payment-voucher/components/staff/bulk/bulk-payment-voucher.module.css.

## Session update — 16 December 2026: Medium bulk entry tabs

- Increased multiple PV Manual Entry / Google Sheet Link tabs to 40px minimum height, 13px text, 9px/20px padding and 4px gap. Recopy only generated/src/features/payment-voucher/components/staff/bulk/bulk-payment-voucher.module.css. Live project untouched.

## Session update — 16 December 2026: Multiple manual PV sub-code/prototype

- Prepared seven manual-copy files reusing existing bulk panel/flow/preview/CSS, both bulk validation/conversion modules and shared creation workspace. Adds A1–A6 per manual voucher, project-first/reset behavior, preview and payload propagation. Earlier single PV shared options/types/API/repository snapshot files remain prerequisites; no migration.
- Matched accordion cards, numbered 1–4 sections, navy actions, integrated method header/tabs, right totals/actions, responsive layout. Retained one line per voucher; no Add line button. Preserved single creation callback and existing Slack/notification calls. Sheet parser/template format unchanged; legacy sheet rows can omit code, manual normalized rows require it.
- Guide generated/PV_BULK_PROJECT_SUB_CODE_COPY_FILES.md. TypeScript overlay zero changed-file diagnostics; both validators/blank/invalid/legacy cases and conversion checked; rendered Chrome desktop/mobile fixture checks passed with readiness counts and no page overflow. Live source/DB/Slack untouched.

## Session update — 16 December 2026: Creation-method hover

- Changed single PV Change creation method hover to navy #203b60 background/border and white text. Recopy only generated/src/features/payment-voucher/components/payment-voucher.module.css. Live project untouched.

## Session update — 16 December 2026: Remove single PV Add line

- Removed the Add line button from the copy-ready single PV form at the user's request. Recopy only generated/src/features/payment-voucher/components/staff/payment-voucher-form.tsx. Existing records/draft line data and sub-code behavior retained; live project untouched.

## Session update — 16 December 2026: Single PV prototype layout refinement

- Prepared four manual-copy UI files: single form, shared PV CSS with scoped single-page overrides, create-flow and create-workspace. Live project untouched. Integrated creation-method button into one header, compact typography/colors/spacing, corrected previous 1/4/3/2 numbering to 1/2/3/4, retained navy actions and responsive rail.
- Sub-code is controlled/project-gated, cleared on project change and restored with drafts. Initial account code now blank rather than preselected. Existing sub-code data/API copy set remains required.
- Guide: generated/PV_SINGLE_PROTOTYPE_LAYOUT_COPY_FILES.md. Headless Chrome fixture desktop/mobile screenshots visually inspected; exact numbering/header/disabled field, desktop columns/navy button and no overflow checks passed. No real DB/Slack mutations.

## Session update — 15 December 2026: Single PV project sub-code

- Prepared ten copy-ready files from the current live project for required single-PV A1–A6 project sub-code, prototype section grouping and scoped navy actions. Live source and database untouched.
- Shared choices live in payment-options.ts. Added optional record/API field for legacy/bulk compatibility, single-form validation and manual-draft capture/restoration, review/details/confirmation display, CREATE/RESUBMIT snapshot storage and readback. No Prisma migration. PDF/export and other payment forms not extended.
- Copy list and manual test checklist: generated/PV_PROJECT_SUB_CODE_COPY_FILES.md. Nine TS/TSX syntax checks and changed-file semantic check passed; rendered form/review and validation checks passed. Real visual/browser, database round-trip and Slack tests remain manual after copying.

## Session update — 15 December 2026: Developer PV Slack manual copy

- Prepared generated/src/lib/slack/request-thread.ts from the user's current live source, with development-only ESTUARY_DEV_SLACK_USER_ID override for PV assigned to estuary-developer-director and missing APPROVE Slack status mapping. Existing DB Slack identities and HTTPS link behavior preserved.
- Copy destinations, prerequisites and manual test in generated/DEVELOPER_PV_SLACK_COPY_FILES.md. Live VS Code project untouched; no Slack sends/database changes. In-app notifications, count alignment and broader workflows remain separate follow-up.

## Session update — 10 December 2026: Details/review dependency and unused-import audit

- Checked 51 detail/review/queue TSX candidates against generated/src and available live/src via TypeScript AST references. All have inbound references; no main details/review file is confirmed unused.
- Targeted ESLint found no unused imports/variables. Application imports and files were left intact; deleting referenced components or fabricating cleanup would be unsafe.
- Added generated/DETAIL_REVIEW_CLEANUP_AUDIT.md with six My Requests entry points, complete caller inventory, conditional legacy queue/list-route retirement candidates and explicit keep guidance. Machine-readable reference/lint evidence is in generated/detail-review-audit.json and generated/detail-review-lint-audit.json.
- Legacy role queues still have generated list-route callers, and retained review pages have old back links. They are NOT unconditional deletion candidates. Existing removed Invoice Director queue/list page remains historical cleanup only; retain its review and individual routes.
- Recommendation: shared status-aware read-only details per payment with separate role action panels; completed presentation reuses details sections. Pre-submission review remains separate. No structural refactor or approval-policy change implemented.
- Existing lint findings: CA staff detail set-state-in-effect and PV modal img advisory, outside unused-import cleanup. No full build/runtime/SQL/Slack verification claimed.

## Session update — 10 December 2026: Details inventory for cleanup planning

- User requested current detail-file map before cleaning changing files. Read-only audit; no application files deleted/renamed.
- Actual MyRequests → MyRequestAction detail entry points: PV payment-voucher/components/payment-voucher-detail.tsx; INV payment-records/components/invoice-payment/invoice-payment-record-detail.tsx; CA payment-records/components/cash-advance/cash-advance-detail.tsx; PC payment-request/components/petty-cash/staff/petty-cash-detail.tsx; CL payment-records/components/claims/claim-record-detail.tsx; TA payment-records/components/travel-allowance/travel-allowance-record-detail.tsx. These contain or select active/completed views; no separate completed-detail file is needed.
- Supporting request information: INV/shared/invoice-payment-review-details.tsx, CA/cash-advance-detail.tsx + shared/cash-advance-review-details.tsx, PC/shared/petty-cash-review-details.tsx, TA/shared/travel-allowance-review-details.tsx, CL/claim-review-shared.tsx. CA staff/cash-advance-staff-detail.tsx is a separate requester edit/reconciliation/view workspace and still imports request-side CashAdvanceDetail.
- Unified Director queue uses PV/INV/CA/PC shared review modals and TA TravelAllowanceReviewModal exported from director/travel-allowance-director-review.tsx. Finance queue uses five type-specific finance review components plus existing PV finance panel. Similar names do not establish dead code.
- Styling dependencies: Invoice record CSS is reused by CA/PC/CL/TA; PV review-modal CSS reused by shared details; CA request CSS is reused by PV single-submit confirmation; shared my-request-action CSS controls overlays/loading. Keep dependency styles, even if an old list screen was removed.
- Only earlier explicitly retired historical Payment Records overview and Invoice Director queue are confirmed removed. Further Manager/Director legacy route cleanup must be checked against user's actual live route tree; generated source still contains some legacy pages. User's multi-role workflow settings and Finance-staff separation remain deferred, with form sub-code prototype expected next.

## Session update — 10 December 2026: Read-only requester-role workflow audit

- User will provide new meeting feedback later; requested current workflows for Staff/Manager/Director/Finance now. Audited routing/restrictions rather than applying new business changes.
- PV: active STAFF/MANAGER/FINANCE_ADMIN membership allowed; Director-only membership blocked by requirePaymentVoucherRequesterMembership despite Director menu currently exposing PV. All permitted requester roles route assigned Director → Finance processing → Director bank approval → Finance proof/PV generation → requester delivery → recipient signature → requester confirmation → Finance archive/completion. Manager preview/info only.
- Invoice: common creation path for all requester roles; assigned Director first, Manager info, Finance processing → Director bank approval → proof/complete. No requester-role skip implemented.
- CA: common active-member creation path for all four roles, requester signature + assigned Director signature, Manager optional acknowledgement only. Finance processing → bank approval → proof → requester reconciliation → Finance verification/complete. Payment24 elapsed hours, reconcile/Finance finish30calendar days from payment. Returned-request resubmit still requires STAFF role, which is inconsistent for non-STAFF-only requesters.
- Claims all six subtypes: all requester roles direct to active Finance with Manager info, then processed payment → assigned Director bank approval via existing Slack → proof → complete. No initial Director request approval. Explicitly rejects requester=bank Director. Finance requester not required to use a different Finance processor.
- PC: staff/manager → Director approval → Finance; Director requester → Finance without initial approval; Finance requester picks a separate previewer (Manager/Director/another Finance) while state starts PENDING_FINANCE_PAYMENT assigned to requester. Existing preview step is not checked as a prerequisite by verifyPettyCashByFinanceInDatabase. Afterwards bank approval → proof/release → requester reconciliation → Finance verify/reconciled. Form's bank Director defaults to Director requester's own ID, or Finance requester's own ID unless reviewer is Director; missing/own bank reviewer is a role-specific gap, not a verified clean route. Proof24elapsed fromsubmit; recon24elapsed afterpaid.
- TA agreed requester rule: eligible Manager/project Manager on behalf of staff only. Navigation removed ordinary Staff/Director/Finance creation, with STAFF project-manager capability exception. Legacy form still has staff mode and allows Directors in manager mode; backend initial route always assigned Director, so restriction is not consistently enforced. Then Finance processing → bank approval → proof/complete; target1calendar day before earliest travel date.
- No general Director self-approval or Finance-own-request segregation enforcement established across all modules (Claims has explicit different-bank-Director check). Keep these as current-code gaps for feedback/audit; do not claim all24role paths fully verified or silently fix them during a workflow-list request. No application source changed.

## Session update — 9 December 2026: Travel Allowance confirmation standardisation

- User requested TA confirmation match other payments using existing files. Primary action now View in My Requests → /beta/payment-records?scope=mine; secondary Create another Travel Allowance retained. Fixed callback in travel-allowance-form.tsx to navigate freshly to /beta/payment-requests/travel-allowance/new for normal/amended/draft-origin requests rather than going to old records or reloading a stale draft URL.
- Existing confirmation CSS retains success/reference/status/summary card and matching white/navy actions. Timeline now uses a single horizontal auto-column row with scroll on narrow screens, replacing fixed 5/6/7-column/mobile vertical overrides. Compatibility non-Manager requester information-only step uses pale-blue i marker; Manager-request path still begins with Director approval and does not add an unnecessary Manager step.
- Calendar target still one calendar day before earliest travel date, including weekends/holidays. No backend, policy, role authorization, database or SQL changes.
- Recopy THREE existing files under generated/src/features/payment-request/components/travel-allowance/staff/: travel-allowance-confirmation.tsx, travel-allowance-confirmation.module.css and travel-allowance-form.tsx.
- Verification: rendered Manager/compatibility confirmation actions and calendar wording; existing TA completed multi-date rendering; focused TypeScript/ESLint/format checks. Real browser/live DB remains user-side after manual copy.

## Session update — 9 December 2026: Petty Cash information marker matches other confirmations

- User requested PC Manager-notified i match Invoice/CA/Claims. Existing petty-cash-confirmation.tsx already renders informational/i; kept it intact. Matched CSS to 13px/700 dark i on pale-blue circle, with green incoming connector.
- Recopy petty-cash.module.css; include existing latest staff/petty-cash-confirmation.tsx in user copy list so an older local complete/number implementation is replaced. Only CSS changed in this turn. No workflow/backend/SQL changes. Format and existing role-aware confirmation regression checked.

## Session update — 9 December 2026: Claims Manager-notified i marker

- User requested Claims confirmation Manager-notified marker match Invoice/CA. Informational WorkflowStep now renders i instead of a stage number; pale-blue circle/dark i matches those confirmations. Removed redundant Info pill after the label; green connector and existing informational description retained.
- Recopy only generated/src/features/payment-request/components/claims/claim-confirmation.tsx and sibling claim-confirmation.module.css. Existing draft/active/returned/complete markers unchanged; no claim subtype/workflow/backend/SQL changes. Formatting and existing confirmation/render regressions checked.

## Session update — 9 December 2026: CA Manager information marker and budget-banner spacing

- User requested Cash Advance confirmation Manager notified step use the same pale-blue i marker as Invoice, preserving optional acknowledgement. Changed only its complete/2 marker to informational/i; original optional-acknowledgement/no-block copy remains.
- Existing shared CA informational-step CSS now has pale-blue fill/border, dark i/title and green incoming connector. Added scoped .cashAdvanceForm > * + .cashAdvanceLayout margin-top:20px so a preceding budget/error/return banner has space before both form cards. No extra empty gap when layout is first actual child.
- Recopy TWO files: generated/src/features/payment-request/components/cash-advance/staff/cash-advance-confirmation.tsx and generated/src/features/payment-request/components/cash-advance/cash-advance.module.css. No form TSX, record CSS, optional-signature API or workflow/timing change. Shared CA confirmation CSS also remains used by PV.
- TSX/CSS formatting and existing rendered/routing/optional-acknowledgement regressions checked; live visual browser check remains user-side.

## Session update — 9 December 2026: Invoice Manager-notified information marker

- User requested Invoice confirmation Manager step match the pale-blue i marker example. Changed only that WorkflowStep from complete/2 to informational/i; Manager name and for-information copy retained. Added informational state typing/CSS with pale-blue circle, dark blue i/title and existing green connector. Director active step and workflow/backend unchanged.
- Recopy TWO existing files: generated/src/features/payment-request/components/invoice-payment/staff/invoice-payment-confirmation.tsx and sibling invoice-payment-confirmation.module.css. Render/format checks passed. No SQL/deletion needed.

## Session update — 9 December 2026: Petty Cash confirmation and notified Manager fixes

- User requested PC confirmation standardisation plus Director appearing in Manager dropdown and submission blocked by org-wide MANAGER role check.
- Existing PettyCashConfirmation keeps its standard success/reference/status/summary card and role-aware workflow. Footer now secondary Create another Petty Cash and primary View in My Requests (/beta/payment-records?scope=mine). Manager informational step has i marker, no approval. Proof stage labelled Transaction proof uploaded rather than falsely closing before reconciliation. Existing PC CSS now uses horizontal auto columns/scroll at smaller widths and scoped Invoice-like footer button styles; no new production file.
- Form Manager options explicitly exclude Directors even when they have project-manager capability; active STAFF project Managers such as Nadia remain eligible. Restored ineligible staff Manager selections are rejected at review/submit. Field labelled Manager (notified). Create-another returns fresh requests to FORM/reset error/date/entries; amendment/draft initialRecord paths navigate to new so an old record cannot be resubmitted accidentally.
- Backend prepareRouting now validates active same-org membership for the staff request's informational Manager instead of org-wide MANAGER role. Shared create/resubmit path fixed. Requester role checks, Director/Finance action authority and separate Finance requester reviewer branch unchanged. No Manager approval step added; staff/manager still route to Director and other requester paths retain existing stages.
- Copy FOUR files: generated/src/data/payment-requests/petty-cash/prisma-repository.ts; generated/src/features/payment-request/components/petty-cash/staff/petty-cash-form.tsx; sibling petty-cash-confirmation.tsx; generated/src/features/payment-request/components/petty-cash/petty-cash.module.css. No SQL/seed/deletion required.
- Regression checks: Nadia STAFF-level submit/resubmit creates Director-only step; inactive recipient rejected; Manager dropdown excludes Director; confirmation all four requester roles; existing 35 calendar/bank guards and PC completed exact/under/overspend rendering. Focused TypeScript, targeted ESLint and formatting verification. Live browser/DB/Slack remains manual follow-up.

## Session update — 9 December 2026: Single PV post-submit confirmation standardised

- User requested single Payment Voucher form submission show a confirmation card like Invoice/CA/Claims rather than the full detail/action page with a success strip.
- Reused existing generated/src/features/payment-voucher/components/payment-voucher-detail.tsx: its requester-only standalone submitted=true landing view now renders PaymentVoucherSubmissionConfirmation (helper in the same file) when the actual saved voucher status is PENDING_DIRECTOR_APPROVAL. Successful draft submission also uses this view after canonical record refresh. Ordinary detail links, embedded overlays, other users and later workflow states retain existing detail UI. Removed old post-submit success strip.
- Standard layout reuses existing payment-request/components/cash-advance/cash-advance.module.css confirmation classes: centered success/reference-copy/status, four-column amount/recipient/division/next-reviewer summary, horizontal 10-stage PV lifecycle, Create another Payment Voucher and primary View in My Requests. Manager is information-only; Finance payment/bank approval precede PV generation, external signature, requester return, archive/complete. Payment-proof 24 elapsed-hour note preserved.
- Manual copy: ONLY updated features/payment-voucher/components/payment-voucher-detail.tsx. Keep the existing latest Cash Advance shared CSS file available (already updated in earlier session); no new production file/folder, API route or migration. Existing create-flow redirects/API, bulk/manual-multiple/Google-Sheets confirmations and backend unchanged.
- Cleared an existing no-img lint warning in the same file by rendering blob proof images through the already-imported Next Image (unoptimized), retaining full-width/auto-height preview.
- Regression renders actual main component with requester submitted marker, checks single confirmation header/actions and every CSS class; checks embedded details, normal own-request details, Director view and existing completed detail/loading still work. Focused TypeScript and targeted ESLint verified. Live browser/DB remains user-side verification after copying.

## Session update — 9 December 2026: CA details badge alignment CSS

- User supplied active CA details header screenshot with CA text at the top-left/grey instead of centered white. Both active and completed headers combine shared Invoice completedType and local caType, which previously only provided background colour.
- Made local .caType.caType define the full standard badge: 48px fixed non-shrinking square, 12px radius, inline-flex horizontal/vertical centering, white 12px bold text and reset margin/padding/line-height. Specific local class avoids inherited/shared span rules controlling its text layout. No shared Invoice CSS or workflow changes.
- Recopy only generated/src/features/payment-records/components/cash-advance/cash-advance-records.module.css (records CSS, not payment-request/cash-advance.module.css). Used by active and completed CA headers. CSS formatting/parse and existing completed CA render checks performed; no live-browser screenshot verification available in this scaffold.

## Session update — 9 December 2026: Claims confirmation footer matches CA/Invoice

- User requested the same confirmation actions as CA/Invoice. Kept secondary Create another Claim and existing callback; primary action now says View in My Requests and links to /beta/payment-records?scope=mine for submitted/draft states. Updated nearby tracking/draft copy to My Requests.
- Recopy only generated/src/features/payment-request/components/claims/claim-confirmation.tsx. Type-specific claim content, workflow, CSS and backend remain unchanged. TSX syntax/link and formatting checks passed. No SQL or deletion needed.

## Session update — 9 December 2026: Fixed Claims submission Manager membership blocker

- User provided actual failed Claims submit screenshot: "The selected user is not an active MANAGER." This is a real validation regression, separate from the earlier EXPENSE_CLAIM grouping-key concern.
- Claims create/update-draft submit paths still required org-wide MANAGER on the notified recipient. Both now require active same-organisation membership for primary/additional notified Manager IDs, preserving STAFF-level project Managers (including Nadia). Requester membership and Director bank reviewer/Finance authority checks remain; no Manager approve/reject action enabled.
- Fixed review/header/what-happens-next wording in claim-form.tsx: submits directly to Finance, Manager info only, Director payment approval via existing Slack. All six claim categories and type-specific content remain.
- Recopy TWO application files: generated/src/data/payment-requests/claims/prisma-repository.ts and generated/src/features/payment-request/components/claims/claim-form.tsx. No SQL migration or seed execution needed. Existing recipient membership must still be active in the live organisation.
- Expanded mocked regressions verify all six claim types create and submit-draft/resubmit with STAFF-only Nadia, distinct DB subtype/snapshot, Finance initial state/assignee; inactive/wrong-org recipient rejected. Targeted ESLint and focused TypeScript verified. Real live submission/Slack remains user testing after manual copy.

## Session update — 9 December 2026: PaymentRecordActionCard usage audit

- User questioned whether payment-record-action-card is obsolete after unified My Requests. Actual import audit: still used inside active detail views for PV, Invoice, TA, CA, PC and Claims. MyRequests → MyRequestAction → each detail view can reach it.
- Component displays a Director/Finance next-action link to existing unified Pending Approvals/Pending Processing, subject to role/status. Manager actions are disabled; ordinary requester view returns null. It is separate from the unified table and shared MyRequestAction overlay wrapper.
- No application source deleted/changed in this audit. Removing the card itself requires first removing its six imports/JSX consumers and reviewing action access, then deleting TSX/CSS together. Do not claim it is unused or advise standalone deletion based only on retirement of the old records overview.

## Session update — 9 December 2026: Resolved Claims grouping-key confusion

- User clarified concern was EXPENSE_CLAIM in prisma-dashboard-repository/sidebar-action-counts, not a reported broken form. Verified dashboard supportedTypes/claimTypes include all six DB claim types; normalizedType groups those into legacy dashboard key EXPENSE_CLAIM, labelled Claims. Sidebar consumes normalized summary records and increments that group only when role/status action rules apply.
- Original claimType/DB subtype remains intact for forms, validation, receipts and templates. Grouping is for navigation/counts, not replacing every Claim with Expense subtype. No application source change or migration is required for this identifier concern. Earlier request for exact live location is resolved by this clarification; no actual lost subtype demonstrated.

## Session update — 9 December 2026: Claims legacy-name concern, exact live location pending

- User reported seeing Expense Claims and believes latest multi-type Claims was replaced. Asked asynchronously for the exact filename/screen; no reply available yet. Do not assume live implementation is correct or replace user files based only on the umbrella name.
- Generated-source audit confirms ClaimType/API/form retain EXPENSE, INTERNET_COMMUTE, MEDICAL, MILEAGE, PD, TECH. Repository maps each to its own PaymentType and stores original claimType; list/get/policy query all six. PDF template, confirmation and completed details use claimTypeDetails. No legacy expense-claims folder/import found in generated application source.
- EXPENSE_CLAIM still exists legitimately as Expense subtype DB enum, shared CL sequence partition, generic dashboard category and notification entity key. Generic dashboard label maps it to Claims. These identifiers alone do not show a legacy form is being used; do not rename DB enums or apply migration to address an unidentified display issue.
- Added/passed regression for all six create inputs preserving distinct DB payment type and snapshot while routing directly to Finance. Existing completed-detail render checks pass all six. These are mocked/generated tests, not proof about user's live screen.
- No application file changed in this audit; only regression coverage and handoff updated. Exact reported live screen/file still needed to locate/fix user-visible regression. Claims flow remains Manager info → Finance → Director payment approval via existing Slack → proof → completed.

## Session update — 9 December 2026: Cash Advance confirmation footer matches Invoice

- User requested the Invoice footer pattern for CA: secondary Create another Cash Advance followed by primary View in My Requests. Replaced Track request and promoted My Requests to primary; existing CA shared button styles reused.
- Create-another performs fresh navigation to /beta/payment-requests/cash-advance/new so the same-path form cannot retain its submitted confirmation state or amendment initialRecord. My Requests uses /beta/payment-records?scope=mine.
- Recopy only generated/src/features/payment-request/components/cash-advance/staff/cash-advance-confirmation.tsx. No workflow/backend/SQL change. TSX formatting/syntax and existing rendered confirmation regression checked.

## Session update — 9 December 2026: Invoice file-connection explanation

- User requested a map explaining review/details roles. Traced actual imports: staff invoice-payment-form mounts staff review before submit and confirmation after API save; it invokes submission notification. API client → Next API routes → Invoice Prisma repository.
- Unified DirectorPendingApprovals mounts shared InvoicePaymentReviewModal, which mounts InvoicePaymentReviewDetails and InvoicePaymentTracker; parent owns Director callbacks. Standalone invoice-payment-director-review is a separate deep-link review screen with its own detail rendering/API actions and shared tracker; it is not the modal's parent.
- FinancePendingProcessing mounts InvoicePaymentFinanceReview; it uses shared review details/tracker. MyRequests → MyRequestAction → InvoicePaymentRecordDetail handles active/completed viewing. Manager review now wraps the same record-detail component read-only.
- InvoicePaymentRecords remains an older Invoice-only list used by app/beta/payment-records/invoice-payments/page.tsx. It is separate from MyRequests and remains referenced; do not delete it as part of Director queue retirement. Removed Director queue stays removed.
- Audit noticed stale Manager-approval wording in staff/invoice-payment-review.tsx despite current Director routing; record as follow-up copy cleanup. No application code changed in this explanation-only turn.

## Session update — 9 December 2026: User clarification — per-payment Director list routes already absent

- User confirmed live approval lists are already unified, and the per-payment Invoice Director list page.tsx no longer exists (only [requestId] and bulk remain). This supersedes the redirect-page copy instruction in the preceding session.
- Removed the generated Invoice Director list redirect page to match actual live structure. Do not recreate it. Retain [requestId]/page.tsx because it mounts InvoicePaymentDirectorReview; preserve bulk routes. No live file deletion performed.
- For this change, user copies ONLY generated/src/features/payment-request/components/invoice-payment/director/invoice-payment-director-review.tsx, whose two back links now target /beta/director/pending-approvals?type=INV. Old invoice-payment-director-queue.tsx can be deleted if it still exists. Shared review CSS stays.
- Checked no remaining generated source links to the retired Invoice Director list URL. Removed its path from local focused compile/copy manifests; old general session counts are historical. Unified DirectorPendingApprovals continues to use InvoicePaymentReviewModal, separate from the retained standalone deep-link review.

## Session update — 9 December 2026: Retired old Invoice Director queue safely

- User authorised legacy Invoice Director list retirement. src/app/beta/director/payment-requests/invoice-payments/page.tsx now server-redirects to /beta/director/pending-approvals?type=INV; existing Pending Approvals reads type=INV and opens its Invoice tab.
- Updated both normal and StatePage back links in invoice-payment-director-review.tsx to the same unified queue, labelled Back to Pending Approvals. Standalone [requestId] review route, decision actions and shared CSS remain.
- Deleted generated/src/features/payment-request/components/invoice-payment/director/invoice-payment-director-queue.tsx only. User should copy the two changed files first, then manually delete the same queue component in live src. Keep invoice-payment-director-review.tsx, invoice-payment-director.module.css and the legacy list page.tsx (redirect compatibility).
- Dependency search shows no remaining application import of the retired component. Focused redirect/back-link verification, TypeScript and targeted ESLint. No SQL, payment data deletion or Slack changes.

## Session update — 9 December 2026: Invoice Director queue usage audit

- User questioned whether invoice-payment-director-queue.tsx is obsolete. Audit: it is the legacy type-specific list, still imported by app/beta/director/payment-requests/invoice-payments/page.tsx; the standalone invoice-payment-director-review.tsx still links back there (two links).
- Current unified Director Pending Approvals opens shared InvoicePaymentReviewModal, so it does not need the old list component. The standalone review is for one request, not a queue replacement.
- No source files deleted or routing changed in this audit. Safe future retirement: redirect the legacy list route to /beta/director/pending-approvals?type=INV, update both standalone review back links, then remove only invoice-payment-director-queue.tsx. Keep the review component and its shared invoice-payment-director.module.css (still imported by review). Manual ownership remains with user.

## Session update — 9 December 2026: Invoice confirmation View in My Requests

- User requested confirmation-button standardisation, starting with Invoice only. Invoice confirmation primary link now says View in My Requests and targets /beta/payment-records?scope=mine, matching Cash Advance and the updated root route.
- Recopy only generated/src/features/payment-request/components/invoice-payment/staff/invoice-payment-confirmation.tsx. Create-another button, workflow, styles and backend remain unchanged. Other payment confirmations remain follow-on work, not modified in this step.
- Verified link text/target and TSX formatting. No SQL or deletion required.

## Session update — 9 December 2026: Retired historical Payment Records overview

- User authorised default /beta/payment-records route to My Requests and safe retirement of the old overview. page.tsx now renders MyRequests unconditionally, without a scope branch or import of PaymentRecords. Existing scope=mine and other query parameters still reach MyRequests; nested payment detail/list routes remain.
- Deleted only generated/src/app/beta/payment-records/payment-records.tsx (old Historical records screen). In live VS Code: first replace src/app/beta/payment-records/page.tsx, then delete src/app/beta/payment-records/payment-records.tsx. Do not delete the route folder/page.tsx, my-requests.tsx, unified-payment-records.module.css, nested routes or shared feature detail/download components; My Requests still uses them.
- Dependency search found page.tsx as the only application importer of the removed component. Generated root payment-records-page.tsx is a route re-export, not the obsolete screen, and remains usable. No automated copy to live project, migration or data deletion performed.
- Source/dependency and focused TypeScript/ESLint verification; live Next.js/browser remains external to this manual workspace.

## Session update — 9 December 2026: Cash Advance confirmation My Requests link

- User requested View in My Requests instead of View Payment Records. Confirmation secondary button now goes to /beta/payment-records?scope=mine, matching existing My Requests navigation.
- Recopy only generated/src/features/payment-request/components/cash-advance/staff/cash-advance-confirmation.tsx.
- User also asked which old historical-page file to delete. Nothing deleted: src/app/beta/payment-records/page.tsx still imports PaymentRecords from ./payment-records and routes scope=mine to MyRequests; removing the route or component now would break references. The historical screen is src/app/beta/payment-records/payment-records.tsx, not the shared details/components folder. Full retirement requires separately changing route imports/default and old incoming links; no safe standalone deletion claimed here.
- Checked destination against sidebar/page route and rendered confirmation. No workflow/data/SQL changes.

## Session update — 9 December 2026: Cash Advance confirmation timeline one row

- User requested all eight confirmation workflow steps on one line instead of Completed wrapping onto a second row. Existing CSS hardcoded seven columns.
- confirmationWorkflow now uses automatic horizontal grid columns (minimum 128px, equal flexible width), with horizontal scrolling when space is insufficient. Removed mobile vertical-step overrides so all steps remain on one row at smaller widths. Other mobile summary/action styles remain.
- Recopy only generated/src/features/payment-request/components/cash-advance/cash-advance.module.css. CSS-only; no workflow, API, timing or SQL changes. CSS parsed and selectors checked; no live browser/runtime exists in this scaffold.

## Session update — 9 December 2026: Cash Advance Manager dropdown excludes Directors

- User identified Amir Iskandar (Director) in the Manager selector. Its project-Manager capability predicate previously also admitted Director accounts assigned to programmes.
- Cash Advance form now explicitly excludes Director-role accounts from Manager options, while retaining Nadia/STAFF project Managers and Manager-role accounts. Director dropdown remains unchanged. Restored drafts/initial records selecting an ineligible Manager now require a valid choice at review/submit rather than silently retaining Amir.
- Recopy only generated/src/features/payment-request/components/cash-advance/staff/cash-advance-form.tsx. No database/seed/SQL changes. Predicate regression checks Nadia included and Amir excluded even with project-Manager capability; targeted lint/TypeScript verification performed.

## Session update — 9 December 2026: Cash Advance informational Manager membership correction

- User reported Nadia Hassan rejected at submission with "not an active MANAGER", despite being the selected Manager. Form supports project Managers whose organisation membership may remain STAFF; earlier Cash Advance server validation incorrectly required org-wide MANAGER role for an informational recipient.
- Submit/resubmit now validate the notified recipient's active org membership. Optional acknowledgement additionally checks exact assigned recipient and their owned active signature; no org-wide Manager role required for that information-only signature. Director/Finance role checks and blocked Manager approve/reject endpoints remain unchanged. No hardcoded Nadia bypass, seed execution or SQL migration.
- Corrected staff review wording from forwarding to Manager to sending to Director, with Manager notification/optional acknowledgement clearly labelled.
- Recopy TWO application files: generated/src/data/payment-requests/cash-advance/prisma-cash-advance-repository.ts and generated/src/features/payment-request/components/cash-advance/staff/cash-advance-review.tsx. Full optional-ack copy manifest/guide now includes 16 files; the previous 15 remain applicable.
- Regression verifies active STAFF-only Nadia can be notified and sign optionally, without Manager org-role lookup or state change. Existing unauthorized/inactive/signature and required-approval regressions pass. Focused TypeScript/ESLint checked. Live DB status was not queried or changed; if her membership itself is inactive/missing, live-project owner must correct that data.

## Session update — 9 December 2026: Cash Advance Manager signature is optional acknowledgement

- User authorised optional Manager acknowledgement for CA, never a required approval/signature or workflow gate. Added a dedicated manager-acknowledge API and shared acknowledgement panel shown to the notified Manager in active record details. Existing manager review deep link reaches this record view. Completed records stay locked.
- Dedicated ACKNOWLEDGE_BY_MANAGER transition stores signature evidence with unchanged from/to state; no submission/assignee/approval/timing mutation. Serializable transaction; retry is idempotent per CREATE/RESUBMIT revision. Assigned active Manager and owned active signature required only if they choose to sign. New optional fields do not reuse managerApprovedAt or fabricate historical approval.
- Details, two-required-signature count, progress, notification, confirmation and PDF signature loading distinguish optional acknowledgement. Existing Manager PDF slot used; no static template edit. Unsigned Manager does not block Director approval, Finance processing, proof/reconciliation or completion. Director/requester signatures stay required.
- Manual-copy set: `generated/CASH_ADVANCE_OPTIONAL_ACKNOWLEDGEMENT_COPY_FILES.md` lists 15 application files, including two NEW files (API route and UI panel). Same live src paths. No SQL migration; user manually copies. Prior Claims Finance-first amendment remains current.
- Verification: focused TypeScript/ESLint, expanded routing/acknowledgement regressions (role/signature/closed/idempotency/revision/no-state-mutation), Finance payment/final completion without Manager signature, existing calendar/bank and completed CA render checks. Real DB/browser/concurrency/Slack remain live-project checks, not performed in this scaffold.

## Session update — 8 December 2026: Claims amendment — Finance first, Director payment approval only

- User corrected Claims specifically: Requester → Manager info → Finance processing → Director payment approval via existing Slack → Finance proof upload → Completed. This supersedes the Claims initial-Director-approval implementation described below. Invoice/CA keep their initial Director approval.
- New/resubmitted Claims go directly to active Finance, with no request approval steps. Existing Manager/Director-held Claims are mapped to Finance work and can be processed there; already processed/completed evidence is preserved. Old Director request decision endpoints reject use; existing bank approval/return and proof/complete guards remain.
- Updated submission notifications, confirmation and detail progress, bank-Director selector copy, dashboard projections, Director request queue/counts and shared record actions. Claims run now anchors to submission (15th/30th calendar runs); old Manager/Director approvals cannot shift it. Explicit Finance-selected run remains fixed.
- Copy the 12 related application files in `generated/CLAIMS_FINANCE_FIRST_COPY_FILES.md`; same-path generated/src → live src. No SQL migration. Do not copy scripts/tests as production files. Prior CA/Invoice files remain required from their earlier guide.
- Checks: focused TypeScript, targeted ESLint, routing/new/resubmit/legacy/bank endpoint and role UI regressions, 35 calendar timing guards, completed details for all six Claims categories. Live database/browser/Slack testing remains pending; existing Afiq integration was reused, not replaced.

## Session update — 8 December 2026: Meeting decision — Managers notified only, no approval

- User confirmed that Managers only receive information for every payment; the remaining workflow changes are Cash Advance, Invoice and Claims. This supersedes earlier Manager-approval/Director-info descriptions for Invoice/Claims and Manager-signature requirements for CA.
- New and resubmitted requests go directly to an active assigned Director approval step. Director approval sends Invoice/CA to their existing Finance processing stage and Claims to Finance verification. Bank approval, proof upload/close and CA reconciliation remain.
- Manager approve/return APIs for the three types (and old CA preview-as-approval endpoint) now reject decisions. Manager deep links are read-only record views; shared modals show information only. Manager pending approval counts/menu/panel removed, while requester corrections/reconciliation remain. All types appear as Manager-notified activity.
- Current legacy Manager-held rows with assigned Director can be approved/returned by that Director without resubmission. Old Claims create a missing Director step when decided. Records already beyond request approval remain in place, preserving historical evidence/timestamps; no automatic approval or mass DB migration.
- Invoice/CA/Claims submission notifications now go to Director for action and Manager for information. Director single/bulk queue actions notify Finance/requester. Claims supports multiple informational Manager IDs. Dashboard scopes include snapshot recipients even though those people no longer own approval steps.
- Claims form now has an editable Approving Director selector, persisted in drafts and validated; Manager is labelled notified. Existing API/schema field names are retained for compatibility.
- Confirmation pages, progress trackers, record detail actions, role navigation, Manager activity copy and status filters updated. CA requires only requester and Director signatures in the request review UI; old stored Manager evidence remains historical.
- Copy the full related set in `generated/MANAGER_INFORMATION_WORKFLOW_COPY_FILES.md` (44 application files; consult the guide for exact copy destinations). Root `generated/invoice-payment-notifications.ts` goes to live `src/features/payment-request/notifications/invoice-payment-notifications.ts`. User copies manually; no schema SQL/migration needed.
- Verification: targeted TypeScript/ESLint and repository/rendered regression checks, with existing calendar/bank/completed-details regressions. No live database/role/browser or Slack run performed. After copying, verify new submit, Manager information-only view, Director approve/return (single/bulk), resubmit, Finance stage and notifications for all three types. An old row lacking any Director assignment requires owner correction; never guess the approver.

## Session update — 8 December 2026: Director sidebar TA creation link removed

- Director Payment Request menu no longer includes Travel Allowance creation. Existing Manager and staff-with-project-manager-capability request links retained; Director Pending Approvals/Team Records access retained.
- Recopy only generated/src/app/beta/role-sidebar.tsx. Sidebar-only correction; no role/workflow/database migration changes. Navigation configuration checked for Director exclusion and Manager inclusion.

## Session update — 8 December 2026: Current handoff and next start point

### Workspace and ownership

- Work in `C:/Users/hp/code/Estuary/generated/src`; it is copy-ready source mirroring a separate live Next.js app. This scaffold has no independent runtime, package manifest or Git metadata. Baseline setup/branch/infrastructure statements above are historical context, not confirmation of current scaffold capabilities.
- User manually copies files into VS Code. Never overwrite the separate live project or apply migrations on their behalf. Update existing production files; avoid new production folders for these interface changes.

### Latest completed work — SQL Entry Tracker

- One master pending queue for PV, Invoice, TA, CA, PC and Claims; actual purposes/details displayed, oldest paid date first. Search, payment type and paid month filters; shared pagination; page select-all and in-card selection footer.
- User confirmed SQL reference numbers are unnecessary: this feature is only a manual tracker. Single Done and bulk Mark as done save directly with the current Kuala Lumpur recording date, without reference-entry modals. Existing references/notes survive; blank references store null. Finance membership and organization checks remain.
- Dismissible success message follows saved responses only. Bulk partial failure reports successful/failed counts, removes saved rows and keeps failed rows selected for retry.
- Done buttons: white background/green text, green background/white text on hover. Final Action heading and buttons are centered within the same 112px action column; 12px left/32px right cell padding retains the leftward inset. This final CSS supersedes earlier right-alignment instructions.

### Manual copy files for the SQL tracker

- `generated/src/features/sql-entry-tracker/sql-entry-tracker.tsx` → matching live `src/features/sql-entry-tracker/sql-entry-tracker.tsx`
- `generated/src/features/sql-entry-tracker/sql-entry-tracker.module.css` → matching live CSS path (latest action alignment included)
- `generated/src/data/sql-entry-tracker/prisma-repository.ts` → matching live repository path; required alongside UI to permit no-reference saves
- Guide: `generated/SQL_ENTRY_TRACKER_COPY_FILES.md`. Existing pagination files/public icon reused. No new database migration; existing tracking table/API still required. This does not perform entries in an external accounting system.

### Earlier work to retain

- Completed details for PV/Invoice/CA/PC/Claims/TA use consistent header/body/document typography and public icons. Claims and TA use 24px white checks centered in 48px blue tiles. Missing historical timestamps are identified rather than fabricated.
- Active Invoice, CA, PC and Claims details have consistent full-width headers and top-right Close. Embedded CA progress was restored. Dedicated PC requester reconciliation form retained.
- Active and completed TA tables now share employee grouping: comma-separated dates, summed meals/special allowances/totals, employee-ID identity, and retained daily detail. Latest TA grouping recopy needs only its record-detail TSX and records CSS.
- Calendar policy remains: PV/INV/PC submission-to-proof 24 elapsed hours; CA payment within 24 elapsed hours and reconciliation/Finance verification within 30 calendar days from payment; PC requester reconciliation 24 elapsed hours after cash release; Claims 15th/30th at 17:00 MYT (February month-end); TA one calendar day before earliest travel at 17:00 MYT. Weekends/public holidays count. No holiday-table migration needed for current timing.
- Afiq already implemented the Slack integration. User lacks bot authorization to test it and has informed Afiq; do not claim a live Slack test passed or replace that integration.

### Verification and remaining work

- SQL tracker focused TypeScript and targeted ESLint passed; interaction regression covers single completion, partial bulk success/failure selection, purpose search, calendar age and repository optional reference/Finance access. Selected-state desktop fixture visually inspected. Final column alignment was checked in source; no new runtime test was needed for that CSS-only change.
- Recent TA/Claims/payment detail focused checks are recorded in the individual session entries and copy guides below. No full live-app lint/build/database/role/browser integration test has run in this scaffold.
- Next: use the latest generated files when providing copy links; await the user's next interface request. After copying, live Finance session should verify queue loading, single Done, bulk Done/partial failure, current-month count and pagination. Document preview/download and real PDF generation still require live checking after their respective manual copies.

## Session update — 8 December 2026: SQL Action heading/button alignment

- Centered the Action heading and Done buttons within the same 112px action column, retaining the 32px right inset. Recopy only sql-entry-tracker.module.css.

## Session update — 8 December 2026: SQL tracker action column inset

- Increased final table column right padding from 12px to 32px, moving the Action heading and Done buttons 20px left together. Only SQL tracker CSS needs recopying; no behavior or database changes.

## Session update — 8 December 2026: SQL Entry Tracker prototype redesign

- Reworked existing SQL tracker TSX/CSS into one master pending queue across all six types. Header waiting count/amount and current MYT month recorded count, search/reference/requester/purpose, payment-type and paid-month filters, oldest-first table, existing ListPagination import, page select-all and in-card bulk footer.
- User explicitly confirmed SQL references are unnecessary: tracker only. Done saves directly without reference/status modals. Existing backend validation requiring reference removed; omitted references store null, existing references/notes retained. Finance membership and same-organization submission check still enforced; recording date remains required. No migration or external SQL-system integration added.
- White/green Done button, green/white hover; success message only after saved response. Bulk allSettled applies successes and reports partial failures; failed rows stay pending and selected for retry. Dismissible message, empty/loading/error states.
- Purpose is mapped from each payment's actual purpose/details/reason, not programme/project. Existing programme data still searchable. PC RECONCILED records are eligible alongside legacy PAID; other payment completion eligibility preserved.
- Copy three application files: features/sql-entry-tracker/sql-entry-tracker.tsx, its CSS, data/sql-entry-tracker/prisma-repository.ts. Copy guide generated/SQL_ENTRY_TRACKER_COPY_FILES.md. Existing pagination files and public sql-entry-tracker-tile.png required (already in prior source).
- Verified focused TypeScript, targeted ESLint with zero findings, hook-state interaction checks for direct single completion, mixed-success bulk persistence/retry selection, purpose search/calendar age and backend optional-reference/Finance access. Static selected-state desktop fixture inspected. Actual database persistence/live sessions require testing after manual copy.

## Session update — 8 December 2026: TA employee dates grouped in active and completed tables

- Both active and completed TA tables now use the same employee-grouped renderer in the existing record-detail file. Each employee appears once, dates are comma-separated and sorted, meal counts/special amounts/line totals summed. Different IDs with matching display names remain separate; no lines or differing reasons/projects are discarded.
- Date cell wraps comma-separated dates, with unique day count below. Existing completed daily breakdown retained.
- Recopy only travel-allowance-record-detail.tsx and travel-allowance-records.module.css. No SQL or workflow/timing changes. Shared-table regression verifies two employee rows for five travel lines with expected dates and totals.

## Session update — 8 December 2026: Travel Allowance completed details

- Existing TA record detail now matches PV/INV/CA/PC/Claims completed layout and fonts: orange TA header/reference/status, compact 24px existing white check inside 48px blue tile, blue Download TA form, detail/progress columns and compact public-icon document cards. Active TA record also owns its header/Close; centered loading/access/error state; shared overlay recognizes TRAVEL_ALLOWANCE to prevent duplicates.
- One date vs several dates is derived from unique dates. Employee grouping uses employee IDs (names only fallback), sums every line without dropping duplicates, shows unique dates and employee-days separately, meal occurrence counts and special amounts/reasons. Daily breakdown preserves per-line meals/project/reason/special details where dates differ. Same-name different IDs stay separate.
- Completion does not assume payment target was met: paid date and existing earliest-travel-minus-one-calendar-day target compared only with timestamps; late/unavailable shown honestly. Calendar timing includes weekends/holidays. No fabricated transfer method, bank account or on-time assertion from prototype.
- Finance proof/supporting docs preview inline and download individually; external origins retain original-document fallback. Existing generated form endpoint reused. No new production folder/component or SQL migration.
- Mapper exposes PAYMENT_PROCESSED actor/time and UPLOAD_TRANSACTION_PROOF time as optional intersection metadata; existing domain fields retained for compatibility. Tracker uses actual processing/proof timestamps, no live deadline for closed records; historical missing stage times labelled explicitly.
- Copy guide: generated/TRAVEL_ALLOWANCE_COMPLETED_DETAILS_COPY_FILES.md (four files). Earlier shared Invoice completed/active CSS, timeline and loading CSS are prerequisites already copied in previous sessions.
- Verified focused TypeScript, targeted ESLint, single/multi-date/mixed meals/special/project/late/missing-file SSR, six-type outer-header checks, existing 35 calendar/workflow checks, static desktop render inspected. Live role/document interactions and real PDF generation still need testing in live project after manual copy.

## Session update — 8 December 2026: In-progress Invoice, CA and PC record layout

- Standardized active Invoice and Cash Advance with Claims: full-width coloured type/reference/status/amount header, top-right Close, padded body, two-column details/progress layout and compact three-column fields. User's second screenshot is PC, so its normal active record view received the same header/layout; dedicated requester reconciliation form retained.
- Removed old Invoice/PC nested hero headers and CA floating close. CA now explicitly supplies the progress timeline to the embedded receipt's railFooter (previous embedded path omitted it).
- Existing correction/reconciliation links, actions, deadlines and completed views preserved. Shared active-only CSS lives in existing invoice-payment-records.module.css; no new production component or SQL.
- Copy four files: invoice-payment-record-detail.tsx; invoice-payment-records.module.css; payment-records/components/cash-advance/cash-advance-detail.tsx (NOT the request/shared file with the same name); payment-request/components/petty-cash/staff/petty-cash-detail.tsx.
- Focused TypeScript passed. Existing Invoice/CA/PC/Claims completed renders and five-type outer-header test passed; new injected-state active SSR verifies one reference heading/Close and present timeline for all three types. Targeted ESLint run. Live browser data/actions need verification after manual copy.

## Session update — 8 December 2026: Claims completion icon matches Petty Cash

- Reused Petty Cash's exact icon structure: 48px blue tile wrapper with a centered 24px existing completed-check-white.png. Claims previously stretched the inner check image to fill the tile.
- Recopy Claims claim-record-detail.tsx and claim-records.module.css only. No workflow or SQL changes.

## Session update — 8 December 2026: Claims active header and completed prototype correction

- Replaced the active record's floating Close-only UI with the same CL/reference/status/type/amount header as the completed record. Close now belongs to the header in pending, processed and returned records, rather than overlapping the timeline. Active actions and calendar timing preserved.
- Restored compact prototype banner proportions (48px icon, 17px heading, 13px description, 44px blue button). Scoped white text including WebKit text fill prevents inherited link colours; navy hover. Existing type-specific content retained.
- Closed historical records no longer render still-pending stages when transition timestamps are absent. Final-state completion is displayed with explicit missing timestamp descriptions, no invented timestamps/actors; missing unassigned Manager step is informational.
- Copy three files: Claims record detail TSX, Claims records CSS, claim-review-shared.tsx. No SQL, mapper or other payment changes.
- Verification: focused TypeScript; six claim-type renders; pending/processed/returned active header/Close checks; missing historical date completion regression; shared five-payment own-header regression; targeted ESLint and desktop fixtures. Live interactions remain to verify after manual copying.

## Session update — 8 December 2026: Claims completion banner CSS correction

- User requested the larger prototype banner instead of the compact notice. Added Claims-only scoped banner rules: 60px existing icon, 24px heading, 16px description, 146px minimum height, generous spacing, blue Download form with white text and navy hover. Responsive stacked action at small widths.
- Copy only `generated/src/features/payment-records/components/claims/claim-record-detail.tsx` and `claim-records.module.css`. Existing claim-type content/workflow retained; no SQL.
- Reused existing completed view render fixture and focused TypeScript validation. Shared PV/Invoice styles are untouched.

## Session update — 8 December 2026: Claims completed details

- Completed the existing Claims record-detail UI to match PV/Invoice/CA/PC, with shared completed CSS, public icons, one overlay header, centered loading and compact document preview/download cards.
- Six claim types render type-specific labels/fields; mileage route/km/existing rate calculation, Medical/PD claim year, Tech stored extended option. Purpose/project are separate. No fabricated entitlement balance or bank details.
- Existing mapper exposes proof document metadata; Claims private document reader supports existing associated PAYMENT_PROOF with active organization membership retained. No SQL migration.
- Completed progress uses stored proof timestamp and lifecycle duration; active calendar payment runs remain unchanged.
- Copy guide: `generated/CLAIMS_COMPLETED_DETAILS_COPY_FILES.md` (five application files; earlier shared completed CSS/timeline prerequisites). User copies manually to live VS Code.
- Checks: focused TypeScript, targeted ESLint, six-type SSR/missing attachment/loading tests, five-type header test, existing 35 calendar/workflow checks; static desktop render inspected. Live private-document interaction remains unverified here.

## Session update — 8 December 2026: completed Petty Cash details

- Standardized terminal RECONCILED/legacy PAID details in existing petty-cash/staff/petty-cash-detail.tsx using shared Invoice/PV layout, compact typography and actual public icon assets. Four manual files in generated/PETTY_CASH_COMPLETED_DETAILS_COPY_FILES.md.
- Exact/no-balance and underspend/return-proof scenarios covered; missing or incomplete return proof is explicit. Legacy paid records do not fabricate reimbursement type, generated form, signature or payment method. Header download uses stored Finance receipt.
- Requested lines remain distinct from actual reconciliation total and receipt collection. Same-page PDF/image previews and individual downloads for payment receipt, return proof and requester receipts.
- Timing cards inside progress above summaries: original submission -> proof24 elapsed hours, cash release -> requester recon24 elapsed hours. Current workflow retained, no business-day exclusions or 30-day PC deadline. Mapper exposes processing transition timestamp/actor; no schema/SQL changes.
- Shared detailOwnsHeader includes PETTY_CASH; centered load/access/error states and one top-right Close. Active correction/reconciliation forms preserved.
- Focused TypeScript/ESLint checks, PC scenario/loading SSR, four-type no-duplicate-header regression, 15-ledger tests and Chrome fixture visual inspection. Live role/document end-to-end testing remains external.

## Session update — 7 December 2026: CA timing cards inside progress

- Clarified placement: Payment made in / Reconciled in are inside the Payment progress card, after its header and before Current update/Total lifecycle summaries. Supersedes the immediately previous outside/below placement.
- Added optional beforeSummaries slot to existing shared PaymentProgressTimeline, passed through CashAdvanceProgress and supplied by completed CA details. Default shared layout unchanged for other payment types. No timing/business logic changes.
- Recopy cash-advance-detail.tsx, cash-advance-progress.tsx and shared/payment-progress-timeline.tsx. CA SSR order regression asserts header -> timing -> existing summaries; focused lint/type checks run.

## Session update — 7 December 2026: CA timing placement and blue download button

- Moved Payment made in / Reconciled in cards below the Payment progress card. Removed both arrow glyphs from Download forms and restored blue #2861ed background/white text with navy hover. Anchored panel and PDF selections unchanged.
- Recopy three files: completed CA cash-advance-detail.tsx, cash-advance-pdf-forms.tsx, cash-advance-records.module.css. No workflow/timing/API/SQL changes. CA completed fixture passed; targeted lint checked.

## Session update — 7 December 2026: CA single header and anchored downloads

- Fixed shared MyRequestAction generic header condition: central detailOwnsHeader predicate now drives both modal shell and generic-header suppression for PV, Invoice and CA. CA was missing from the latter condition, causing duplicate headers.
- Replaced CA form selector nested modal/backdrop with an anchored non-modal disclosure beneath Download forms. Reuses existing payment-record-download-panel.module.css panel style; selection/pack endpoint unchanged. Trigger toggles, outside pointer/focus closes, Escape closes panel without closing record; no focus trap. Counts/primary-download/cancel layout follows existing Download files panel.
- Recopy only shared/my-request-action.tsx, cash-advance/cash-advance-pdf-forms.tsx and payment-records/components/cash-advance/cash-advance-records.module.css. No PDF builder, route, timing, workflow or SQL changes in this correction.
- Three-type shared-overlay header SSR regression, CA selection fixture and seven actual PDF selection/page-count tests passed; focused TypeScript and targeted ESLint zero errors/warnings. Anchored dropdown Chrome fixture visually inspected.

## Session update — 7 December 2026: completed CA details and selected form packs

- Seven existing production files in generated/CASH_ADVANCE_COMPLETED_DETAILS_COPY_FILES.md. Completed Cash Advance uses current Invoice/PV compact CSS and public icons, shared loading surface and same-page document previews. Non-completed Cash Advance actions remain on existing receipt component.
- Exact/under/overspend states derived from stored spend/advance; return proof shown where present. No fabricated overspend reimbursement/receipt: current model has no such field, displayed as unrecorded. Missing legacy records/documents shown truthfully.
- Download forms selector reuses existing CashAdvancePdfForms component; single selected form versus exact selected merged PDF pack. Existing route/builder accept/validate selectedForms; participant available only with uploaded proof, summary only after submitted recon. Current request/summary/participant PDF templates unchanged.
- Existing Manager/Director signature/bank/proof/reconciliation order and 24-elapsed-hour/30-calendar-day rules retained. Actual timing badges report late/unavailable as well as within target. Completed timeline compact/no live clock; proof timestamp uses financeProofUploadedAt.
- Focused TS/lint checks passed; CA/Invoice/PV SSR, 35 shared timing/access/workflow regressions, seven actual PDF selection page-count checks + invalid selections passed. Poppler-rendered all pack pages inspected; Chrome fixture visual checks. No SQL, live project writes or Slack integration changes.

## Session update — 7 December 2026: centered PV/Invoice loading

- Unified existing PV/Invoice loading and access/error surfaces through existing shared my-request-action.module.css. Loading fills the modal and centers spinner/title/copy vertically/horizontally, no nested bordered card. Close is absolute top-right. Compact16px title/12px copy; accessible status/live/busy attributes and reduced-motion spinner behavior.
- Three manual files: invoice-payment-record-detail.tsx, payment-voucher-detail.tsx, shared/my-request-action.module.css. No API/timing/workflow/SQL changes.
- Invoice/PV SSR fixtures check loading status, Close, no completed content while loading. Headless Chrome rendered centered loading fixture inspected; focused TypeScript and lint checks run.

## Session update — 7 December 2026: completed Invoice details prototype

- Standardized completed Invoice details using existing Invoice detail/CSS and MyRequestAction files. Four manual source copies in generated/INVOICE_COMPLETED_DETAILS_COPY_FILES.md (includes existing Invoice repository for actual processing timestamps).
- Matches latest PV compact font weights/sizes and 36px existing public icon tiles. Green INV header, completed/download banner, overview/payment/audit sections, receipt/supporting-file same-page preview/download, default embedded e-invoice with explicit provider-blocked fallback. No fake bank data.
- Completed status explicitly displays Completed rather than the queue helper proof-upload label. Uses compact shared progress with current bank step and no completed live deadline. Mapper exposes actual Finance PAYMENT_PROCESSED event time/actor instead of reusing completion time. Existing calendar and action transitions unchanged; no SQL.
- Invoice/PV SSR fixtures and 35 shared calendar/workflow/access regressions passed; focused TypeScript/ESLint checks and desktop fixture visual inspection. Live document/provider/role interactions remain external manual verification.
- Slack status remains implemented by Afiq, with user testing pending authorization; no Slack changes in this session.

## Session update — 7 December 2026: compact PV proof card

- CSS-only reduction scoped to completed PV proof card: 36px existing money tile, 11px filename/button text, 10px metadata, 9px label, 32px minimum button height and tighter padding/gaps. Proof error text 11px.
- Recopy only generated/src/features/payment-voucher/components/payment-voucher-detail-overrides.module.css. No source/API/workflow/SQL changes. CSS formatted successfully and completed-PV regression fixture passed.

## Session update — 7 December 2026: PV proof asset and pending-review typography

- Replaced proof text glyph with existing /assets/icons/money-tile.png via Next Image (48px). Asset already exists in live public/assets/icons; no new icon/folder.
- PV detail CSS now matches shared pending review myRequestTypography: 16px/700 section headings, 10px/750 labels, 12px/650 values/table rows/purpose; header 20px/700, proof filename 12px/650, meta 11px, buttons 13px/700.
- Recopy only payment-voucher-detail.tsx and payment-voucher-detail-overrides.module.css from generated/src. Pending approval interfaces/workflows unchanged.
- Completed-detail SSR regression checks existing asset path and absence of glyph; focused TypeScript and lint checks run. No SQL or live source edits.

## Session update — 7 December 2026: completed PV details prototype

- Reused existing PV detail/overrides, MyRequestAction shell and shared timeline to standardize completed record details. Copy nine existing production files listed in generated/PV_COMPLETED_DETAILS_COPY_FILES.md. User manually copies into live VS Code.
- Single PV reference/status header, sticky modal Close, blue completion/download banner, details/recipient/breakdown/audit sections and compact actual-workflow timeline. Current bank-approval/proof/PV-generation sequence retained instead of reverting to older prototype ordering.
- Added in-page private transaction-proof PDF/image View and Download with existing GET route (actorId plus financeId compatibility). Read permits active related requester/assigned approvers or existing Finance membership; upload still Finance-only.
- PV mapper exposes real paymentProcessedAt/bankApprovedAt; tracker no longer uses updatedAt as bank decision. Shared timeline suppresses fabricated historical durations without completion timestamps and shows required steps done, excluding informational previews. No SQL, Slack or payment action changes.
- Focused TypeScript and targeted lint checks; completed-PV fixture SSR, 35 calendar/workflow/access regressions, headless Chrome visual inspection. Fixture preview and copy guide in generated. Live private-file/browser end-to-end verification remains external.

## Session update — 7 December 2026: Slack integration status clarification

- User reports Afiq has already implemented Finance processed-payment list delivery to Director through Slack. This supersedes earlier notes describing the integration as unimplemented/pending. Implementation has not been independently inspected in this scaffold.
- User cannot test this feature because they do not have the bot token or required authorization/access. User has already informed Afiq. End-to-end verification remains pending access or testing by Afiq; absence of a test does not mean integration is absent. Do not request sharing bot secrets in chat.

## Session update — 7 December 2026: six-payment workflow/calendar audit

- Audit report and three manual copy files: generated/PAYMENT_CALENDAR_WORKFLOW_AUDIT.md.
- Fixed rolling unpaid Claim run targets, Manager Petty Cash bypass of promised Director approval, and Finance PC confirmation wording for its existing non-blocking independent preview. No SQL/backfill or live writes.
- Combined live-interface timing/workflow TypeScript check and ESLint checks; 32 timing/workflow +15 ledger +10 Finance overview regressions passed, including non-Malaysia host timezone timing run. Final verification results in report.
- Live end-to-end banking/Slack/database behavior remains unverified; do not claim a full-app build or deployment. Already-routed Manager PC records are not automatically rerouted.

## Session update — 7 December 2026: six copy compatibility errors

- Corrected Administration page against the existing live admin-settings interface: uses createDefaultAdminSettings (including claimOverrides and all entitlement defaults), passes full account to administrator access check, includes Staff/project-manager choices and preserves unedited entitlement fields when saving. The previously supplied page was based on an older scaffold interface.
- Removed unused paymentCalendarHolidays properties from Claims and TA mappers; the existing live record types do not define them and calendar timing no longer needs them.
- Copy only the three corrected files again: administration/page.tsx and Claims/TA prisma-repository.ts. No SQL or domain type changes required.
- Focused TypeScript check against existing live Administration and record types passed with tsconfig.calendar-copy-compatibility.json. Targeted ESLint passed. Live source remains unchanged until user manually copies.

## Session update — 7 December 2026: calendar timing

Final verification: targeted ESLint passed for all 37 production files (one existing Next.js img warning); 18 calendar-timing, 15 Petty Cash ledger and 10 Finance overview checks passed (43 total). The broader TypeScript check remains blocked by existing Administration Prisma-client/schema mismatches in prisma-admin-repository.ts; it did not report new timing-file errors. No independent production build or live end-to-end run is available in this scaffold.


Payment timing now counts every calendar hour/day, including weekends and public holidays. PV, Invoice and Petty Cash require the first transaction proof within 24 elapsed hours of original submission. Cash Advance payment is due within 24 elapsed hours; requester reconciliation plus Finance verification remains due within 30 calendar days of payment. Petty Cash requester reconciliation is due within 24 elapsed hours of cash release. Claims runs remain on the 15th and 30th (February month-end), without shifting, with the existing 17:00 MYT cutoff. TA payment is due one calendar day before the earliest travel date, retaining the existing 17:00 MYT target.

- Updated 37 production files; copy guide: `generated/CALENDAR_BASED_TIMING_COPY_FILES.md`. All copying into VS Code remains manual.
- Shared counters and timeline progress count elapsed time, and long reconciliation targets derive their real duration. Original PV submission and first proof timestamps survive resubmission.
- Removed active Claims/TA holiday lookup dependencies and pending holiday administration UI. Dormant calendar artifacts remain archived; Afiq does not need to apply their migration for this timing update. Earlier business-day rules/calendar migration notes are superseded.
- 18 focused timing regressions passed; final lint/type-check results are recorded in the copy guide. No live bank, SQL, Slack or payment action was executed.

# Session update - 06 Dec 2026 (Finance Next up and reconciliation overlay)

- Replaced grouped Finance priority queue with FinancePendingProcessing overview
  mode: five earliest-deadline actionable requests, individual action buttons,
  existing status colours, white/navy-hover buttons and full-queue link.
- Reused exactly the same six review/action components and modal markup as the
  full Pending Processing page. Added an internal event for Finance reconciliation
  rows to open that shared review directly. No duplicate workflow forms/APIs.
- Finance overview refreshes on queue/action events; bank-approved states now
  remain in Finance queue predicates for all types. Completed mapping's missing
  ManagerDashboardRecord notification fields in the Finance summary mapper.
- Unreconciled stats opens a styled document-level portal, with scroll, focus,
  Escape handling and scoped button selectors. Uses actual Cash Advance records
  and canonical reconciliationDueAt/payment-made +30 days, never updatedAt+14.
  Staff-owned rows offer View/reminders; Finance review rows open Reconcile.
- Copy five files in generated/FINANCE_OVERVIEW_ACTIONS_COPY_FILES.md, including
  both CSS modules. Live VS Code copying remains manual. No SQL migration and no
  changes to the payment action API transitions or their right-side forms.
- Targeted ESLint passed; ten helper/SSR routing/deadline checks passed; visually
  checked fixture Next up and unreconciled modal in headless Chrome. Dashboard
  TypeScript still reports unrelated pre-existing admin export, validation-test
  and live PV badge errors; none were in this change's files.
- Shared Claims/TA holiday calendar migration remains pending for Afiq. No live
  bank, database, notification or external integration operation was performed.

## Handoff ordering — 06 Dec 2026

- Keep Project Handoff Baseline as the first content section after the file title.
- Session updates and historical notes follow the baseline. Existing content was preserved.

## 2026-11-24 — Clickable Manager dashboard stats

- Converted both Manager tab KPI sets into keyboard-accessible links with the Staff workspace label color, hover lift, shadow and focus treatment.
- Team Approvals routes to the pending queue, Team Records, or the completed Team Records filter. My Requests routes to its Action, Progress, or Completed summary filter.
- Replaced the Manager pending-approval icon with `/assets/icons/clipboard-check.png` in both the KPI card and Pending approvals heading.
- Strengthened icon-tile contrast consistently across both Manager tabs: solid orange for pending/action, solid blue for team/in-progress, and solid green for completed. The orange clipboard asset is filtered to white only inside its KPI tile; the standalone heading icon keeps its original orange color.

## 2026-11-24 — Team Records interaction and analytics polish

- Updated the five Team Records workflow cards with Staff-style hover lift/glow, tone-specific shadows, accessible focus treatment, high-contrast orange/blue/green/teal/red icon tiles, and extra spacing for the active Showing badge.
- Made More filters functional with expandable exact-date and minimum/maximum amount controls plus a dedicated clear action.
- Replaced the Workflow health placeholder with clickable Awaiting review, Awaiting payment, and Unreconciled queue cards.
- Added the established PV/INV/TA/CA/PC/Claims color system to Payment analysis By type bars and markers.
- Rebuilt Spend by project from the same shared project option list used by the dropdown, with stable project-code keys. This fixes the React duplicate/missing-key warning and keeps project naming consistent.
- The Pending approval clipboard is filtered to white only inside its orange Team Records stat tile, preserving the source asset color everywhere else.

## 2026-11-24 — Shared role-aware Workflow Health

- Added a maintainable shared `/beta/team-records/workflow-health` feature with separate page, workspace and CSS files rather than duplicating Manager, Director and Finance implementations.
- Manager and Director use “Workflow health” with team/organisation-specific descriptions; Finance uses “Where requests are” and finance-stage wording.
- Added clickable Approval, Payment and Reconciliation stage cards, project and period filters, age/SLA badges, consistent “Requester” wording, record actions, legends and shared list pagination.
- Updated the compact Analysis card to use medium bold links and open the matching detailed workflow stage.

## 2026-11-23 — Manager dashboard project column and sortable tables

- Added a Project name column to the Manager Team payment activity table, using each record's project name with project code and em dash fallbacks.
- Added accessible clickable sorting to the meaningful columns in both Manager tables. Team activity sorts by Reference, Requester, Project name, Purpose, Amount, and Status; My Requests sorts by Reference, Requester, Amount, Submitted, and Status.
- The active heading shows ascending/descending state, while other sortable headings show the neutral two-way indicator. Action columns remain unsortable.
- Increased the Manager table minimum width to accommodate the new project column without squeezing content.
- Aligned the Manager My Requests KPI icons and action panel with the Staff dashboard: white action/progress/completed assets on 34px colored tiles, the same amber outlined exclamation treatment, and 34px payment-code blocks. Team Approvals now uses the public pending-approval icon instead of a text placeholder.
- Preserved the user's latest Manager CSS overrides and changed the Pending approvals heading treatment to a standalone 24px icon with no padded or colored box.

## 2026-11-23 — Shared Team Records workspace

- Added `/beta/team-records` as the shared Manager, Director, and Finance Team Records destination, backed by the common dashboard-record API and role-aware account scope.
- Added prototype-aligned Records and Analysis tabs. Records includes five clickable workflow summaries, project/period/search/payment-type filters, a project-aware table, and shared pagination. Analysis includes headline totals, budget utilisation, project/period filters, Trend and By type payment charts, and spend-by-project.
- Updated all role-sidebar Team Records links and the Manager dashboard “View team records” link to the new route. `/beta/payment-records?scope=mine` remains the shared My Requests route.
- Kept the old payment-record detail and shared download/action files because Team Records and My Requests still depend on their detail modals, document generation, and per-type record views. See the handoff deletion notes before manually removing legacy files.
- Fixed the Team Records page bootstrap to initialize the beta session through lazy state and keep its effect asynchronous, satisfying `react-hooks/set-state-in-effect` while retaining loading, error and unmount guards.

## 2026-11-17 — Prototype-aligned Invoice Payment request form

- Redesigned the copy-ready Invoice Payment requester form around the supplied prototype while preserving the current API payload, validation, draft restoration, returned-request resubmission, document handling, review and confirmation flow.
- Added the compact INV/E-Invoice header and a five-section left-side form: Request Overview, Invoice Details, Payment Amount, Supporting Documents and Review Workflow.
- Added a requester identity card, selectable transfer/payment cards, calculated amount fields, compact prototype-style document picker and numbered section markers.
- Added a responsive right-side request summary with live requested amount, invoice/payment details, required-field checklist, invoice requirement note and the existing Continue to review and Save as draft actions.
- Preserved project-scoped Project Manager assignment with its active-manager fallback and the existing Director selection.
- Copy-ready files: `invoice-payment-form.tsx` and `invoice-payment-form.module.css`. Prettier and focused ESLint pass. The generated Invoice Payment TypeScript project reaches unrelated pre-existing Travel Allowance type errors; it reports no errors in the updated Invoice Payment form.
- Follow-up presentation alignment gives the Petty Cash and Invoice Payment headers the same bordered, rounded and softly shadowed card treatment as Claims, and enforces red required-field asterisks in both forms.
- Added the previously missing visible required markers and native required attributes to every Petty Cash planned-expense field: Details/Purpose, Type of Account, Division and Estimated Amount.
- Changed the Invoice Payment right-side summary from sticky to static and made both summary actions occupy the full card width without inheriting the older compressed alignment.
- Applied the same explicit one-column stretch layout to the Petty Cash summary actions so Continue to review and Save as draft both occupy the full card width.

## 2026-11-17 — Prototype-aligned Cash Advance request form

- Redesigned the copy-ready Cash Advance requester form to match the supplied card-based prototype while preserving its existing payload, approval routing, draft restoration, correction/resubmission, review, signature, submission and reconciliation behavior.
- Added a bordered CA header card, four numbered sections, requester identity card and a static live summary/checklist panel.
- Replaced the spreadsheet-style request breakdown with responsive expense-entry cards and added visible red required markers plus native required attributes to Description, Purpose and Amount.
- Added live minimum-RM300 guidance, required/optional checklist feedback and full-width Continue to review and Save as draft actions.
- Copy-ready files: `cash-advance-form.tsx`, `cash-advance-request-lines.tsx` and `cash-advance.module.css`.
- Updated Claims section headings so steps 1–4 use separate 40px pale-blue rounded number badges instead of embedding the number in the heading text.

## 2026-11-17 — Prototype-aligned Travel Allowance request form

- Redesigned the copy-ready Travel Allowance requester form around the supplied prototype while preserving employee grouping, meal and special-allowance calculations, role-aware approvals, draft restoration, correction/resubmission, document handling, review and submission.
- Added the bordered TA header card, three numbered form sections and a static live total/checklist panel with policy and fixed meal-rate guidance.
- Enforced red required markers throughout and added native required attributes to the entry employee, travel date, project, reason and conditional special-allowance reason controls.
- Made Continue to review and Save as draft full-width summary actions.
- Copy-ready files: `travel-allowance-form.tsx` and `travel-allowance.module.css`.
- Prettier, focused ESLint and the manual-only Travel Allowance TypeScript project pass. The broader Travel Allowance project remains blocked by the existing missing `exceljs` dependency and implicit-any errors in the separate Google Sheet API route.
- Replaced the native Travel Allowance file control with a compact prototype-style dashed uploader containing one bordered Choose files button and dynamic selected-file/help text.

## 2026-11-17 — Prototype-aligned Single Payment Voucher form

- Redesigned the copy-ready Single Payment Voucher form shell around the supplied prototype while preserving voucher identity validation, line calculations, draft restoration, amendment behavior, review flow, Director routing and API payload.
- Added a bordered PV header card, numbered form sections and a static right-side total/checklist panel.
- Enforced red required markers for voucher-line Account, Description, Quantity and Unit Price fields and added native required validation to Account.
- Replaced the native supporting-document control with the compact dashed Choose files treatment and made Continue to review and Save as draft full-width summary actions.
- Copy-ready files: `payment-voucher-form.tsx` and `payment-voucher.module.css`.
- Restored wrapper-aware Single PV section padding after the two-column redesign and increased spacing around fields, voucher lines, the uploader and total panels so the left card no longer appears squeezed against its borders.
- Rebalanced the Single PV voucher-line grid with wider Account and Description columns, stable numeric columns, 16px gaps, taller controls and a complete bordered table shell so line entry no longer appears compressed.
- Corrected the voucher-line over-expansion by reducing desktop minimum widths, removing the horizontal scrollbar, right-aligning the Total heading/value and stacking the summary earlier at 1100px so the Total column remains visible.

## 2026-11-17 — Prototype-aligned Petty Cash request form

- Redesigned the copy-ready Petty Cash requester form to match the supplied prototype while preserving its existing API payload, manual-draft behavior, correction/resubmission flow and role-aware reviewer rules.
- Added the compact PC/Petty Cash header, requester profile card and three numbered left-side sections: Requester & Reviewers, Planned Expenses and Purpose.
- Replaced the wide spreadsheet-style planned-expense table with readable stacked expense cards containing purpose, account, division and estimated amount fields, plus Add/Remove controls.
- Added a static right-side Request Total card with item count, below-RM300 limit, remaining amount, live policy result, next-step guidance, confirmation, Continue to review and Save as draft actions.
- Staff still select Manager and Director; Manager requesters select Director; Director behavior remains self-associated; Finance requesters retain the independent previewer selection. Existing Project Manager account discovery remains intact.
- Kept receipt collection in Petty Cash reconciliation rather than request creation, matching the current domain and API workflow.
- Copy-ready files: `petty-cash-form.tsx` and `petty-cash.module.css`. Prettier, focused ESLint and the generated Petty Cash TypeScript project pass.

## 2026-11-17 — Dashboard requester-action routing

- Updated Dashboard Action Required links so requester-owned follow-up work no longer opens legacy payment-specific record URLs. It now routes to unified My Requests with payment type, Action summary and request ID query parameters.
- Unified My Requests recognizes `request=<id>&open=1`, promotes the requested row to the first result and automatically opens the existing request details/progress modal overlay.
- Synchronized My Requests action-status coverage with the Dashboard, including payment rejection, signed-PV upload and processed-pending-reconciliation states.
- Manager, Director and Finance action drawers now distinguish their own payment requests from assigned role work: own returned/rejected/reconciliation items open My Requests, while assigned approvals remain in Pending Approvals and Finance work remains in Pending Processing.
- When a drawer contains both requester-owned and role-assigned work, its footer renders separate destinations rather than sending every record to one queue.
- Project Manager accounts now use the effective Manager role for Dashboard action counts and routing, while their personal requester actions still open My Requests.
- Copy-ready files: Dashboard `page.tsx`, unified `my-requests.tsx`, and shared `my-request-action.tsx`. Focused Prettier, ESLint, Dashboard TypeScript and My Requests TypeScript checks pass.

## 2026-11-16 — Notification API failure fallback

- Fixed the copy-ready notification store so an unavailable/failed `/api/v1/notifications` request no longer throws into the React/Next.js UI. Reads now return and retain the recipient's browser-local notifications when the API responds with HTTP 500 or cannot be reached.
- Preserved cross-browser synchronization attempts for create, mark-read, mark-all-read and delete operations. Failed writes remain saved locally and produce a warning instead of a console error/runtime overlay.
- Restored the live project's existing `estuary-beta-notifications` storage key so copying the file does not orphan users' existing local notifications.
- The underlying HTTP 500 originates inside the Prisma-backed notifications route; verify that migration `20261111090000_persist_in_app_notifications` has been applied to the active database to restore shared cross-browser persistence.
- Focused Prettier, ESLint and generated Notifications TypeScript checks pass. Only `generated/src/data/notifications/local-notification-store.ts` needs to be copied for the safe client fallback.

## 2026-11-15 — Clean, type-aware Claims form

- Redesigned the copy-ready Claims request interface in the existing `claim-form.tsx` and `claims.module.css`; no API or database files were changed.
- Replaced the Claim Type select with six compact tabs and added a responsive policy summary for Expense, Internet/Commute, Medical, Mileage, PD and Tech Claims.
- Replaced editable spreadsheet-like rows with a clean empty state and read-only entries table supporting Edit, Duplicate and Remove.
- Added one reusable modal overlay whose fields change by Claim Type: Mileage uses route/division/distance; Expense additionally requires account and division; the remaining receipt-based types use their shared supplier, description, receipt and amount fields.
- Made every entry action type-specific (`Add medical expense`, `Add tech expense`, `Add mileage trip`, etc.) and carried the same wording into the modal title and save button.
- Added mutually exclusive Upload file and Google Drive link proof tabs. Drive links persist in the existing `receiptLink` field; uploads retain the existing receipt metadata/File path, so no API shape changed.
- Changed the Claim total summary from sticky to static and expanded the Claims page/header to the full available content width with the prototype card proportions.
- Refined the proof uploader to match the prototype: the native browser file control is visually hidden, one compact bordered `Choose file` button remains, and the filename/help copy sits alongside it inside the dashed upload area. Corrected CSS specificity and invalid nested-label markup so the button no longer stretches to full width.
- Preserved the existing Claim payload, policy limits, receipt validation, manual drafts, review and submission flow. Draft snapshots continue storing the same `ClaimLine[]` shape.
- Removed stale Project Manager lookup and form validation from Claims. Current product direction is that Claims do not select or require a Manager; the final approving Director remains required.
- Prettier, focused ESLint and the generated Claims TypeScript project all pass.
- Copy only the two files under `generated/src/features/payment-request/components/claims/`; the generated workspace remains a manual scaffold and was not deployed.

## 2026-11-14 — Unified My Requests table

- Added icon-based clickable summary filters with active badges, exact prototype tile colors and 38% color glows.
- Compacted the My Requests stat tiles to the supplied 112px prototype proportions, including smaller icons, labels and active badge.
- Changed the four My Requests stat tiles to equal 1:1 squares in the four-column desktop grid.
- Replaced the square ratio with the specified desktop dimensions: four `266.5px × 158px` tiles with a `14px` gap.
- Applied the supplied stat typography specification: 11px labels and selected pill, 40px values, and 12.5px captions/action cues with exact weights and spacing.
- Removed the redundant `Show list` text from all four clickable My Requests stat filters.
- Added the dashboard-style request menu, visible-row CSV download, payment-colored active type tabs and Project Manager Payment Records navigation.
- Fixed the React Hooks ESLint failure by deriving the effective status and resetting it only from payment-type user events, not synchronously inside an effect.
- Changed My Requests status options from loaded-row discovery to domain-driven lists; Payment Voucher uses its exported status constants and every other list is checked against its domain status union.
- Added a combined cross-payment-type My Requests table at `generated/src/app/beta/payment-records/my-requests.tsx` with its own CSS module.
- Kept the existing organization Payment Records view and exposed it separately through `payment-records.tsx`; the route chooses the view from `scope=mine`.
- Added real-status filtering that derives options from the selected payment type, plus search, date, sort and type filters.
- Reused the existing shared list pagination component and hook.
- Focused TypeScript and Prettier verification pass for the new route, table component and styles.
- Added `generated/MY_REQUESTS_UNIFIED_TABLE_COPY_FILES.md`; no live-project files were edited.

## 2026-11-14 — Removed nested payment sidebar dots

- Prepared `generated/src/app/beta/beta.module.css` as a copy-ready sidebar style update.
- Removed only the six small circular markers beside Payment Voucher through Claims while retaining navigation links, indentation, guide line and active states.
- Preserved the latest `Settings` sidebar icon selectors; no live-project files were edited.

## 2026-11-14 — Interactive dashboard redesign

- Prepared copy-ready dashboard page and CSS files under `generated/src/app/beta/dashboard/`.
- Refined KPI cards to prototype proportions with large translucent lower-right icons and stronger hover/focus lift, glow, highlight and icon motion.
- Corrected blurry KPI artwork by requesting 96×96 optimized images and strengthened the prototype-style color-matched bottom shadows.
- Increased reconciliation-icon visibility, changed its card action to `Reconcile now`, and aligned KPI hover/focus behavior with the six prototype effects.
- Added a local-time greeting that refreshes every minute and switches between morning, afternoon and evening.
- Updated KPI counts to five cards for Staff/Manager and four for Director/Finance, retaining public icon assets.
- Applied the prototype's white layers, light-blue borders, soft shadows, strong KPI colors, pale-blue rate card and pale-yellow action panel.
- Left Payment Portfolio, Records and Expenditure logic intact; no live-project files were edited.

## 2026-11-14 — Project Manager sidebar order

- Prepared `generated/src/app/beta/role-sidebar.tsx` as a copy-ready update based on the latest live sidebar.
- Changed only the Staff · Project Manager group order so Project management appears immediately after Create payments and before Records.
- Added `generated/MANAGER_SIDEBAR_ORDER_COPY_FILE.md`; no live-project files were edited.

## 2026-11-14 — Claims manual-only form and CSS

- Prepared copy-ready manual-only replacements for the Claims form and its CSS under `generated/src/features/payment-request/components/claims/`.
- Removed the request-time Google Sheet component, entry-mode state, application handler, tabs, conditional UI, and Sheet-only CSS while retaining the manual official-claim layout.
- Preserved manual drafts, receipt/document handling, policy validation, review/submission, and the latest division-based Project Manager routing rule.
- Added `generated/CLAIMS_MANUAL_ONLY_COPY_FILES.md` with the two copy destinations and the two Claims-only Google Sheet files that may be deleted.
- No live-project files were edited.

## 2026-11-14 — Travel Allowance manual-only copy file

- Prepared `generated/src/features/payment-request/components/travel-allowance/staff/travel-allowance-form.tsx` as a copy-ready manual-only replacement.
- Removed the request-time Google Sheet import, state, parser application handler, entry-mode tabs and conditional Sheet UI.
- Preserved the latest project-scoped Manager and Director authorization behavior from merged PR #151.
- Added `generated/TRAVEL_ALLOWANCE_MANUAL_ONLY_COPY_FILES.md` with copy, delete and preserve instructions.
- Focused TypeScript verification passes and the replacement was formatted with Prettier.

## 2026-11-14 — Cash Advance manual-only copy file

- Prepared a copy-ready replacement at `generated/src/features/payment-request/components/cash-advance/staff/cash-advance-form.tsx`.
- Removed only the request-time Google Sheet import, state, handler, entry tabs and conditional UI.
- Preserved manual draft saving, review/submission behavior, APIs and Cash Advance reconciliation Google Sheet support.
- Added `generated/CASH_ADVANCE_MANUAL_ONLY_COPY_FILES.md` with copy, delete and preserve instructions.
- Focused Cash Advance TypeScript verification passes.

## Current Session Log — 2026-11-11

### Invoice Payment manager approval and create-another routing

- Fixed Invoice Payment Manager approval authorization so it follows the active `MANAGER` approval step and its assigned reviewer instead of relying on the denormalized submission assignee, which could drift from the workflow step and reject a valid Manager action.
- Improved Manager bulk-processing feedback so failed rows report their reference and the actual API/repository error. The success banner is no longer shown when zero selected requests succeed.
- Fixed the Invoice Payment success action so `Create another Invoice Payment` opens a clean `/beta/payment-requests/invoice-payment/new` form instead of reloading the completed Review state.
- Updated copy-ready files:
  - `generated/src/data/payment-requests/invoice-payment/prisma-repository.ts`
  - `generated/src/features/payment-request/components/manager-pending-approvals/manager-pending-approvals.tsx`
  - `generated/src/features/payment-request/components/invoice-payment/staff/invoice-payment-form.tsx`

### Verification — 2026-11-11

- Static inspection confirmed the Invoice repository selects an active role-specific approval step and authorizes against that step's assigned user.
- Static inspection confirmed Manager bulk approval captures per-record failures and only renders a success message when at least one row succeeds.
- Static inspection confirmed the Invoice create-another action targets the clean new-form route.
- Runtime lint, typecheck and workflow tests are unavailable in this manual scaffold because it has no independent dependency manifest or runnable application.

## Previous Session Log — 2026-11-10

### Payment Voucher amendment success state

- Fixed the Payment Voucher detail page so a successfully resubmitted amendment no longer continues to display the rejected status or the `Amend Payment Voucher` action card while refreshed request data is loading.
- The `submitted=true` success redirect now takes precedence over a briefly stale rejected snapshot and presents the voucher as `Pending Director Approval`.
- The amendment action remains available only when the voucher is genuinely rejected and the current page is not a successful resubmission result.
- Updated copy-ready file: `generated/src/features/payment-voucher/components/payment-voucher-detail.tsx`.
- Verification is structural only because this manual scaffold has no independent dependency manifest or runnable application.

### Payment Voucher amendment interface

- Restyled the rejected Payment Voucher `Amend Payment Voucher` action with the same amber/brown action treatment used by `Go to Settings`, including a darker hover state.
- Reworked amendment editing into a compact two-column interface: editable Recipient, Payment, Purpose/documents and existing Voucher line sections on the left; Director remarks, voucher total, Continue to review and Cancel amendment actions in a sticky right rail.
- Amendment mode does not expose an `Add line` control. The existing voucher lines remain editable without allowing extra lines to be appended.
- Removed the duplicate amendment toolbar above the form so the right-hand action rail is the single amendment control area.
- `Continue to review amendment` still submits through the existing `onContinue` callback and therefore reuses the established Payment Voucher review component and resubmission path.
- Updated copy-ready files: `generated/src/features/payment-voucher/components/staff/payment-voucher-form.tsx`, `generated/src/features/payment-voucher/components/staff/payment-voucher-create-workspace.tsx`, `generated/src/features/payment-voucher/components/payment-voucher.module.css`, and `generated/src/features/payment-voucher/components/payment-voucher-correction-card.module.css`.
- Verification is structural only because this manual scaffold has no independent dependency manifest or runnable application.

### Finance pre-generation Payment Voucher rejection

- Finance can now reject and permanently lock a Payment Voucher while it is either `APPROVED_FOR_PAYMENT` or `FINANCE_PROCESSING`, before PV generation.
- The inactive transition and audit event now preserve the voucher's actual source state instead of always claiming `FINANCE_PROCESSING`.
- Rejection moves the original request to terminal `INACTIVE` / `VOIDED`, clears its assignee, records the Finance reason, closes the request and revokes any external-action tokens. The requester must create a new PV for a later payment attempt.
- Updated Finance wording distinguishes this control from Director rejection: `Reject PV`, `Finance rejection remarks`, and `Reject and lock PV`.
- Updated copy-ready files: `generated/prisma-payment-voucher-repository.ts`, `generated/src/features/payment-voucher/components/finance/finance-payment-panel.tsx`, `generated/src/app/api/v1/payment-vouchers/[id]/finance/inactive/route.ts`, and `generated/payment-voucher-finance-inactive-route.ts`.
- Verification is structural only because this manual scaffold has no independent dependency manifest or runnable application. Confirmed the repository guard accepts both pre-generation Finance states and that transition/audit records use the captured source state.

### Dashboard KPI card interaction and color treatment

- Enhanced the role KPI row to match the supplied prototype with blue received/visible-records, amber in-workflow, green completed and navy reconciliation treatments.
- Added icon tiles, a circular reconciliation indicator, elevated hover feedback and a whole-card click target through the existing accessible `View list` link.
- The first three KPI cards now use supplied PNG assets; the percentage KPI remains a live SVG ring.
- Updated files: `generated/src/app/beta/dashboard/page.tsx` and `generated/src/app/beta/dashboard/dashboard.module.css`.
- Replaced the first three KPI placeholder characters with configurable PNG paths using `next/image`; percentage KPIs retain a live SVG progress ring whose arc follows the actual percentage value.
- Expected scaffold PNG destinations are `generated/public/assets/icons/payments-received.png`, `in-workflow.png` and `payments-completed.png`; in the live Next.js project, copy them to `public/assets/icons/`.
- Replaced the sidebar's main CSS character placeholders with the supplied `*-light.png` assets for Dashboard, Payment Request, Pending Approvals, Pending Processing, Petty Cash, SQL Entry Tracker, Administration, My Requests and Payment Records. These assets must also live under the live project's `public/assets/icons/` directory. Nested payment types intentionally retain their ARUS-colored dots.
- Removed the decorative up/down caret characters from every sidebar group heading and expandable navigation branch. The full branch row remains the accessible expand/collapse control through `aria-expanded`.
- Added the missing fourth dashboard KPI image mapping, `reconciliation-sync-icon.png`. Staff's non-percentage Cash Advance pending-reconciliation card uses this PNG inside its colored icon tile. Percentage-based reconciliation-rate cards for Manager, Director and Finance retain the live circular performance ring instead of the PNG tile. The shared KPI paths live under `public/assets/icons/`.
- Updated the Staff Cash Advance pending-reconciliation KPI to use the ARUS Cash Advance red icon-tile treatment (`#db224a`) instead of inheriting the completed-payment green treatment.

### Prototype sidebar hierarchy and icon placeholders

- Consolidated Payment Voucher, Invoice Payment, Travel Allowance where authorised, Cash Advance, Petty Cash and Claims beneath the expandable `Payment Request` branch instead of rendering Payment Voucher as a separate creation item.
- Preserved role restrictions: Travel Allowance remains Manager-only and Director does not receive Payment Voucher creation.
- Aligned the sidebar with the supplied prototype using a wider navy rail, collapsible group labels, a cyan active-route edge, compact hover movement, persistent user identity and colored payment-type dots.
- Added CSS-only placeholder icons for Dashboard, Payment Request, My Requests and Payment Records. These require no image assets and can later be replaced with SVG/image components without changing the navigation URLs or hierarchy.
- Updated files: `generated/src/app/beta/role-sidebar.tsx` and `generated/src/app/beta/beta.module.css`.

### Role-aware dashboard and sidebar prototype alignment

- Reworked the shared dashboard presentation for Staff, Manager, Director and Finance while preserving the existing expenditure analytics and latest-payment-record sections.
- Added the prototype-style workspace hero, role KPI cards, action-required/all-caught-up panel and compact payment portfolio.
- Added a role-aware **Make a payment** menu with payment-type colors and working creation routes. Travel Allowance remains Manager-only and Payment Voucher is hidden for Director.
- Kept dashboard action links routed to the correct combined queue for Manager, Director and Finance, and to My Requests for Staff follow-up.
- Updated the shared role sidebar with compact hover states, active-page semantics, prototype ordering for My Requests/Payment Records, and a persistent signed-in identity card.
- Copy-ready files:
  - `generated/src/app/beta/dashboard/page.tsx`
  - `generated/src/app/beta/dashboard/dashboard.module.css`
  - `generated/src/app/beta/role-sidebar.tsx`
  - `generated/src/app/beta/beta.module.css`
- Verification limitation: this repository remains a manual copy scaffold with no dependency manifest or runnable lint/typecheck command. Structural brace checks passed for all four edited source files; runtime behavior must be verified after copying into the live Next.js project.

- Corrected Google Sheets Payment Voucher draft continuation. `Continue draft` still targets the exact `PaymentRequestDraft` row by `draftId`, but restored Sheet rows now populate and open the editable multiple-entry form instead of returning the requester to the Google Sheets retrieval tab. The original Sheet URL remains preserved in the saved snapshot metadata.
- Fixed the Payment Voucher Google Sheets guidance overlap by grouping both helper descriptions into a dedicated stacked guidance container.
- Added the `Optional` badge to Supporting documents in the multiple-entry Payment Voucher form, matching the single-entry PV form. Updated both the copy-ready root files and their mirrored live-project destination files.

- Corrected the multiple/manual-entry and Google Sheets Payment Voucher completion state. Once every created voucher has been submitted, the result page now explicitly confirms that the vouchers were submitted to their assigned Directors instead of continuing to describe them as newly created drafts.
- Restyled the single-entry Payment Voucher supporting-document control to match the established manual-entry upload treatment and added an explicit `Optional` badge beside the label.
- Added the missing Finance Payment Voucher API route handlers for starting Finance processing, recording generated-PV state and marking a bank-rejected Payment Voucher inactive. These copy-ready routes match the URLs already called by `payment-voucher-api.ts` and remove the static route-level source of the Finance 404 responses.
- Changed Finance bank-rejection guidance to subdued grey, smaller explanatory text. The Director action description already uses the same small grey treatment through the shared combined-approval action card.
- Extended the Google Sheets PV importer to recognise `Import Status`, `Submission Status`, or `Estuary Status`. Rows marked `SUBMITTED`, `IMPORTED`, `COMPLETED`, or `YES` are excluded, so a maintained working sheet does not repeatedly offer completed rows.
- Kept the public Google Sheets importer read-only. It cannot write the submitted flag back into the source sheet without authenticated Google Sheets write access; the sheet owner or an existing sheet process must currently maintain that status column.
- Fixed Google Sheets and multiple-entry PV draft continuation through `PaymentRequestDraft`. The snapshot retains parsed rows, source URL and entry mode, `Continue draft` identifies the exact row through `draftId`, and a completed submission deletes only that selected draft rather than an unrelated latest PV draft.
- Verification in this manual scaffold was limited to static source inspection and targeted path/API checks. This workspace still has no dependency manifest or executable lint, typecheck, test or browser runtime; the copied files require the live project's normal verification chain.

### Previous session — 2026-11-04

- Updated the Staff-requested Petty Cash workflow to the mandatory sequence `Manager approval -> Director approval -> Finance processing`. New Staff requests start in `PENDING_MANAGER_APPROVAL`, Manager approval advances them to `PENDING_DIRECTOR_APPROVAL`, and Director approval advances them to `PENDING_FINANCE_PAYMENT`.
- Kept the existing Manager-, Director- and Finance-requested Petty Cash routing unchanged. Their informational preview/independent-review behavior continues to operate without adding a new Manager gate.
- Updated the Petty Cash confirmation, Manager and Director action panels, combined pending queues, notifications, and requester/Finance progress displays so Staff requests consistently show mandatory Manager and Director approvals. Staff submissions notify the assigned Manager first; Manager approval notifies the assigned Director; Director approval notifies Finance.
- Removed the premature Finance-user lookup from Staff Petty Cash creation. Finance is resolved only after Director approval, while non-Staff requester paths continue to resolve Finance at submission.
- Verification for this manual scaffold was limited to static inspection and targeted source searches because this workspace has no dependency manifest or runnable lint/typecheck/test commands. The separate live Next.js project still requires its normal verification after these copy-ready files are copied.
- Corrected the Director combined-queue `Row` shape after the Staff Petty Cash approval update. Rows now carry their underlying workflow `status` for every payment type, allowing Petty Cash to distinguish mandatory `PENDING_DIRECTOR_APPROVAL` actions from optional previews without TypeScript `TS2339` errors.

- Fixed Cash Advance reconciliation amount entry so users can type and retain cents (up to two decimal places); the value is normalized to two decimals on blur without losing a trailing decimal during input.
- Refined the Cash Advance reconciliation expense entry: Division now uses the shared `DIVISION_SELECT_OPTIONS` dropdown, the manual entry view explains that Appendix A can be retrieved instead, and the Appendix A retrieval panel once again exposes the Cash Spent template button using `NEXT_PUBLIC_CASH_ADVANCE_APPENDIX_A_TEMPLATE_SHEET_URL`.

- Replaced the manual Cash Advance reconciliation receipt/Google Drive URL field with a required receipt-file picker. Each expense now accepts PDF, JPG or PNG files up to 2.5 MB, stores the existing `CashAdvanceDocument` payload, shows the selected filename, and participates in reconciliation validation and the summary checklist.
- Corrected the receipt MIME validation to use a typed `Set<string>` lookup. This removes the live-project `file.type as any` workaround and satisfies the `@typescript-eslint/no-explicit-any` rule without weakening file-type validation.
- Preserved backward compatibility for Appendix A imports and previously saved records: imported or legacy `receiptLink` values remain readable in review/detail screens, while newly entered manual expenses use the uploaded `receipt` document.
- Updated reconciliation review wording from `Receipt link` to `Receipt`; uploaded documents display their filename, while legacy links continue to render through the existing document-reference chip.
- Redesigned the Cash Advance reconciliation form to match the supplied compact prototype. The page now uses a clear reconciliation header, a two-column workspace with the editable reconciliation sections on the left and a sticky summary/checklist rail on the right.
- Added an explicit manual-entry versus Appendix A retrieval switch. Manual expenses now render as responsive cards instead of a horizontally scrolling table, while the existing Google Sheet retrieval component remains available without duplicating either workflow.
- Preserved the existing reconciliation calculations, draft handling, validation and submission behavior while reorganizing the presentation. Purchase receipts, optional participant allowance, conditional balance-return evidence and additional remarks remain part of the same reconciliation payload.
- Changed the Cash Advance `Start reconciliation` action to the requested amber treatment with accessible hover and focus feedback.
- Refined the `Start reconciliation` action to the darker burnt-orange `#c45500` treatment used by the established Action Required/Settings card, including a darker hover state and matching keyboard-focus ring. Removed the shared hover selector that previously overrode this action with navy.
- Added a dedicated 10px gap above `Start reconciliation`, separating the action clearly from its explanatory copy without affecting unrelated buttons.
- Static verification confirmed that the new TSX class references are backed by CSS declarations and that the Cash Advance stylesheet has balanced braces (`687/687`). Runtime lint, typecheck and browser verification remain pending in the separate live Next.js project because this scaffold has no dependency manifest or executable application.

### Previous session — 2026-11-03

- Promoted the compact draft restored/saved indicator into the shared `ManualDraftStatus` component and applied it across every manual request form: single Payment Voucher, multiple/manual Payment Voucher entry, Invoice Payment, Travel Allowance, Petty Cash, Cash Advance and Claims. Each form now uses the same clock pill for restored drafts and green-check pill for saved-in-place state while retaining its existing action buttons and full draft-saved confirmation behavior.
- Static source inspection confirmed that all seven manual-form entry points import and render the shared component. Runtime lint, typecheck and browser verification remain pending in the separate live Next.js project because this scaffold has no dependency manifest or executable application.
- Restyled the Cash Advance draft-state information to the compact prototype treatment. A restored draft now appears as a bordered clock pill on the left of the footer, while a saved-in-place state uses a green check pill; Save as draft and Continue to review remain grouped on the right. The established full Draft saved successfully confirmation page is retained after Cash Advance saves.
- Shortened the shared successful draft messages to `Draft restored from <date/time>` and `Draft saved just now`, removing the long instructional sentence so every consumer can present the state cleanly without duplicating guidance.
- Added focused Cash Advance minimum-amount feedback: while the request total is below RM300, only the formatted total value (for example `RM 0.00`) is red. The summary container, label and minimum-request guidance retain their normal styling, and the value returns to navy once the minimum is reached.
- Corrected the Manager Cash Advance combined-queue action to use the signed Manager approval workflow instead of the unsigned optional-preview endpoint. When no active signature exists, the detail action rail and bulk confirmation now show the shared amber Action Required card with a direct Settings link, and signed forwarding remains disabled until the prerequisite is satisfied.
- Kept signature prompts scoped to workflow actions that actually persist a digital signature. Director Payment Voucher and Cash Advance approvals retain their existing signature card; Manager Cash Advance now matches them. Invoice, Petty Cash, Travel Allowance and Claims actions remain signature-free, and Finance payment processing continues to record payment references/proofs rather than requiring an unrelated signature.
- Redesigned the Manager Pending Approvals Cash Advance preview modal to match the compact prototype: wider but contained dialog, ARUS Cash Advance type badge, one unified left-side details card with Request overview, Purpose and Request breakdown sections, compact two-column details/action layout and a single-column mobile fallback. The optional `Mark as previewed` action now uses the established green approval treatment with explicit hover, focus and disabled states rather than a dark-navy action.
- Superseded the earlier unsigned Manager Cash Advance preview wiring: the combined pending-approval queue now follows the signed `manager-approve` contract because Manager approval is a signature-bearing Cash Advance workflow action.
- Replaced the oversized red missing-signature warning on the Cash Advance requester review with the compact amber Action Required card from the approved prototype. The card links to signature Settings with clear hover/focus feedback; confirmation and submission remain disabled until an active signature exists, with a concise submit prerequisite hint.
- Removed the single-draft-per-requester/payment-type restriction. `PaymentRequestDraft` now supports multiple concurrent drafts for the same requester and payment type; a new save creates a new row, while continuing a saved draft carries its `draftId` and updates only that row.
- Added the prepared migration `20261103090000_allow_multiple_payment_request_drafts`, which drops the former tuple-level unique index and replaces it with a lookup index. My Requests/payment-record draft lists and sidebar counts already consume all draft rows, so each additional saved draft is represented and counted independently.
- Updated every shared Continue draft link, including single/multiple Payment Voucher and Claims, to carry the exact draft ID. Fresh create routes no longer silently restore the latest draft, preventing a second request from overwriting the first.
- Verification remains limited to static source inspection because this manual scaffold has no independent dependency manifest or runnable lint/typecheck commands.

### Previous session — 2026-11-02

- Reduced the Finance Payment Voucher transaction-proof picker footprint: the upload container, native file button, spacing, corner radius and filename text are now slightly smaller while retaining the shared dashed ARUS presentation and red required marker.
- Restyled the Finance Payment Voucher transaction-proof upload to the shared ARUS file-picker presentation: dashed rounded upload area, white bordered Choose file control, subdued filename text, navy hover state and keyboard focus outline. The required asterisk is now a separate red marker instead of inheriting the label color.
- Split the Finance signed-PV document controls into two explicit choices: the blue filename downloads the stored signed PDF, while a small `Preview` action opens it in a nested modal overlay without downloading. Opening the overlay marks the signed PV as reviewed for the existing archival prerequisite; deployments without a stored signed-PDF data URL retain the existing generated-preview fallback.
- Removed the redundant full-width green `Download signed PV` action from the Finance final-verification panel. Download is now represented by the compact blue signed-PV filename beside the separate overlay-preview action, and the obsolete green-button CSS remains removed.
- Added a conditional missing-signature prerequisite card to the Director combined approval modal for Payment Voucher and Cash Advance requests. When the signed-in Director has no saved signature, the right action rail now presents an amber `Action required` card with an accessible alert, clear explanation and a direct link to `/beta/settings/signature`; the card disappears automatically after a signature is available.
- Kept the existing approval guard and disabled-state behavior, so signature-required requests cannot be approved until the prerequisite is completed. Rejection remains available and does not require a signature.
- Added the payment-type badge to the Director modal header and corrected Payment Voucher to the ARUS navy `#07456b`. The Settings action includes hover and keyboard-focus feedback for a clearer interactive affordance.
- Verification is limited to static source inspection because this manual scaffold has no independent dependency manifest or runnable lint/typecheck commands.

### Previous session — 2026-11-01

- Synchronized Pending Processing/Pending Approvals sidebar badges with the exact combined queue rows shown on Finance, Manager and Director pages. After all payment-type data finishes loading, each combined queue publishes `allRows.length`; the sidebar consumes that authoritative count and preserves it across its polling refresh while the matching queue page is open. The badge therefore equals the sum of the visible payment-type tab counts without re-fetching every payment repository solely for counting.
- Removed the unreliable role-wide action totals from the Finance Pending Processing, Director Pending Approvals and Manager Pending Approvals hero cards. Their per-payment-type tab counts remain available for navigation and are not changed by this presentation cleanup.
- Retained the role sidebar badge for Pending Approvals and Pending Processing because it is an important navigation signal for each role. Only the large aggregate totals in queue heroes and dashboard summaries were removed; scoped sidebar, My Requests and per-payment-type counts remain visible.
- Simplified the dashboard action summary to descriptive role guidance without aggregate totals, and removed the Manager, Director and Finance "Awaiting ... action" KPI cards. Per-payment-type action cards remain intact, so users can still identify which workflow contains work without seeing contradictory grand totals.
- Removed the now-unused queue-count fetch/state logic from the Manager and Director combined queues, avoiding redundant count requests and eliminating a source of visual lag. Also removed the obsolete amber count-card CSS so the remaining hero title block keeps its normal white-card presentation.
- Updated the actual combined Director Pending Approvals modal—not only the standalone Travel Allowance route—to use the shared prototype-style Travel Allowance overview and date-grouped employee table. The modal row now retains its source `TravelAllowanceRecord`, eliminating the old per-employee date-range summary that kept appearing in Director review.
- Fixed the shared Travel Allowance grouped table for `react-hooks/immutability`: row numbering is now derived from immutable group and line indexes rather than mutating a render-scoped counter inside JSX mapping.
- Rebuilt the Travel Allowance review presentation around one shared date-grouped entry table. Manager submission review, Director approval details and the Finance detail panel now show date/project headers, each employee and meal selection, special allowance, per-entry amount, date subtotal and overall total using the canonical `travelLineTotal()` calculation.
- Matched the supplied compact two-column prototypes: Manager review now keeps request details and grouped travel entries on the left with amount/date totals and submission actions on the right; Director uses the same compact request overview and grouped breakdown beside its approval rail; Finance uses the grouped breakdown while preserving the existing TA Form preview/download card and Finance action fields unchanged.
- Removed Travel Allowance from the Manager Pending Approvals tabs, fetches, queue counts, sidebar/action counts and action handling. Travel Allowance requests are created by Managers and continue to Director/Finance without being presented back to the requesting Manager as a Manager approval task.
- Aligned Claim Finance authorization with the combined shared Finance queue. A Claim visible in that queue can now be verified, returned, payment-processed, supplied with transaction proof and completed by any Finance Admin in the same organization; the obsolete individual-Finance-assignee guard no longer blocks the active Finance user.
- Synchronized Finance-to-Director Claim handoff with the combined Director Pending Approvals queue. After Finance verifies and forwards a Claim, the action emits `estuary:director-queue-changed`; the Director page listens for that event and refreshes again whenever its window regains focus, reloading assigned approval rows, per-tab counts and the overall waiting count without requiring a manual full-page reload.
- Standardized the Director Claims filter against the shared `CLAIM_TYPES` definition. The filter remains exclusive to the Claims tab, always offers all supported Claim types, and displays their user-facing labels rather than raw enum values or only the types already present in the loaded queue.

### Previous session — 2026-10-31

- Fixed Claim Finance forwarding for legacy records whose stored state is `PENDING_FINANCE_PROCESSING` or `PENDING_MANAGER_APPROVAL`. The Claim mapper already normalized those states to `PENDING_FINANCE_VERIFICATION` for the UI, which made the Verify button appear while the repository rejected the same record. The repository guard now accepts all supported pre-Director Finance-verification states and records the transition from the actual stored state.
- Fixed the Cash Advance staged-Finance repository type error by using the actual included Prisma relation name, `ca_detail`, when deriving the recorded payment date before releasing a proof-uploaded request to reconciliation. The earlier `cash_advance_detail` name did not exist on `StoredCashAdvance` and produced two TypeScript errors.
- Extended the staged Finance lifecycle to Cash Advance and Petty Cash instead of limiting it to Travel Allowance and Claims. Cash Advance now persists `PAYMENT_PROCESSED`, then `TRANSACTION_PROOF_UPLOADED`, and only leaves Finance after an explicit release to requester reconciliation. It returns to Finance as `PENDING_FINANCE_RECONCILIATION` after requester submission.
- Split Petty Cash Finance handling into the same visible stages: record date/reference, upload Finance transaction proof, then explicitly release funds and create the Money Out entry for requester reconciliation. Added `PAYMENT_PROCESSED` to the Petty Cash domain status, combined Finance queue, legacy Finance queue, repository authorization and Finance sidebar counts.
- Kept Invoice Payment on its existing correct three-stage lifecycle (`PAYMENT_PROCESSED` → `TRANSACTION_PROOF_UPLOADED` → `COMPLETED`) rather than duplicating or replacing its working actions.
- Finance queue and sidebar refresh events now fire after Cash Advance and Petty Cash actions, keeping the combined queue and action counts synchronized. Items disappear from Finance only when another actor owns the next action: Cash Advance/Petty Cash requester reconciliation, or Claims awaiting Director decision.
- Standardized the combined Finance pending-processing lifecycle so intermediate actions remain visible instead of disappearing: payment recording keeps the item in the queue, transaction-proof upload has its own queue status, and final confirmation moves the item to Payment Records. Travel Allowance and Claims now use separate proof-upload and completion steps. Claims disappear from Finance only while awaiting the assigned Director and return after Director approval. Closing a Finance modal refreshes every payment-type queue and sidebar/action counts.
- Updated required Travel Allowance form labels so their asterisks render separately in red while the label text retains the standard ARUS navy styling. This covers request date, contact, Manager reviewer and Project Director in both form-layout branches.
- Fixed the Travel Allowance draft/new-request 404 by standardizing creation, sidebar and Continue-draft links on the existing canonical route `/beta/payment-requests/travel-allowance/new`. The canonical page now explicitly renders Manager mode because Travel Allowance creation is Manager-only.
- Applied the ARUS payment-type palette to the shared draft-confirmation badges: Payment Voucher `#07456b`, Invoice Payment `#0c6f50`, Travel Allowance `#f29221`, Cash Advance `#db224a`, Claim `#000000`, and Petty Cash `#FFFFFF`. The white Petty Cash badge uses a navy border and text so it remains visible.
- Added one shared manual-draft success interface for every supported request type. The new component centralizes the success icon, payment-type badge (`PV`, `INV`, `TA`, `PC`, `CA`, `CL`), saved location, `Draft · not submitted` state, My Requests link and clean `Create another` route.
- Replaced the Claim-only confirmation markup with the shared component, restoring the requested black `CL` badge beside `CLAIM DRAFT` and preventing future visual drift between request types.
- Wired successful manual draft saves to the shared confirmation in Claims, Invoice Payment, Travel Allowance, Petty Cash, Cash Advance and single Payment Voucher forms.
- Added equivalent draft persistence and confirmation behavior to the multiple manual Payment Voucher editor. Its snapshot identifies `creationMode: multiple`, stores all current manual rows in `PaymentRequestDraft`, restores them through the existing shared hook, and routes new work back to `mode=multiple`.
- Separated fresh Claim creation from Claim draft continuation. `/beta/payment-requests/claims/new` always opens a clean request, while the new `/beta/payment-requests/claims/draft` route explicitly restores the requester's shared `PaymentRequestDraft` snapshot.
- Saving a new Claim draft now opens a dedicated success confirmation instead of leaving the populated form active. The confirmation links to My Requests → Claims, where the shared draft already appears in the Claim card/table, and offers a separate `Create another Claim` action that returns to a clean form.
- Updated shared manual-draft routing so `Continue draft` for Claims targets the dedicated draft page. Existing draft deletion-on-success behavior remains unchanged when the resumed Claim is submitted.
- Kept Claim drafts requester-owned and exclusive to My Requests. Claim records load and merge the signed-in requester's shared Claim draft only under `scope=mine`; the normal role-wide Payment Records view excludes it for Staff, Manager, Director and Finance alike.
- Updated the My Requests Claim card to include shared Claim drafts in Total records and Require attention only when `scope=mine`. The draft confirmation now links directly to `/beta/payment-records/claims?scope=mine`, preventing the saved draft from being mistaken for a role-wide Payment Record.
- Refined the Claim draft confirmation to the compact prototype: constrained success card, saved-location and not-submitted status summary, then secondary View Claim drafts and primary Create another Claim actions.
- Added draft-specific confirmation wrapper classes with stronger CSS-module specificity so the later wide submitted-Claim confirmation rules cannot expand the draft card. The draft confirmation is capped at 520px and its summary, note and actions at 420px.
- Rebuilt the requester Petty Cash reconciliation as a clean two-column workflow matching the supplied prototype. The left card now contains the released/spent/balance equation, purchase-receipt upload, conditional unused-balance return evidence, remarks and submission action; the right card presents compact request context, planned expenses, Finance payment proof and payment progress.
- Corrected the reconciliation controls after visual review: file inputs now use the shared white rounded file-picker treatment, while the submission action uses the existing navy primary-button class with a consistent height, radius, typography, hover and disabled presentation.
- Deferred the reconciliation outcome fields until actual spending is entered. The unused-balance return card now appears only for a positive calculated balance; when the balance is zero, the no-balance declaration appears instead.
- The specialized reconciliation view is shown only to the owning requester while the record is `PENDING_RECONCILIATION`; all other Petty Cash detail and role-action views retain their existing layout and behavior.
- Aligned the multiple manual Payment Voucher editor with the already-correct single-PV form. Removed the Tax Code control, manual/SST tax inputs and Tax summary row; its voucher table now contains Account, Description, Quantity, Unit price and Total only.
- Manual bulk-PV rows normalize `taxAmount` to zero before validation, totals and continuation, preventing a restored legacy draft tax value from silently changing the submitted amount.
- Made the multiple-entry IC / identity number visibly required with the shared red asterisk. IC and bank-account validation remain mapped to their individual controls and render directly beneath the relevant field after validation is attempted.
- Added the bulk manual editor and its paired CSS module to the copy-ready generated path because the live project still contained the older tax-enabled component while the staged single-PV component had already been corrected.

### Previous session — 2026-10-30

- Fixed Claim submission failing with `EACCES: permission denied, mkdir '/app/runtime/private'`. Claim receipt, supporting-document and Finance-proof writes no longer assume the deployed application directory is writable.
- Added `ESTUARY_PRIVATE_STORAGE_ROOT` as the Claim private-storage root. Local development continues to use `<project>/runtime/private`; production falls back to the operating-system temporary directory only to prevent the immediate crash.
- The production temporary-directory fallback is ephemeral and is not the final retention configuration. Deployment must set `ESTUARY_PRIVATE_STORAGE_ROOT` to a writable persistent volume (or replace local-private storage with object storage) before relying on uploaded Claim documents across restarts or multiple instances.
- Fixed Cash Advance submission rejecting a visibly complete review. Requester position and department are session-derived metadata, so the form now supplies stable fallbacks when an account profile omits either value; the API validator normalizes those metadata fields instead of treating them as missing form controls.
- Added `requesterRole` to the Cash Advance API schema so Staff, Manager, Director and Finance requester identity is preserved instead of being stripped by Zod.
- Cash Advance API errors now expose field-specific validation details through the client rather than always showing `Complete all required Cash Advance fields.` This makes any remaining invalid bank, approval, signature or line value directly identifiable.
- Standardized new unsubmitted drafts on `payment_request_drafts`. Added `CLAIM` to the shared draft type contract and Continue-draft routing, and changed new Claim saves to persist a JSON snapshot instead of creating a normal Claim submission record in `DRAFT` status.
- Preserved legacy Claim draft editing for already-created Claim DRAFT records, while new Claim submission clears its shared draft only after the real request is created successfully.
- Added shared Claim draft rows/cards, filtering and summary counts to My Claims so a Claim draft appears as `Reference pending` / `Draft` / `Continue draft`, matching the other payment types.
- Reworked multiple Payment Voucher preview actions: Save as draft stores one batch snapshot (entry mode plus selected rows) in `PaymentRequestDraft`; Submit vouchers creates real submitted PV records directly. The shared Continue draft URL restores the saved multiple-entry rows and does not allocate PV numbers while still a draft.
- Existing normal PV/Claim rows already stored with `DRAFT` status are legacy data. They remain readable and require an explicit migration or cleanup decision; this session intentionally did not destructively delete them.

- Split Travel Allowance and Cash Advance Finance payment handling into two persisted phases. `PENDING_FINANCE_VERIFICATION`/`PENDING_FINANCE_PROCESSING` records the checked date/reference and advances to `PAYMENT_PROCESSED`; only then does the transaction-proof upload surface appear.
- Added the requested dashed, rounded upload surface with a white Choose File control, selected filename, and `PDF, JPG or PNG · maximum 2.5 MB` guidance.
- Travel Allowance proof upload records the standardized proof transition and completes the request. Cash Advance proof upload records the same standardized transition, then releases the request to requester reconciliation.
- Added `PAYMENT_PROCESSED` to Travel Allowance and Cash Advance domain statuses, combined Finance queue filters, Finance sidebar counts, and Finance dashboard action predicates so an item cannot disappear between recording payment and uploading proof.
- Corrected Dashboard Next Action URL ownership for all roles. Requester-owned work now takes priority over role queues, so Manager, Director and Finance users are not sent to their approval/processing queue when acting on their own request.
- Rejected/returned Claims, Invoice Payments, Travel Allowances, Cash Advances, Petty Cash and Payment Vouchers now open their corresponding My Requests record. `PAYMENT_REJECTED` is included alongside the existing rejected/returned statuses.
- Requester confirmation, signed-PV and reconciliation states also open the corresponding My Requests detail. Cash Advance and Petty Cash reconciliation therefore land on the record that exposes the requester action card instead of a role pending queue.
- Assigned work remains unchanged: Manager and Director actions use `pending-approvals?type=...&request=...`; Finance actions use `pending-processing?type=...&request=...`. Those combined queue components already consume the deep link and automatically open the requested record.
- Explained and repaired the dashboard/sidebar count presentation. `Pending Approvals` is deliberately role-queue-only, while `Need your action` includes both role-queue work and requester-owned My Requests work. The dashboard now displays the explicit split (`Pending Approvals` or `Pending Processing` plus `My Requests`) instead of labelling the combined total as Director/Manager/Finance queue work.
- Aligned Dashboard Manager and Director role-action predicates with the sidebar counter, including Claim assignment rules and Petty Cash/Cash Advance preview ownership. Added `PAYMENT_REJECTED` to the sidebar My Requests count so rejected Claims are not omitted.
- Applied the same count split to Manager and Finance dashboards. Finance dashboard ownership is now evaluated per payment type with the same actionable status sets used by the Pending Processing sidebar: PV generation/verification; Invoice payment/proof; Travel verification/proof; Cash Advance processing/reconciliation/proof; Petty Cash review/payment/reconciliation/proof; and Claim verification/processing/payment/proof.
- The separate live Next.js project must receive the updated dashboard file before browser verification.

### Previous session — 2026-10-29

- Repaired the three reported compile failures:
  - Payment Voucher Finance information now derives its payment reference from the stored PV number instead of accepting an optional client value that conflicts with the repository contract.
  - The legacy Finance bulk Invoice branch now uses the staged `processInvoicePaymentByFinance(id, financeId, paymentDate, paymentReference)` action instead of calling the two-argument completion action with three arguments.
  - Cash Advance `parseSummary` is exported and supports Google Drive smart-chip labels, resolved public URLs and normalized dash variants; a three-case unit-test copy is included.
- Rebuilt the returned Payment Voucher amendment review into the approved compact two-column hierarchy. Corrected request details, recipient information, payment information, breakdown and documents remain on the left. Voucher total, amount in words, assigned Director, amendment note and resubmission actions remain visible in the right rail.
- Fixed the returned-PV resubmission failure for legacy account codes such as `917-000`. Initial creation already permits a missing optional GL relation while preserving the displayed account code in the immutable snapshot; resubmission now follows the same rule instead of throwing `GL account ... was not found for this organization.`
- Preserved the important amendment guards: only a rejected PV can be amended, the original requester and organization cannot change, the assigned Director must remain valid, and the existing PV number is reused.
- Updated the primary continuity file after each meaningful fix. Copy-ready files remain under `generated`; the separate live Next.js project must receive those copies before its complete verification chain can validate them.

## Verification

- 2026-10-31 shared draft-success confirmation:
  - focused TypeScript checks for Claims, Invoice Payment, Petty Cash and Cash Advance -> pass
  - focused TypeScript checks for single and multiple manual Payment Voucher paths (`pv-database` and `pv-bulk-manual`) -> pass
  - focused Travel Allowance config remains blocked only by the scaffold's pre-existing missing `exceljs` dependency and its derived implicit-any diagnostics in the Google Sheet route; the touched form reports no focused ESLint issue
  - ESLint across the shared component and all seven integrations -> pass
  - ESLint emitted only the scaffold's environment-only React-detection and missing-pages-directory warnings
  - browser/database verification remains pending after copying the staged files into the separate live project
- 2026-10-31 Claim draft route separation:
  - focused `generated/tsconfig.claims.json` TypeScript check -> pass
  - focused `generated/tsconfig.payment-records-update.json` TypeScript check -> pass
  - focused ESLint for Claim form, shared draft hook, shared draft records and the dedicated Claim draft page -> pass
  - focused ESLint for Claim records and the Payment Records overview -> pass
  - live-project browser/database verification remains pending after copying the staged files
- 2026-10-31 Petty Cash requester reconciliation redesign:
  - focused `generated/tsconfig.petty-cash.json` TypeScript check -> pass
  - focused ESLint for the Petty Cash detail and reconciliation components using the live-project configuration -> pass
  - browser/database verification remains pending after copying the staged files into the separate live project
- 2026-10-31 multiple manual Payment Voucher tax removal and inline validation:
  - focused `generated/tsconfig.pv-bulk-manual.json` TypeScript check -> pass
  - ESLint for the bulk manual entry component -> pass
  - ESLint emitted only the scaffold's environment-only React-detection and missing-pages-directory warnings
- 2026-10-30 Claim private-storage deployment repair:
  - focused `generated/tsconfig.claims.json` TypeScript check -> pass
  - ESLint for the Claim Prisma repository -> pass
  - ESLint emitted only the scaffold's environment-only React-detection and missing-pages-directory warnings
  - persistent-volume behavior remains a deployment responsibility; the production temp fallback prevents `EACCES` but is intentionally documented as ephemeral
- 2026-10-30 Cash Advance complete-form submission repair:
  - focused `generated/tsconfig.cash-advance.json` TypeScript check -> pass
  - ESLint across the form, API client, validator, create route and resubmit route -> pass
  - only the scaffold's environment-only React-detection and missing-pages-directory warnings remain
- 2026-10-30 shared Claim and multiple-PV draft storage:
  - focused `generated/tsconfig.claims.json` TypeScript check -> pass
  - focused `generated/tsconfig.pv-database.json` TypeScript check -> pass
  - ESLint across Claim form/records, shared draft records and bulk PV flow/preview -> pass
  - ESLint emitted only environment warnings because the lightweight scaffold has no local React package or Pages directory
  - live-project browser/database verification remains pending after copying the staged files

- 2026-10-30 staged Travel Allowance and Cash Advance Finance processing:
  - focused Cash Advance TypeScript config -> pass
  - focused Dashboard TypeScript config -> pass
  - focused Travel Allowance TypeScript check reaches only the scaffold's existing Google Sheet route dependency errors (`exceljs` unavailable plus its derived implicit-any diagnostics); the updated Travel Finance route/component/repository report no error
  - ESLint across both Finance review components, APIs, repositories, routes, combined queue, sidebar counts and dashboard -> pass (environment-only React-detection and missing-pages-directory warnings)
- 2026-10-30 Dashboard Next Action routing:
  - Focused `generated/tsconfig.dashboard.json` TypeScript check using the live project's installed compiler -> pass
  - Focused `generated/tsconfig.sidebar.json` TypeScript check -> pass
  - ESLint for `generated/src/app/beta/dashboard/page.tsx` and `generated/src/app/beta/sidebar-action-counts.ts` using the live project's ESLint configuration -> pass (environment-only React-detection and missing-pages-directory warnings)
  - Re-run after Manager/Finance count synchronization -> both focused TypeScript configs pass; ESLint passes with the same environment-only warnings
  - Browser navigation remains to be verified after copying the staged dashboard file into the live project
- 2026-10-29 Payment Voucher amendment review and resubmission:
  - Focused `generated/tsconfig.pv-database.json` TypeScript check -> pass
  - ESLint for Payment Voucher review, Prisma repository, resubmit route and create flow -> pass
- 2026-10-29 three-file compile cleanup:
  - Focused `generated/tsconfig.cash-advance.json` TypeScript check -> pass
  - Focused `generated/tsconfig.pv-database.json` TypeScript check -> pass
  - Live-project ESLint before preparing the copy-ready corrections -> pass
  - Full live-project typecheck must be rerun after copying the staged files and applying `generated/FINANCE_BULK_TYPECHECK_FIX.md`
- 2026-10-29 Finance queue and Invoice Payment stage repair:
  - `generated/tsconfig.invoice-payment.json` -> pass
  - `generated/tsconfig.sidebar.json` -> pass
  - `generated/tsconfig.finance-database.json` -> pass
- 2026-10-29 requester review repairs:
  - `generated/tsconfig.invoice-payment.json` -> pass
  - `generated/tsconfig.cash-advance.json` -> pass
  - `generated/tsconfig.claims.json` -> pass
  - `generated/tsconfig.petty-cash.json` -> pass
- 2026-10-21 SQL entry tracking schema:
  - `prisma validate` -> pass
  - Prisma schema diff -> exactly matches `20261020090000_add_sql_entry_tracking/migration.sql`
  - full `prisma migrate deploy` chain against disposable PostgreSQL 18.4 -> pass
  - Prisma Client generation -> pass
  - ESLint -> pass
  - TypeScript typecheck -> pass
  - Vitest -> pass (`16 files`, `46 tests`)
- 2026-10-10 Finance request bulk processing:
  - historical verification marker retained; consult the corresponding timeline entry before claiming a current full-project pass

## 2026-10-29 — Finance queue and Invoice Payment stage repair

- Split Invoice Payment Finance work into three persisted states instead of completing everything atomically: `PENDING_FINANCE_REVIEW → PAYMENT_PROCESSED → TRANSACTION_PROOF_UPLOADED → COMPLETED`.
- Finance now verifies the auto-filled payment reference and date first, uploads the transaction receipt/proof in the next stage, and explicitly marks the record complete only after the proof exists.
- Updated the Invoice repository mapping so payment date/reference are read from the payment transition and proof is read from the proof-upload transition.
- Kept Invoice Payment records visible in the combined Finance queue while they are pending verification, payment processed, or proof uploaded. Travel Allowance, Cash Advance and Petty Cash queue filters also retain their transaction-proof-uploaded state.
- Added immediate queue and sidebar-count refresh events after Invoice Finance actions so records move between filters without disappearing or waiting for the polling interval.
- Fixed the broken Invoice Finance controls by applying consistent CSS to date, file and read-only payment-reference fields, plus recorded-payment and proof-preview surfaces.
- Optimized the Finance sidebar count path: it now skips unrelated dashboard and manual-draft requests and loads the six Finance sources in one parallel request group. Counts use the same actionable status sets as the combined queue.
- Verification: `generated/tsconfig.invoice-payment.json`, `generated/tsconfig.sidebar.json`, and `generated/tsconfig.finance-database.json` pass TypeScript.

## 2026-10-29 — Travel Allowance approval amount repair

- Fixed the combined Manager Pending Approvals Travel Allowance review so every breakdown row uses the canonical `travelLineTotal()` calculation (meal rates plus special allowance) instead of omitting the amount.
- Fixed the combined Director Pending Approvals Travel Allowance review so ordinary meal requests no longer display `RM 0.00`; the previous mapping incorrectly used only `specialAllowance`.
- Director Travel Allowance details now group repeated lines by employee, merge distinct travel dates into a first-to-last date range, combine project/reason/meal context, show the number of underlying entries, and display the employee subtotal.
- Changed the manual Travel Allowance `Special allowance (RM)` control from a browser spinner number field to a decimal text field with a `0.00` placeholder. It accepts at most two decimal places while continuing to store a non-negative numeric value in the request model.
- The request overview continues to show the complete Travel Allowance grand total from the persisted record.
- Verification: `generated/tsconfig.manager-ui.json` passes TypeScript. The broader Travel Allowance config reaches unrelated pre-existing errors in the Google Sheet route (`exceljs` unavailable in this manual scaffold) and the legacy finance-complete copy file; no new error was reported for the changed approval components.

## 2026-10-29 — Payment Voucher Finance signing and archive flow

- Kept Payment Voucher ownership inside `payment-voucher/components/finance/finance-payment-panel.tsx`; the combined Finance Pending Processing queue only imports `FinanceProcessingPanel` from that file. Removed the redundant `finance-processing-panel.tsx`/CSS pair from the copy-ready tree.
- Corrected the unified Finance Pending Processing PV overlay so `Generate PV` is shown only for `APPROVED_FOR_PAYMENT` and `FINANCE_PROCESSING`.
- The signing stages are now read-only for Finance and explain whether the external recipient must sign or the original requester must verify the signed PV.
- `PENDING_FINANCE_VERIFICATION` now displays signed-PV metadata and a signed-PV download action, requires a PDF/JPG/PNG transaction proof (maximum 10 MB), and requires an explicit archive/lock confirmation.
- `Archive and complete PV` stores the transaction-proof filename, calls the existing Finance completion endpoint, notifies the requester and explains that the completed record is available in Payment Records.
- Finance can return an invalid signed PV with mandatory correction remarks. Existing bank-rejection behavior remains on the initial generation stage.
- The signed-PV filename in final Finance verification is a blue document chip. It opens the stored signed PDF URL in a new tab, while the separate Download signed PV action remains available.
- Fixed the final Finance archive guard: `PENDING_FINANCE_VERIFICATION` may now append transaction-proof metadata and remarks without reopening or modifying the locked payment date/reference. Both Prisma and local fallback repositories require proof before completion.
- Recipient reference now follows the assigned PV number for new, amended and mapped historical records. Finance can preview both uploaded and digitally generated signed PDFs by clicking the filename chip; archival confirmation remains disabled until that preview succeeds.
- Intended workflow: `Finance generates PV and payment reference → requester sends PV externally → external recipient signs → original requester verifies and returns it → Finance downloads/verifies signed PV and uploads transaction proof → Finance completes, archives and locks the PV`.
- MCP server layer: built alongside each phase (not a final phase).
- Docker from day one: Lightsail -> ECS with no code changes when commercializing.
- Everyone can submit.
- Submitter selects the approver from the live staff directory.
- Same-person manager/director is allowed.
- Finance admin can override anything.
- If manager approval is blocked, director approval can stand as the fallback.
- Director submitter behavior is toggleable: auto pass-through or require another director.
- Urgent bypass is allowed, but still requires director approval and stays visibly flagged for finance.
- Recipient reminder loop can continue indefinitely; rejected signed PVs return to pending signature.
- Document retention can be treated as permanent.
- Do not hardcode workflow copy, email wording, or theme direction into rigid code paths.
- Reference data, placeholders, and policy surfaces should remain easy to change.
- The POC should prove architecture and control surfaces, but it must still feel like a real product surface in the browser rather than an internal config sandbox.

### Testing Tracker Update (2026-10-29)

- Updated workbook: `outputs/estuary-testing-tracker/Estuary_Testing_Tracker_Updated.xlsx`.
- Added explicit numbered test steps and measurable expected results for every functional test case.
- Functional coverage now contains 128 tests: Payment Voucher 27, Invoice Payment 18, Travel Allowance 19, Cash Advance 25, Petty Cash 19, and Claims 20.
- Added the multiple-Payment-Voucher manual-entry flow to the Payment Voucher tab. The new cases cover building several independent vouchers in one session, saving and restoring the correct multiple-entry draft mode, validating each voucher during review, and submitting separate PV workflow records for Staff, Manager and Finance requesters.
- Added a dedicated `Non-Functional` tab with 24 cases covering performance, page/modal load time, larger data volumes, reliability, security, accessibility, responsive layout, browser compatibility, uploads, observability, concurrency, scalability, and privacy.
- Updated the Overview formulas and totals, preserved the Bug Log, and retained status/severity dropdowns and conditional formatting.
- Verification: recalculated and exported the workbook, confirmed the Payment Voucher total of 27 and Overview total of 128 functional tests, scanned formulas with zero formula errors, and visually reviewed the updated Payment Voucher sheet.
- Travel Allowance clarification: only Managers may create Travel Allowance requests. The tracker now uses Manager for every requester/form case, covers both single-employee and multi-employee submission, and contains no Staff requester role for Travel Allowance.
- Requester-role coverage is split into separate test rows for easier defect tracking. Payment Voucher covers Staff, Manager and Finance requesters. Invoice Payment, Cash Advance, Petty Cash and Claims cover Staff, Manager, Director and Finance requesters. Claims requester cases explicitly verify direct routing to Finance Verifying.

### Request Review And Requester Access Update (2026-10-29)

- Rebuilt the Invoice Payment pre-submission review as a compact two-column surface: request, payment and document details remain on the left; the requested amount, next-step explanation and submission actions are on the right.
- Rebuilt the Cash Advance review with the same hierarchy: request, approval, payment account and line items on the left; total, signature declaration, confirmation and actions on the right.
- Removed stale Staff-only client validation from Invoice Payment and Cash Advance. The Cash Advance database path now accepts any active organization member while still requiring the active signature and configured approvers.
- Added requester-role data to new Invoice Payment and Cash Advance submissions. Petty Cash and Claims already persist the signed-in requester role; Petty Cash now explicitly validates the Director requester path.
- Verification in this scaffold: `tsconfig.invoice-payment.json` passed and `tsconfig.cash-advance.json` passed. This workspace remains copy-ready only; no browser or database end-to-end run was available here.
- Follow-up CSS Module repair: replaced the pure `dt` and `dd` selectors in `invoice-payment-review.module.css` with `.grid dt`, `.terms dt`, `.grid dd` and `.terms dd`. The Invoice Payment TypeScript check still passes and the stylesheet no longer contains those pure selectors.

### Claims And Petty Cash Review Repair (2026-10-29)

- Rebuilt the Claims and Petty Cash pre-submission reviews as compact two-column cards matching the approved prototype hierarchy. Request summaries and line-item tables are on the left; totals, workflow guidance and actions remain visible on the right.
- Replaced immediate numeric coercion in Claims amount/mileage and Petty Cash amount inputs with decimal text controls. Intermediate decimal input such as `35.` is preserved while typing, so `35.50` no longer collapses into `3550`.
- Refined the Petty Cash policy total: the neutral total bar remains unchanged when the RM300 limit is exceeded, only the monetary total becomes red, and the misleading green success check was removed.
- Removed synchronous state updates from the Claims and Petty Cash decimal-control effects. Decimal text remains locally controlled without triggering the `react-hooks/set-state-in-effect` ESLint rule.
- Aligned the Petty Cash API schema with the visible form and domain policy: requester position and the legacy hidden supplier field are no longer mandatory. Required contact, routing, expense details, account, division, amount and role-aware approver checks remain enforced.
- Confirmed the existing requester routing accepts Staff, Manager, Director and Finance for both Claims and Petty Cash. Petty Cash continues to require an independent reviewer when submitted by Finance.
- Verification in this copy-ready scaffold: `tsconfig.claims.json` passed and `tsconfig.petty-cash.json` passed. Browser submission and database verification remain for the live Next.js project after copying.

### Payment Voucher Inline Identity Validation (2026-10-29)

- Moved single-PV IC/identity and bank-account validation messages from the page alert to the corresponding fields. Invalid controls now receive `aria-invalid`, a red border and an accessible inline error message.
- Applied the same field-level treatment to every manually entered voucher in the multiple-PV accordion. Identity/account errors are removed from the general voucher error list so they are not duplicated above or below the form.
- General validation and submission failures remain in their existing page/card notices because they cannot be assigned to one identity field.
- Updated the external recipient Payment Voucher action label from `Download PDF` to `Download PV`; its existing download behavior is unchanged.

### Baseline Files and Routes

- `README.md` - updated quickstart and POC principles
- `src/app/(prototype)/` - routed prototype pages for dashboard, new voucher, approvals, finance, settings, and voucher detail
- `src/app/_components/prototype-app-shell.tsx` - shared in-app navigation shell with dummy user switching
- `src/app/_components/prototype-screens.tsx` - product-facing MVP screens, including issuing, approval, finance, verification, and export actions
- `src/app/_components/recipient-signature-screen.tsx` - recipient-facing signature capture surface
- `src/app/recipient/[token]/page.tsx` - public local recipient-sign route
- `src/app/api/v1/prototype/payment-voucher-pdf/route.ts` - live PDF generation endpoint for the current draft
- `src/app/api/v1/prototype/workflow/route.ts` - workflow action endpoint for issue / approve / pay / sign / verify / export
- `src/lib/prototype/payment-voucher-pdf.ts` - PDF layout generator for payment vouchers
- `docs/References of existing documents/createspace-DESIGN.md` - design guide now reflected in the shell fonts, color system, and screen styling
- `src/data/prototype/prototype-state-repository.ts` - local filesystem-backed voucher workflow repository, outbox writer, and export handler
- `src/data/prototype/` and `src/domain/prototype/` - config-driven POC model and workspace view
- `src/lib/prototype/voucher-calculations.ts` - shared totals and line-item calculation helpers used by UI and PDF generation
- `src/lib/template/` - placeholder interpolation helper
- `/api/v1/prototype/workspace` - shared API view of the prototype workspace
- Existing bootstrap route remains at `/api/v1/system/bootstrap`
- `docs/References of existing documents/` - legacy PV manual and PV template references
- `tests/e2e/payment-requests.spec.ts` - smoke for browse -> create -> detail on payment-request module routes (currently passing)

## Current State — 2026-10-28 drafts inside payment-type records

- Fixed missing owner drafts caused by depending on the optional `?scope=mine` query string. Payment Voucher, Invoice Payment, Cash Advance and Petty Cash now load the signed-in requester's Prisma draft on their payment-type record pages even when that query string is absent. Travel Allowance uses the same robust behavior when a Manager has a draft.
- Confirmed the live draft API currently returns the requester's four saved drafts: Payment Voucher, Invoice Payment, Cash Advance and Petty Cash.
- Removed the separate yellow `Saved drafts` section from the My Requests landing page.
- Prisma-backed manual drafts now appear inside their corresponding Payment Voucher, Invoice Payment, Travel Allowance, Cash Advance or Petty Cash record list, matching the existing Claim draft experience.
- The existing Status filter shows these records for `All statuses` or `Draft`; Search, Month and Exact date filters also apply to drafts.
- List view uses one combined table and one header for draft and submitted records across Payment Voucher, Invoice Payment, Travel Allowance, Cash Advance and Petty Cash; no second draft table is rendered.
- Grid view now places draft cards in the same two-column grid as submitted cards, with matching card sizing. Invoice, Travel Allowance, Cash Advance and Petty Cash use four desktop summary cards in one row, and draft action cells prevent `Continue draft` from wrapping or overlapping.
- Fixed the Payment Voucher grid wrapper so its draft card is a direct child of the same two-column grid as submitted PV cards; it no longer expands across the full records container.
- Standardized draft-card hierarchy across Payment Voucher, Invoice Payment, Travel Allowance, Cash Advance and Petty Cash: pending reference/status header, payment-type title and explanation, a shaded Updated/Status details panel, and a bottom-aligned Continue draft action.
- The shared Continue draft action is now right-aligned and uses a smaller font across all five payment types. Draft list timestamps consistently show the date on the first line and time beneath it, matching the Payment Voucher list hierarchy.
- Invoice, Travel Allowance, Cash Advance and Petty Cash list tables now use the available card width with fixed-layout columns, wrapping content where necessary instead of forcing desktop horizontal scrolling. Draft action cells were narrowed so Continue draft fits within the table.
- Matched the non-PV action columns to the organized Payment Voucher table: Invoice, Travel Allowance, Cash Advance and Petty Cash now reserve 150px for the final action, keep its horizontal padding inside that width and constrain both Continue draft and submitted-record buttons to the cell so they cannot clip at the right border.
- Payment Records status badges for Payment Voucher, Invoice Payment, Travel Allowance, Cash Advance and Petty Cash now keep all label text inside a fully rounded pill, including long Finance and approval labels.
- Payment Voucher Continue draft links now include an explicit draft mode. Single-form snapshots open `/beta/payment-vouchers/new?draft=1&mode=single` directly in the restored single editor; snapshots carrying bulk/manual rows or a spreadsheet/manual entry mode open the multiple-PV workspace instead. Existing submitted bulk draft records remain separate Payment Voucher records and continue through their record-specific links.
- Separated fresh requests from draft continuation across all manual forms. Ordinary `/new` routes no longer auto-restore a saved Prisma draft, so a requester can keep one draft and start/submit a separate clean request. Continue draft links now carry `?draft=1`; only that explicit route restores the snapshot. A fresh request does not receive the existing draft ID, so submitting it does not delete the retained draft.
- Draft rows/cards show `Continue draft` and return the requester to the correct form. Manager Travel Allowance drafts retain their Manager-specific form route.
- Per-type visible-record, draft and attention totals include the saved draft. Empty and pagination states no longer conflict when a filtered result contains only a draft.
- Claims were not changed because Claim drafts are already stored and displayed as native Claim records.
- Copy manifest: `generated/PAYMENT_TYPE_DRAFT_RECORDS_COPY_FILES.md`.
- Verification: focused TypeScript and ESLint checks pass.

## Current State — 2026-10-28 Cash Advance bank options

- Replaced both Cash Advance Bank name free-text fields with a standardized dropdown sourced from `shared/constants/payment-options.ts` via `BANK_NAME_SELECT_OPTIONS`.
- Existing records, restored Prisma drafts and Google Sheet values are normalized case-insensitively to the shared bank option value, so legacy values such as `Maybank` restore as `MAYBANK` instead of appearing blank.
- The dropdown is applied consistently to the manual form and the Google Sheet review/edit state.

## Current State — 2026-10-28 amount input presentation

- Claims Amount (RM) and Petty Cash Estimated amount (RM) now use decimal text inputs instead of browser number controls.
- Both fields display the `0.00` placeholder, retain numeric conversion for existing totals/validation, and use `inputMode="decimal"` to show an appropriate mobile keyboard without spinner arrows.
- The Claims mileage kilometre field follows the same spinner-free decimal text-input pattern and displays the `0.1` placeholder while retaining the existing mileage calculation.

## Current State — 2026-10-28 Finance pending-count synchronization

- Fixed the stale Finance `Pending Processing` sidebar badge and `Waiting for Finance` hero total.
- Both totals now use the same live queue rules as the six tabs: Payment Voucher, Petty Cash, Invoice Payment, Travel Allowance, Cash Advance and Claims.
- The displayed total is the sum of the visible per-type tab counts; for the reported data this is `5 + 3 + 1 + 2 + 1 + 53 = 65`, rather than the stale dashboard-summary value of `44`.
- The hero count remains a placeholder until both Payment Voucher and non-PV requests finish loading, avoiding a temporary partial count.
- Copy manifest: `generated/FINANCE_PENDING_COUNT_SYNC_COPY_FILES.md`.

## Current State — 2026-10-28 Finance actions from Payment Records

- Finance users now receive the shared yellow `Action required` card in Payment Records whenever the current status belongs to Finance.
- Added the missing Payment Voucher integration and recognized `FINANCE_PROCESSING` as Finance-owned work.
- The `Pending Processing` button routes with `type` and `request` query parameters; the combined Finance queue automatically selects the correct payment type and opens the specific record overlay.
- Completed records and records owned by another role do not show the Finance action card.
- Copy manifest: `generated/FINANCE_PAYMENT_RECORD_ACTION_COPY_FILES.md`.
- Verification: focused Payment Records TypeScript check passes.

## Current State — 2026-10-28 Google Drive receipt chips

- Standardized Claim and Cash Advance reconciliation receipt references with the shared `DocumentReferenceChip` UI.
- Google Sheets import accepts both plain Google Drive URLs and converted smart chips.
- For smart chips, the visible chip text is preserved while clicking opens the resolved underlying Google Drive URL; plain URLs remain valid and clickable.
- Uploaded Claim receipt documents also use the same chip presentation with their filename.
- Copy manifest: `generated/GOOGLE_DRIVE_RECEIPT_CHIP_COPY_FILES.md`.
- Verification: focused Cash Advance and Claims TypeScript checks both pass.

## Current State — 2026-10-28 Payment Records status layout

- Removed status-dot bullets from Payment Voucher, Invoice Payment, Travel Allowance, Cash Advance, Claims and Petty Cash Payment Records list badges.
- Reserved independent status and action column widths, constrained long badges to their own cells and enabled horizontal table overflow where necessary.
- This prevents long status labels from overlapping or being hidden underneath `View record`, `Open action` or equivalent action buttons.
- Copy manifest: `generated/PAYMENT_RECORD_STATUS_LAYOUT_COPY_FILES.md`.

## Current State — 2026-10-28 Cash Advance typecheck synchronization

- Fixed the 25 reported TypeScript errors across the legacy bulk components and Cash Advance UI by synchronizing the shared domain/API contracts.
- Restored typed compatibility fields for Cash Advance account codes, reconciliation receipt labels, requester role and optional Manager preview timestamp.
- Added Travel Allowance supporting-document links and approval-only query typing for Invoice Payment and Travel Allowance.
- Added safe legacy Finance bulk guards: Invoice Payment, Travel Allowance and Cash Advance cannot be completed without the required transaction proof and direct users to the combined Finance Pending Processing queue.
- Copy manifest: `generated/CASH_ADVANCE_TYPECHECK_FIX_COPY_FILES.md`.
- Verification: the exact live source tree was typechecked using path overrides to these five corrected files; TypeScript completed with zero errors.

## Current State — 2026-10-28 non-PV confirmation trackers

- Standardized the requester submission confirmation card to a white background for Invoice Payment, Travel Allowance, Cash Advance, Petty Cash and Claims; Payment Voucher is intentionally unchanged.
- Updated each confirmation workflow tracker to show `Payment transaction proof uploaded` before final completion or reconciliation.
- Cash Advance now shows proof upload before reconciliation; Petty Cash shows proof upload, requester reconciliation and Finance completion as separate stages.
- Copy manifest: `generated/NON_PV_CONFIRMATION_TRACKING_COPY_FILES.md`.
- Verification was limited to source inspection because this manual scaffold has no dependency manifest or runnable lint/typecheck command.

## Current State — 2026-10-28 Cash Advance reconciliation drafts

- Added a Prisma-backed `Save as draft` action to Cash Advance reconciliation, using `SAVE_RECONCILIATION_DRAFT` transition metadata on the specific Cash Advance submission.
- Only the latest draft is retained per request, it restores when reconciliation is reopened, and it is removed when the requester submits reconciliation to Finance.
- Draft reconciliation content is excluded from submitted-detail, progress and PDF-form displays.
- Restyled the requester reconciliation `Action required` card in yellow and changed `Start reconciliation` to a white button.
- Copy manifest: `generated/CASH_ADVANCE_RECONCILIATION_DRAFT_COPY_FILES.md`.
- Verification was limited to source and route inspection because this manual scaffold has no dependency manifest or runnable lint/typecheck command.

## Current State — 2026-10-28 Claims proof-upload and completion split

- Claims retain their agreed routing for every requester role: submission goes directly to Finance verification, then to the assigned Director for approval/rejection, then back to Finance for payment.
- Separated `Payment transaction proof has been uploaded` from final `Completed` in the Claim workflow and requester-visible progress tracker.
- Changed the requester confirmation and six-stage tracking card to a consistent white background.
- Removed the obsolete shared role queue component from the generated copy and redirected the legacy Director/Finance Claims index routes to `?type=CL` in their combined queues.
- Uploading Finance transaction proof now records an `UPLOAD_TRANSACTION_PROOF` transition to `TRANSACTION_PROOF_UPLOADED`, followed by a `COMPLETE` transition to `COMPLETED`.
- Existing closed Claims carrying the former terminal `TRANSACTION_PROOF_UPLOADED` state are normalized as completed for backward compatibility.
- Updated Claim queue processed counts, Payment Records completion/download logic, status styling and SQL Entry Tracker completion filtering.
- Copy manifest: `generated/CLAIMS_TRANSACTION_PROOF_WORKFLOW_COPY_FILES.md`.
- Verification was limited to source and call-path inspection because this manual scaffold has no dependency manifest or runnable lint/typecheck command.

## Current State — 2026-10-28 Transaction-proof workflow milestone

- Added the standardized `TRANSACTION_PROOF_UPLOADED` status compatibility to Invoice Payment, Travel Allowance, Cash Advance and Petty Cash.
- Invoice Payment, Travel Allowance and Cash Advance Finance actions now require a PDF/JPG/PNG transaction proof, persist it in workflow transition metadata and record the standardized proof-upload transition before the next/final state.
- Petty Cash reuses its existing mandatory Finance payment-receipt upload and `FINANCE_VERIFIED` workflow state for this milestone; no duplicate upload control was added.
- Added `Payment transaction proof uploaded` immediately before final completion in requester-visible Payment Records progress trackers.
- Cash Advance places the milestone after Finance Payment and before Reconciliation. Petty Cash maps its existing `FINANCE_VERIFIED` stage to the proof-upload milestone before reconciliation.
- Updated status badge styling and role-action detection for the new stage.
- Claims and Payment Voucher were deliberately left unchanged for the later Claims workflow revision and the existing PV-specific flow.
- Copy manifest: `generated/TRANSACTION_PROOF_WORKFLOW_COPY_FILES.md`.
- Source inspection confirmed the updated API call signatures and Finance UI call sites. Full lint/typecheck verification is unavailable because this manual scaffold has no dependency manifest or runnable verification command.

## Current State — 2026-10-28 Payment Records role action routing

- Added a shared, role-aware Payment Records action card under `generated/src/features/payment-records/components/shared`.
- Integrated it into Invoice Payment, Travel Allowance, Cash Advance, Claim and Petty Cash record detail views.
- The card appears only when the signed-in Manager, Director or Finance user owns the record's current pending stage. Completed and non-owned stages remain informational and show no action card.
- Manager and Director assignment IDs are respected. Finance actions are limited to standardized Finance workflow statuses.
- Each CTA deep-links to the relevant combined queue and auto-opens the matching request using `?type=...&request=...`.
- Existing requester correction/reconciliation actions remain intact.
- Payment Voucher retains its existing direct role-action panels because its record detail is served by the separate Payment Voucher detail workflow.
- Copy manifest: `generated/PAYMENT_RECORD_ACTION_CARD_COPY_FILES.md`.
- Verification in this manual scaffold was limited to source inspection and route/query consistency; this workspace has no dependency manifest or runnable typecheck/lint command.

## Current State — 2026-10-27 (Latest Session)

### Draft action styling and Cash Advance form hierarchy

- Standardized the manual-form draft action rows across Payment Voucher,
  Invoice Payment, Travel Allowance, Cash Advance, Petty Cash and Claims.
- `Save as draft` now uses a white background, bordered secondary treatment and
  no shadow; action rows use a visible 12px gap before the primary Continue
  button.
- Cash Advance now follows the Travel Allowance page hierarchy: request title
  and description first, Manual form / Google Sheet link tabs second, and the
  selected form content below.
- The Cash Advance heading is now presented directly on the page, matching the
  simpler Claims composition. The separate hero-card border/background and
  form-card shadow were removed so the page reads as one main form surface with
  section dividers instead of stacked cards.
- Cash Advance Director approver fields now span the full form width in manual
  and Google Sheet-assisted entry. The form-specific draft action keeps a white
  background even against later compact-form CSS overrides.
- Payment Voucher manual-form footer buttons now use smaller 12px typography,
  reduced padding and a 40px minimum height.
- Cash Advance required fields now show red asterisks. Claims contact and final
  approving Director now share one row and show red required markers. Petty
  Cash's Staff manager reviewer spans the full form width, while Travel
  Allowance manager reviewer and Project Director share one row.
- Copy the updated Cash Advance form plus the affected payment-type CSS modules.

### Cash Advance review prop alignment

- Fixed the Cash Advance form's review component call to pass
  `requesterName` instead of the removed `staffName` prop, matching the current
  `CashAdvanceReview` interface and resolving TS2322.
- Copy the updated Cash Advance Staff form.

### Prisma draft reminders in My Requests

- Generic Prisma-backed drafts now increase the requester's `My Requests`
  sidebar badge immediately after Save as draft; deleting the draft after final
  submission refreshes and reduces the count.
- The My Requests landing page now contains a Saved drafts panel with payment
  type, last-saved time and a direct Continue draft link. Drafts are also
  included in personal payment-type totals and attention counts.
- Claims continue to use their existing Submission-backed Draft records and are
  not duplicated in the generic draft count.
- The manual-drafts GET endpoint can now list every generic draft for one
  organization/requester while retaining the existing single-type restore mode.
- Copy the updated manual draft API/repository/hook, sidebar action-count source,
  My Requests page and Payment Records CSS listed in the manual draft guide.
- The current live-owned single Payment Voucher form and create flow were copied
  into the generated package and integrated with the shared Prisma draft hook.
  Payment Voucher text fields and voucher lines restore from the draft; browser
  file inputs must be reselected. The create flow deletes the draft only after
  final submission succeeds, not when entering preview.

### Cash Advance reconciliation entry choice

- Added a centered `OR` divider between the manual Summary of Cash Spent table
  and the Appendix A Google Sheet retrieval panel.
- The divider communicates that requesters may either enter reconciliation
  expenses manually or retrieve them from the sheet; the retrieved rows replace
  the current manual expense rows through the existing Apply action.
- Copy the updated Cash Advance reconciliation component and shared Cash Advance
  CSS file.

### Payment Voucher Google Sheet progressive action

- The bulk Payment Voucher `Continue to preview` action is now hidden while no
  validated sheet data is loaded.
- It appears only after `Load Google Sheet` successfully returns and produces at
  least one parsed Payment Voucher row. Editing the URL clears the loaded rows
  and hides the action again, preventing requesters from advancing with stale
  sheet data.
- Copy `generated/bulk-csv-upload-panel.tsx` to the live Payment Voucher bulk
  component path.

### Claims Google Sheet layout refinement

- Moved the Manual form / Google Sheet link selector below the New Claim Request
  title and description so the page hierarchy matches the Payment Voucher entry
  interface.
- Changed only Google Sheet Step 2 (Paste the matching completed sheet) to a
  white background while preserving its border, spacing and numbered badge.
- Copy the updated `claim-form.tsx`, `claim-google-sheet.tsx` and
  `claims.module.css` files from the generated Claims component folder.

### Manual payment-request Save as draft package

- Added `generated/MANUAL_FORM_DRAFT_COPY_FILES.md`, a reusable `use-manual-form-draft.ts` hook, a manual-draft API/repository and a dedicated Prisma model/migration.
- Invoice Payment, Travel Allowance, Cash Advance and Petty Cash now show `Save as draft` beside `Continue to review`, restore requester/type-scoped drafts from PostgreSQL and clear them only after successful submission.
- Petty Cash and Claims now have an explicit review step before final submission. Claims continue using the existing database-backed Claim draft API.
- The initial browser-local implementation was replaced after confirming that drafts must work through Prisma. The new `PaymentRequestDraft` model stores incomplete JSON snapshots outside `Submission`, preventing drafts from entering approval queues or breaking type-specific queue mappers.
- The included `20261027_payment_request_drafts` migration creates one draft per organization, requester and payment type. Afiq or another authorized database operator must deploy it and regenerate Prisma Client; no migration was executed from this manual workspace.
- The generated scaffold does not contain the live Payment Voucher manual form. The copy guide includes the exact shared-hook integration pattern, but the live Payment Voucher form still requires a targeted edit before this behavior is complete across all six types.
- Claims remain on their existing Prisma draft path rather than duplicating data in the generic table. Full live-project Prisma generation, typecheck, lint and browser/database testing remain required after copying.

### Administration database change request for the authorized DBA

- Added `generated/ADMINISTRATION_PRISMA_DATABASE_CHANGE_REQUEST.md` as the detailed handoff for Afiq or another authorized database administrator.
- The document separates Prisma model additions, the SQL migration, initial claim-policy seeding, existing employee/programme/accounting-code mapping, administrator authorization, deployment order, read-only validation queries and required deployment evidence.
- It makes clear that only `admin_claim_policies` is a new table; employee, programme and accounting data continue to use the existing `User`/membership/role, `Project` and `GlAccount` models.
- No migration was run from this workspace and no database data was changed.

### Estuary testing tracker workbook

- Created `outputs/estuary-testing-tracker/Estuary_Testing_Tracker.xlsx` as the project-specific manual QA tracker.
- The workbook contains 125 test cases across authentication, authorization, combined role navigation and deep links, Manager/Director/Finance overlays, all six payment types, Claims workflow, Payment Voucher proof and bank-rejection handling, Petty Cash reconciliation, Travel Allowance multi-employee rules, records, requests, Prisma-backed Administration, notifications, documents, responsive UI, accessibility, performance, build quality and regression.
- Included a formula-driven Dashboard, controlled dropdowns and conditional formatting, a 100-row Defects register, release gates and reusable controlled lists. All cases start as `Not Started`; the dashboard currently shows 125 total tests and zero logged defects.
- Export and formula inspection completed successfully with no spreadsheet formula errors. Every worksheet was rendered and visually checked for readable headers, widths and layout.

### Prisma-backed System Administration copy package

- Added `generated/ADMINISTRATION_PRISMA_COPY_FILES.md` and seven copy-ready implementation files for moving Administration away from hardcoded constants, `betaAccounts` directory data and browser `localStorage` persistence.
- Reused the existing Prisma data model instead of duplicating master data: programmes map to `Project`, accounting codes to `GlAccount`, and employees to `User` + `UserOrgMembership` + `UserOrgRole`.
- Extended membership data with the employee joining date and primary programme, extended projects with an assigned manager, and added one organization-level `AdminClaimPolicy` model for Medical/PD limits and proration.
- Added a migration, Prisma repository and `/api/v1/administration/settings` GET/PUT route. Writes are restricted to active OWNER or DIRECTOR memberships and directory removals suspend/deactivate records rather than deleting historical references.
- Updated the copy-ready Administration page and client data layer to load/save through the API. Accounting option consumers can continue using `useAdminAccountingOptions`, which now reads active database GL accounts.
- The live project was not modified for this feature because the user requested manual-copy files. Prisma formatting and validation passed, Prettier completed, and syntax transpilation passed for all five TypeScript/TSX implementation files. Run Prisma Client generation, migration deployment, full typecheck and lint after copying.

### Live-project typecheck recovery

- Removed the obsolete `showProcessingDetail` callback from the legacy Finance page after its `onProcessingStarted` prop was removed. Focused ESLint and the full TypeScript check both pass with zero diagnostics.
- Fixed all 44 TypeScript errors reported by the live project at `C:\Users\hp\OneDrive\Documents\Estuary-main`.
- Regenerated Next.js route types with `next typegen`, clearing 20 stale validator imports for legacy pages and API routes that had already been removed.
- Corrected Cash Advance Manager preview persistence and queue scope typing, including the `approvalOnly` query contract.
- Aligned Claims with its current Finance verification → Director decision → Finance payment statuses, restored the compatibility policy surface used by remaining legacy screens/tests and restored exported Google Sheet parsing with smart-chip URL resolution.
- Aligned Petty Cash Finance inputs so payment reference is required while payment proof remains optional at the initial Finance verification stage.
- Updated the legacy Finance PV page to use the current `FinanceProcessingPanel` export and corrected remaining bulk-processing call signatures.
- Synchronized the 13 affected files that exist in `generated/src` so the copy-ready scaffold matches the verified live source. The two legacy bulk components changed only in the live project and remain cleanup candidates rather than new generated copy files.
- Verification passed on 26 October 2026: `next typegen` completed successfully and `tsc --noEmit --pretty false` exited with code 0 and no diagnostics.

### Obsolete payment workflow file audit

- Added `generated/OBSOLETE_PAYMENT_WORKFLOW_FILES.md` with a conservative cleanup inventory for the merged Manager, Director and Finance navigation.
- Old role-specific list routes and their queue components are cleanup candidates after all links move to the unified routes. Old PV bulk routes/components are also candidates after bulk URL references are removed.
- The requested deletion list covers 15 old role-specific queue pages, their dedicated queue components, the shared Claims role queue after both remaining Claims list pages are gone, and the three legacy PV bulk workflows with their shared bulk CSS.
- The three older PV landing pages still have known internal links and should be converted to redirects before deletion.
- Payment-specific Finance review components must remain because the unified Finance overlay imports them directly. Dynamic detail routes should remain until notification and deep-link auditing is complete.
- No source files were deleted during this audit.

### Payment Voucher next-process description colour

- Changed the Payment Voucher Current Next Process description (`Record the payment…`) to neutral grey `#71839a`, normal casing and medium weight. The process title remains dark navy.
- Increased selector specificity and added explicit typography overrides because a global action-panel rule prevented local font-size changes from taking effect. The description now renders at `10px` with a `1.4` line height.
- Copy the updated `finance-payment.module.css` from the Finance Pending Processing copy guide.

### Finance labels, PV confirmation and legacy Claims visibility

- The Payment Voucher processed-payment checkbox and sentence now use a centered, non-wrapping row so the confirmation stays on one line.
- Finance queue filters now say `Finance processing`, `Finance verifying`, `Finance reconciliation`, `Finance payment is processed`, and `Finance payment transaction proof has been uploaded`.
- The shared standardized status vocabulary now prefixes the processed and proof-uploaded labels with `Finance` for clearer ownership.
- Claims missing from Finance Pending Processing were traced to workflow migration and stale assignment: legacy `PENDING_MANAGER_APPROVAL` and `PENDING_FINANCE_PROCESSING` states are normalized to `PENDING_FINANCE_VERIFICATION`; legacy `PAID` and `COMPLETED` are normalized to their current equivalents.
- Finance Claim queries include active Finance workflow states regardless of a stale legacy assignee. Claims with uploaded transaction proof can be identified by the new Finance proof-uploaded filter.
- Copy the updated Finance queue, PV CSS and standardized status file from `generated/FINANCE_PENDING_PROCESSING_COPY_FILES.md`, plus the Claims Prisma repository from `generated/CLAIMS_FINANCE_DIRECTOR_WORKFLOW_COPY_FILES.md`.
- Prettier and focused TypeScript syntax transpilation passed. Full live-project lint, database migration verification and browser testing remain required after copying.

### Petty Cash reconciliation evidence and balance confirmation

- Petty Cash continues to use its two-stage evidence model: Finance payment proof when funds are released, followed by the requester's multiple purchase receipts and optional returned-balance transaction proof during reconciliation.
- The Finance detail view now labels and lists all purchase receipts separately and identifies the returned-balance proof explicitly.
- When the requester reports a positive returned balance, Finance must tick a confirmation that the money was received before `Verify and complete` becomes available. The same validation is enforced in the action handler.
- When the returned balance is RM0, no receipt-of-balance checkbox is required; Finance instead sees guidance to review the no-balance declaration and purchase receipts.
- Invoice Payment, Travel Allowance and Claims retain their existing payment-reference and transaction-proof flow. Cash Advance retains its separate reconciliation workflow.
- Copy the updated Petty Cash Finance review and CSS listed in `generated/PETTY_CASH_IMPLEMENTATION_FILES.md`. Prettier and focused TypeScript syntax transpilation passed.

### Payment Voucher proof-upload separation

- Removed Upload payment receipt from the Payment Voucher Generate PV panel. PV generation now requires the payment date and explicit processed-payment confirmation, while the payment reference remains auto-filled from the PV number.
- The Finance queue Transaction Proof column now owns the PV receipt action. It shows `Upload receipt` after generation, displays the recorded filename after upload and provides `Replace receipt` for corrections.
- Updated the current-next-process copy to tell Finance that transaction proof is uploaded from the queue when available.
- Copy the updated Finance queue component, Payment Voucher Finance panel and shared filter CSS listed in `generated/FINANCE_PENDING_PROCESSING_COPY_FILES.md`.
- Prettier and focused TypeScript syntax transpilation completed successfully. Full live-project lint, persistence and browser verification remain required after copying.

### Claims notification build fix

- Removed the obsolete `requiresTechManagerApproval` dependency from the Claims notification path; that helper was intentionally removed when all Claims began bypassing Manager approval.
- Claims submission notifications now target Finance verification, while Director approval notifies both the requester and Finance that payment processing can begin.
- Updated notification wording for Director rejection and Finance payment processing to match the standardized Claims statuses.
- Copy `claim-notifications.ts` from the Claims Finance → Director → Finance workflow copy guide. Prettier and focused TypeScript syntax transpilation passed.

### Travel Allowance single-project rule

- A Travel Allowance request now supports exactly one project, including Manager-created requests with multiple selected employees.
- The per-employee `Assign different projects` link, modal, state and CSS were removed after confirming that a different project must be submitted as a new request.
- Changing Project Name updates every entry in the current request, and Add entry inherits the existing project. Google Sheet imports with multiple projects are rejected with an instruction to create separate requests.
- Add entry remains necessary for different travel dates, reasons or meal combinations within the same project. Duplicate remains as a convenience for similar entries and does not create a separate project assignment.
- Copy the updated form and CSS listed in `generated/TRAVEL_ALLOWANCE_MULTI_EMPLOYEE_COPY_FILES.md`.
- Prettier and focused TypeScript syntax transpilation completed successfully. Full live-project lint and browser verification remain required after copying.

### Unified Manager detail and action overlay

- Manager Pending Approvals now follows the same two-column review pattern as Director and Finance: complete request details, request breakdowns and supporting-document links appear on the left, while the Manager action appears in a dedicated panel on the right.
- Invoice Payment and Travel Allowance show the required `Review and continue` action. Payment Voucher, Petty Cash and Cash Advance keep their non-blocking informational behavior and use `Mark as previewed`.
- The Manager queue and per-type counters now include only outstanding Manager work. Required approvals disappear after forwarding; optional previews disappear after review, return or a terminal status.
- The status filter now focuses on `All pending actions`, `Approval required` and `Optional preview`; historical and downstream records belong in Payment Records rather than Pending Approvals.
- Previous, Next and Close remain in the fixed modal footer; the workflow action was removed from the footer to keep navigation separate from the decision area.
- Copy the updated Manager component and shared filter CSS listed in `generated/MANAGER_PENDING_APPROVALS_COPY_FILES.md`.
- Prettier and focused TypeScript syntax transpilation completed successfully. Full live-project lint and browser verification remain required after copying.

### Unified Director detail and action overlay

- Director Pending Approvals now uses the same two-column interaction pattern as Finance Pending Processing: full payment/request details on the left and a Director action panel on the right.
- Payment Voucher, Invoice Payment, Travel Allowance, Cash Advance and Claims provide Approve/Reject actions. Rejection continues to require remarks before submission.
- Claims label the primary action `Approve for payment`, matching the corrected Finance verification → Director decision → Finance payment workflow.
- Petty Cash is explicitly an optional, non-blocking Director preview. Its action panel shows only `Mark as previewed`; Finance processing continues independently and the Director cannot reject it from this overlay.
- The unified row mapping now carries more requester, contact, project/programme, bank/payment and supporting-document summary fields into the detail view.
- Copy the updated Director component and shared Manager queue styles listed in `generated/DIRECTOR_PENDING_APPROVALS_COPY_FILES.md`.
- Prettier and a focused TypeScript syntax transpilation completed successfully. Full live-project lint and browser verification remain required after copying.
- Removed the obsolete `record` parameter from the shared Claims workflow-stage helper, resolving the reported `@typescript-eslint/no-unused-vars` warning in `claim-review-shared.tsx`.
- Flattened the Director action buttons by explicitly removing inherited shadows, filters and transforms and by setting solid one-pixel Reject/Approve borders. Hover colours remain, but the buttons no longer display the browser/global raised-button edge.
- Director action buttons and modal navigation controls now use a soft `9px` radius and medium `14px` text for a consistent appearance across Mark as previewed, Approve/Reject, Previous, Next and Close.
- The unified Director overlay now renders actual supporting-document links instead of only a document count. Invoice Payment, Travel Allowance and Cash Advance expose their uploaded files; Petty Cash exposes line proof links; Claims exposes secured uploaded receipts or external receipt links. The Director can preview or download each available document before deciding.

### Claims workflow correction

- Claims now bypass Manager approval for every requester role: Staff, Manager, Director and Finance submissions route directly to Finance verification.
- Every submitted Claim must identify a final approving Director. A Director claimant cannot select themselves.
- The implemented state order uses the shared standardized payment-status file: `DRAFT` → `PENDING_FINANCE_VERIFICATION` → `PENDING_DIRECTOR_APPROVAL` → `APPROVED_FOR_PAYMENT` → `PAYMENT_PROCESSED` → `TRANSACTION_PROOF_UPLOADED`.
- Finance verification checks the Claim and sends it to the assigned Director; it does not process payment at this stage.
- The assigned Director now makes a required final approve/reject decision. Approval returns the Claim to Finance; rejection requires remarks and closes it as `PAYMENT_REJECTED`.
- Finance can record payment only after Director approval. The Claim remains in Finance Pending Processing until Finance uploads a PDF/JPG/PNG transaction proof, which completes the workflow.
- Claims were removed from the Manager Pending Approvals data source and action count. Director Pending Approvals includes a Claim only while its status is `PENDING_DIRECTOR_APPROVAL`.
- Copy destinations and the workflow summary are listed in `generated/CLAIMS_FINANCE_DIRECTOR_WORKFLOW_COPY_FILES.md`.
- Prettier completed for the changed Claims domain, repository, API, interface and documentation files. The live project's ESLint installation ignores files outside its own base path, while this manual workspace has no independent lint/runtime setup; run the normal live-project lint and database verification after copying.

## Timeline — Current State Through 2026-10-25

### Handoff scope

- This handoff includes implementation work through the latest Petty Cash request-field alignment.
- The later conversational explanation of Payment Records versus My Requests is intentionally excluded because it did not change the implementation or establish a final product decision.

### Delivery model

- Estuary is currently maintained in this lightweight manual handoff workspace. Copy-ready Next.js files live under `generated/src` and mirror their destinations in the separate live project.
- This workspace has no independent dependency manifest, runtime, database or Git metadata. It is a source handoff, not a directly deployable application.
- Use `generated/FINANCE_PENDING_PROCESSING_COPY_FILES.md` for the complete unified Finance copy list.

### Unified Finance Pending Processing

- Finance uses one `Pending Processing` workspace for Payment Voucher, Petty Cash, Invoice Payment, Travel Allowance, Cash Advance and Claims.
- Each payment type opens inside the shared modal overlay using its dedicated Finance review component. The shared queue passes its already-loaded record into those reviews to avoid a second request and the previous full-screen loading state.
- Payment Voucher uses its dedicated `FinanceProcessingPanel`; the other five payment types retain their existing payment-specific Finance review files. Those review components must not be deleted while the unified overlay imports them.
- Single and multi-selection use the shared review flow. Completed records remain in Payment Records rather than the pending queue.

### Latest Finance payment rule

- All six payment types now show an automatically filled, read-only payment reference based on the payment/request number.
- Payment Voucher, Travel Allowance, Cash Advance, Petty Cash and Claims persist the reference through their existing Finance operations. Invoice Payment displays its request number consistently, but its current completion API does not accept separate Finance payment metadata.
- The primary Finance action is disabled until required fields are complete and Finance selects `I confirm that this payment has been processed`.
- Handler-level guards protect Payment Voucher, Travel Allowance, Cash Advance, Petty Cash and Claims from bypassing the disabled interface action.
- Petty Cash additionally requires a payment receipt before `Verify payment information` becomes available.
- Cash Advance reads its saved payment date from `CashAdvanceRecord.financePaidAt`, sliced to `YYYY-MM-DD`. The invalid `financePaymentDate` references were removed.

### Latest interface fixes

- The Cash Advance confirmation row has `10px` spacing above and `14px` below through `.financePaymentConfirmation`.
- Claims, Travel Allowance, Petty Cash and Invoice Payment now enforce a compact 16px Finance confirmation checkbox instead of inheriting full-width input styling.
- Claims and Travel Allowance explicitly override their generic vertical label layout with a horizontal flex row, keeping the checkbox and confirmation sentence aligned together.
- Invoice Payment's read-only reference uses the same bordered field treatment as the other Finance forms.

### Verification and copy files

- Focused TSX syntax checks passed for the changed Finance review and Payment Voucher panel files.
- Prettier checks passed for the latest TSX and CSS changes.
- Copy the files listed in `generated/FINANCE_PENDING_PROCESSING_COPY_FILES.md`, including the Petty Cash and Claims stylesheets added during this session.

### Immediate follow-up

- Copy the current generated Finance files into the matching live-project paths and visually verify each payment type in the unified modal at desktop and narrow widths.
- If Invoice Payment must persist payment date/reference like the other types, extend its Finance completion API and repository before relying on that metadata outside the interface.

### Latest Manager build fix

- Resolved the unified Manager queue's missing `previewCashAdvanceByManager` export handoff. The generated Cash Advance browser API already exposes the preview helper and calls the existing `manager-approve` preview endpoint with `managerId` only, matching the live route's informational Cash Advance workflow.
- Added `src/data/payment-requests/cash-advance/cash-advance-api.ts` to `generated/MANAGER_PENDING_APPROVALS_COPY_FILES.md`. Copying this file fixes both the unified Manager Pending Approvals import and the existing Cash Advance Manager review import without converting the preview into a signature-based approval.

### Dashboard links to unified pending workspaces

- Updated the current dashboard replacement so Manager, Director and Finance payment-type cards and action-drawer `View all` links open their unified Pending Approvals/Pending Processing route with the matching `type` query (`PV`, `PC`, `INV`, `TA`, `CA` or `CL`).
- Action-drawer record links now add the record ID through `request`, so the destination activates the correct payment tab and opens that record in the existing detail modal rather than navigating to a removed payment-specific queue.
- Manager, Director and Finance unified components now read the `type` query on entry. They also resolve the optional `request` query after their records load and open the matching Manager review, Director decision or Finance processing overlay.
- Staff category and Payment Records destinations remain unchanged. Copy instructions are in `generated/DASHBOARD_PENDING_NAV_LINKS_COPY_FILES.md`.
- Staff action-drawer record links now deep-link to the specific task screen. Returned Invoice, Travel Allowance and Claim records open their correction editor; Petty Cash opens its action detail; Cash Advance opens its detail with `view=reconciliation` for reconciliation statuses; Payment Voucher opens its detail workflow. Staff `View all` links continue to open the relevant record category.

### Finance unified-link ESLint fix

- Refactored the Finance Pending Processing query handling to satisfy `react-hooks/set-state-in-effect`.
- The initial Finance payment type is now derived lazily from the URL when `activeType` state is created, removing the synchronous URL-to-state effect.
- Deep-linked record opening is scheduled with a cancellable callback after queue records load; record matching uses the row key or reference rather than a nonexistent `Row.id` property.
- The generated Finance component passes the live project's ESLint configuration with no reported errors.

### Travel Allowance multi-employee and Finance summary

- The Manager Travel Allowance form now supports selecting one or several employees from a checkbox picker. Selected employees appear as removable chips in one shared entry card.
- Shared travel details are still expanded into one saved `TravelAllowanceLine` per employee. This preserves the existing API, calculations, approval flow and PDF generation without a schema change.
- Managers can still create a single-employee entry, add a separate entry for different travel details or duplicate a grouped entry when useful.
- The Finance Travel Allowance review now merges lines by employee. Each Finance row shows the employee, first-to-last travel date (or one date), number of entries, combined projects/reasons/meals and the employee's overall requested total.
- Formatting and focused ESLint checks passed with no errors. Copy instructions are in `generated/TRAVEL_ALLOWANCE_MULTI_EMPLOYEE_COPY_FILES.md`.
- The Manager form now treats the main Project selector as a shared project for all selected employees. For mixed assignments, an `Assign different projects` action opens a responsive modal with one project selector per employee, including `Other` project text entry.
- Employee picker typography and its CSS chevron now match the standard Project selector, and required asterisks in this entry section are red.

### Claims Google Sheet numbered guidance

- The Claims Google Sheet flow now presents two numbered steps: first choose the correct Claim type/template, then paste and retrieve the matching completed worksheet.
- Changing the Claim type clears any previously pasted URL, retrieved data and error so a link from another template cannot silently carry into the new selection.
- Added responsive numbered-step styling with a blue step badge. Focused formatting and ESLint checks passed without errors.
- Restored the current Claims form header styles: `.pageHeader` now formats the breadcrumb, title, description and Draft/Correction pill. The entry-mode tab CSS now supports the JSX's `data-active="true"` attribute, restoring the dark-navy selected tab while retaining the older class selector for compatibility.

### Petty Cash request-field alignment

- Reordered the Petty Cash routing fields and removed the Director previewer's full-width class so Location and Director Previewer share one two-column row for Staff and Manager requests.
- Finance retains the same grid behavior with Location beside Independent Previewer. Existing responsive CSS still stacks the fields on narrow screens.
- The updated Petty Cash form passed focused ESLint without errors.

### Payment Voucher Google Sheet numbered guidance

- The Multiple Payment Voucher Google Sheet import now follows the same numbered guidance pattern as Claims: Step 1 opens/copies the official PV template, Step 2 attaches the completed working-copy link and Step 3 reviews loaded rows.
- Added the official template callout and its environment-backed `NEXT_PUBLIC_PAYMENT_VOUCHER_TEMPLATE_SHEET_URL` link to the generated uploader.
- The completed-sheet attachment card explicitly retains a white background; only the official-template callout uses the pale-blue background.
- The updated uploader and stylesheet are responsive, formatted and pass focused ESLint without errors.

---

> Preserved from the user-supplied handoff. Later changes are summarized in the consolidated current state immediately below this imported baseline.

## Imported Baseline Current State — supplied history

- Project: Estuary
- Summary: Manual documentation scaffold initialized; the repository has no documented implementation or product purpose yet.
- Current Worker:
- Current Branch: Not established
- Last Updated: 2026-09-22

## Current Blockers And Quirks

- Product purpose, stack, runtime, and verification workflow are not yet documented.
- No Git metadata was present when this scaffold was initialized.

## Latest Session Changelog

- Organized the user-supplied stylesheet as `output/organized.css` without changing selectors or declarations.
- Consolidated repeated responsive rules into one media block per breakpoint, reducing 15 media blocks to 9.
- Created `output/infographics/payment-voucher-life-cycle-swimlane.png`, a landscape swimlane flowchart based on the supplied payment voucher lifecycle reference.
- The infographic uses five lifecycle stages and role-labelled lanes, with no legend or ARUS logo.
- Generated `generated/local-payment-voucher-store.ts` from the user's current 2,340-line store, adding explicit manual/digital recipient signature selection, recipient manual-PDF upload, Staff manual-PDF upload and confirmation, reset handling, and Finance completion validation.
- Verified that the generated store transpiles without TypeScript syntax errors and that each new exported signature function appears once.
- Generated full replacement files `generated/recipient-signature-panel.tsx` and `generated/recipient-payment-voucher.module.css` for recipient digital/manual signing. The TSX syntax check passed and CSS braces were verified balanced.
- Generated `generated/payment-voucher-detail.tsx` with Staff manual signed-PV upload, confirmation, Finance notification, manual-PDF download, and signature-method/source audit display. TSX syntax transpilation passed.
- Generated `generated/payment-voucher.module.css` from the current full stylesheet with responsive Staff manual-upload card styles; verified 496 opening and 496 closing braces.
- Revised the chosen manual-signature UX by generating `generated/recipient-link-panel.tsx` and its full CSS: manual signed-PV upload now opens in a modal from the existing Staff recipient panel, while the secure recipient link is described as digital signing. TSX syntax and CSS brace checks passed.
- Generated the complete `generated/bulk-csv-upload-panel.tsx` replacement. It downloads the formatted `.xlsx` template through `download-payment-voucher-template.ts`, accepts both `.xlsx` and `.csv`, converts Excel cell values safely (including dates, formulas, rich text, IC numbers, and bank account values), and reuses the existing bulk row validation. A TypeScript project check using the generated file as an overlay reported zero errors in the uploader.
- Generated complete replacements for `generated/bulk-payment-voucher-create-flow.tsx` and `generated/bulk-preview-panel.tsx`. The visible bulk-import terminology now consistently says Spreadsheet Upload / Excel or CSV, while retaining draft creation, draft selection, and submission to assigned Directors. A combined TypeScript overlay check of these files plus the updated uploader reported zero errors.
- Generated `generated/finance-page.tsx` and `generated/finance-payment.module.css` with an accessible Grid/List view toggle beside the Finance queue result count. List view is the default and presents compact PV number, Staff, recipient, division, amount, status, update date, and View details columns; Grid view retains the existing full Finance action panels. The page passed a TypeScript overlay check with zero errors, and the stylesheet has balanced braces.
- Extended the generated Finance Grid/List replacements so List-view `View details` opens a responsive modal containing the live `FinancePaymentPanel`. Finance can perform each currently available action without leaving the queue; the modal follows store updates and displays the new status/action. Added Escape, backdrop, and close-button dismissal plus body scroll locking. Also added the current `AWAITING_RECIPIENT_SIGNATURE` and `AWAITING_STAFF_CONFIRMATION` statuses to the Finance queue/waiting filter. TypeScript reports zero target errors and CSS braces remain balanced.
- Refreshed `generated/payment-voucher-detail.tsx` from the current project and made its back navigation role-aware for Finance: Finance users now see `Back to payment processing` linking to `/beta/finance`; Director and Staff destinations remain unchanged. TypeScript reports zero target errors.
- Generated `generated/payment-vouchers-page.tsx`, `generated/payment-voucher-record-list.tsx`, and an updated `generated/payment-voucher.module.css` to add a shared Grid/List toggle to Payment Records for every role. The list table shows PV number, creator, recipient, division, amount, status, PV date, updated date, and View details. Modern workflow statuses were added to filters and Finance visibility. Both TypeScript targets report zero errors and the stylesheet has balanced braces.
- Generated `generated/approvals-page.tsx` for the redesigned Director workspace. It separates Pending approvals and Approval history, supplies Grid/List controls, history filters, bulk approval access, and a live modal using `PaymentVoucherDetail` for decision-making or read-only review. Prepared callback-compatible updates to the generated shared record list/card for the next handoff. The page and both dependencies pass a combined TypeScript overlay check with zero errors. Approval history is currently derived from voucher state until an immutable decision-event store is added.
- Completed the three Director-workspace dependencies: `generated/payment-voucher-record-list.tsx`, `generated/payment-voucher-record-card.tsx`, and `generated/payment-voucher.module.css`. The shared Grid/List components now support modal callbacks and custom action labels; the stylesheet includes the Director tabs, view selector, responsive review modal, and button normalization. All 43 CSS-module selectors used across the Director page and its two list components are present, and the stylesheet has 551 balanced rule braces.
- Updated the generated shared voucher list CSS so List view is fixed within its container instead of horizontally scrollable. The table now uses a fixed layout and explicit column widths, wraps long content, constrains status badges, and progressively hides secondary columns on narrower screens. The generated stylesheet has 562 balanced braces and no horizontal-auto overflow on the table wrapper.
- Refined the fixed voucher list so status badges remain on one line. The status column now receives 18% width, the recipient column 15%, and table badges use compact padding/font sizing with `white-space: nowrap`.
- Aligned the shared voucher List view with the Finance queue: it now uses the compact eight-column layout (PV number, Staff, recipient, division, amount, status, updated, action), removes the separate PV-date column, and uses Finance-style white outline action buttons with a blue hover state. Column widths and responsive hiding rules were recalibrated while retaining the fixed, non-horizontal-scroll layout.
- Aligned `generated/finance-payment.module.css` with the Director table behavior. The Finance table no longer has horizontal scrolling or a forced minimum width, uses a fixed eight-column layout, preserves the right-side action button, and hides secondary columns at narrower breakpoints. Shared status badges now default to a single line. Both generated stylesheets have balanced braces.
- Updated the generated Finance List view after removing the Updated column. `generated/finance-page.tsx` now renders seven matching columns, while `generated/finance-payment.module.css` redistributes the table widths and gives the action cell 16px left/20px right padding so the outline button no longer touches the table edge. Responsive rules no longer hide the seventh-column action. The table structure validates as seven headers/seven cells and CSS braces remain balanced.
- Redesigned the generated Payment Voucher detail UI to follow the user's cleaner prototype while preserving workflow behavior. `generated/payment-voucher-detail.tsx` now places the title and current-action banner above the two-column content/tracker layout, groups the information sections into one bordered card, adds Print and context-aware PV download actions to the banner, and retains Staff/Director/Finance panels. `generated/payment-voucher.module.css` adds compact information typography, consolidated-card styling, a denser sticky tracker, responsive stacking, and print rules. TSX transpilation reports zero diagnostics, all 34 referenced CSS-module classes exist, and CSS has 621 balanced braces.
- Refined the PV detail replacement to match the two-card wireframe precisely: one consolidated Details card and one tracker card. Removed the duplicate external tracker heading, added the blue current-action icon, exact Print Voucher/Download Signed PV button treatment with icons, Recipient Details and verification badges, itemized breakdown metadata plus subtotal/tax/amount-in-words/grand-total summary, and Finance audit verification styling. TSX transpilation still reports zero diagnostics; all 38 CSS classes exist and CSS has 642 balanced braces.
- Relaxed the Director/shared eight-column list table spacing in `generated/payment-voucher.module.css`: row cell padding increased to 16px/12px, the action column increased from 9% to 13%, and its cell now has 16px left/20px right padding. Other columns were proportionally rebalanced to retain a 100% fixed, non-scrollable layout, including a 21% single-line status column.
- Strengthened the PV detail prototype styling so legacy beta rules cannot visually override it: the full Details card now has a visible outer border and section separators, Payment Details includes the requested thin divider, the layout uses an approximately 2:1 details/tracker split, and the action banner enforces a pale-blue background, blue square icon, white Print button, and bright-blue Download button. Validation remains clean with zero TSX diagnostics, no missing classes, and 646 balanced CSS braces.
- Recalibrated the final PV detail CSS directly from the user-supplied Tailwind prototype HTML. The generated view now maps the prototype's 20px action-card padding, 40px icon, 16px action title, 12px description/buttons, 24px lower-grid gap with an 8/4-equivalent split, 24–32px detail section padding, 10px labels/12px values, and 24px tracker markers with 12px/11px step typography. Replaced temporary Unicode action symbols with the prototype's inline SVG check, printer, and download icons. Validation reports zero TSX diagnostics, no missing styles, and 715 balanced CSS braces.
- Added a final high-specificity PV detail prototype block to `generated/payment-voucher.module.css` that explicitly enforces the requested three-card composition: one full-width Current Action card, then a two-column row containing the full Details card and Payment Progress card. It locks card borders/backgrounds, internal thin separators, compact typography, exact print/download hierarchy, 2:0.96 lower-grid proportions, a dense tracker, and responsive one-column stacking. The TSX still has zero syntax diagnostics, all CSS-module classes resolve, and the stylesheet has 705 balanced braces.
- Removed duplicate action icons defensively. The latest TSX contains only the prototype SVG icons, and the CSS now suppresses any legacy `aria-hidden` text-icon spans left in a manually merged copy; the action-icon container also uses zero font size so a leftover check character cannot render beside its SVG. CSS has 717 balanced braces.
- Simplified shared voucher grid cards: `generated/payment-voucher-record-card.tsx` no longer renders the Next Action block for rejected vouchers, leaving only the Director's remarks. `generated/payment-voucher.module.css` replaces the Next Action block's blue left indicator with a neutral one-pixel border for all other statuses. TSX transpilation reports zero diagnostics and CSS remains balanced.
- Removed the dark-red left indicator from `.notice` in the generated Payment Voucher stylesheet. Amendment/error notices now use a consistent thin `#fecaca` border on all four sides while retaining the light-red background and readable dark-red text. CSS remains balanced at 735 rules braces.
- Redesigned the rejected/amendment state in the generated PV detail files. A rejected voucher now uses one compact red Action Required banner containing the rejecting Director, amendment guidance, a dated remarks box, and the sole Amend Payment Voucher link. The previous separate rejection notice was removed, eliminating duplicated messaging/actions. Print Voucher was removed from every status; non-rejected records retain only the context-appropriate PV download action. TSX transpilation reports zero diagnostics, only one Amend label remains, no Print action remains, all CSS classes resolve, and CSS has 735 balanced braces.
- Generated `generated/role-sidebar.tsx` and `generated/beta.module.css` for the first Payment Request navigation step. After reviewing the Prisma schema, the Staff sidebar now shows three clean entries: Payment Voucher, Payment Request, and Petty Cash Top-up. Payment Request links to the single shared `/beta/payment-requests/new` form; its four Prisma-backed types belong in that form's dropdown rather than as sidebar children. Petty Cash remains clearly marked Soon, while other roles and Records navigation are preserved. The provisional Staff → Manager → Director → Google Form → Finance flow is intentionally not implemented until Finance confirms it.
- Generated `generated/payment-requests-new-page.tsx` as the complete replacement for the currently empty beta Payment Request creation page. After correcting an initial prototype-styled draft, the page now reuses the established Beta Payment Voucher CSS module and its panel, form-section, responsive line-entry, summary, notice, and action patterns. Its dropdown values remain compile-time checked against Prisma's `PaymentType` enum, while draft saving temporarily uses the existing prototype API until Prisma persistence and the final workflow are confirmed.
- Began the Payment Voucher PostgreSQL migration with a database-backed vertical slice. Generated a singleton Prisma client, a Payment Voucher Prisma repository, real collection/detail API routes, a browser API client, an async database-backed `usePaymentVouchers` hook, and a database-backed Staff creation flow. Creation now atomically allocates a monthly PV number and writes `Submission`, `PaymentVoucherDetail`, `SubmissionLine`, `ApprovalStep`, `SubmissionTransition`, and `AuditEvent` records in one transaction. Compatibility-only UI fields that are absent from the normalized schema are kept in the immutable CREATE transition snapshot. Approval, amendment, Finance processing, binary document storage, external signature tokens, and existing browser data migration remain follow-up phases; the generated creation flow explicitly prevents a rejected amendment from silently falling back to localStorage.
- Verified the six-file PostgreSQL vertical slice with the project's TypeScript compiler; it reports zero errors. A live `prisma migrate status` check resolved the configured datasource as PostgreSQL database `estuary` on `localhost:5432` but failed at the schema engine because no process is listening on port 5432. Database runtime verification and migration status remain blocked until PostgreSQL is started locally or `DATABASE_URL` is changed to the reachable server address.
- Generated `generated/seed.ts`, a rerunnable Prisma seed for the database-backed Payment Voucher slice. It creates the `beta-arus-org` organization, all IDs used by the Beta accounts, active memberships and roles, GL accounts 5100/5200/5300, reference areas/projects, and Payment Voucher workflow version 1 with the current ten states and eleven transition rules. It deliberately creates no dummy Payment Vouchers.
- Diagnosed the first live database test. The one-off migration-status command connected successfully through `127.0.0.1:15432`, but its temporary `DATABASE_URL` was removed afterward, so Prisma Studio/app processes still need the same working URL in their own environment. The actual `src/app/api/v1/payment-vouchers/route.ts` was also inspected and remains the original `betaNotImplemented` stub; this directly explains the UI message “Create Payment Voucher is scaffolded but not connected to the database yet.” The generated collection route still needs to replace that exact file, followed by a dev-server restart.
- Extended the generated Beta Payment Request page with supporting-document selection. Staff can select up to ten PDF/PNG/JPG files of at most 10 MB each, see file names and sizes, avoid duplicates, remove individual files, and send their filenames in the draft payload. The current JSON API does not persist binary file contents, so a multipart/object-storage endpoint plus Prisma `Document` and `SubmissionEvidence` writes remain required for real uploads.
- Diagnosed the Director approval failure after database-backed PV creation: `payment-voucher-detail.tsx` was still calling the old localStorage approve/reject functions, while both action API routes remained placeholders. Generated database-backed approve/reject repository operations, real action routes, browser API methods, and an updated async detail handler. The transaction validates the assigned active Director, records `ApprovalDecision`, `SubmissionTransition`, `AuditEvent`, updates the approval step and current submission state, and maps the stored signature key. All generated database files pass the project TypeScript compiler.
- Changed the generated PostgreSQL Payment Voucher numbering from the date-like monthly format `PV-YYYY-MM-NN` to the requested annual sequence `PV-YYYY-NNNN`. `DocumentSequence.month = 0` is reserved internally for the yearly PV counter, allowing numbers such as `PV-2026-0001` and `PV-2026-0002` without a Prisma schema migration. Existing issued voucher numbers are intentionally left unchanged. The complete database overlay still passes TypeScript validation.
- Generated the database-backed Project Manager preview slice. The repository now validates the assigned active Manager, writes an idempotent informational `MANAGER_PREVIEW` submission transition plus audit event, and leaves the workflow state unchanged. Added the real manager-preview API route and browser method, updated the Manager card to await the database action, and updated the Manager page to refresh counts/queues afterward. The complete database overlay passes TypeScript validation.
- Rebuilt the single Payment Voucher creation form styling inside the user-supplied shared `payment-voucher.module.css`, aligned with the clean receipt-style review page without changing the sidebar or form data/validation. The form uses a unique `formPanel` root so its overrides do not leak to other components. Removed the obsolete legacy review-page selectors from the shared stylesheet because the review screen now owns its separate `payment-voucher-review.module.css`; no extra form CSS file remains. The PV-specific Voucher Lines breakdown, responsive layout, summary, amount in words and navy grand-total bar remain. TypeScript passes, all form CSS-module references resolve, no legacy review-only selectors remain, and CSS braces are balanced.
- Rebuilt the single-PV Step 2 review as an isolated receipt-style page using `generated/payment-voucher-review.tsx` and a new review-only CSS module. It follows the supplied prototype without changing the sidebar or shared PV pages. Added review-step reporting from `PaymentVoucherCreateFlow` to `PaymentVoucherCreateWorkspace`, allowing the workspace to hide the redundant Creation Method / Single payment voucher toolbar only while Step 2 is visible. The combined generated overlay passes TypeScript validation.
- Rebuilt the Staff Payment Voucher review step from the supplied HTML prototype without changing the sidebar or other screens. `generated/payment-voucher-review.tsx` now presents a compact Step 2 header and one unified receipt-style card containing general, recipient, and payment information, a responsive itemized breakdown with aligned totals, amount in words, supporting documents, and a quiet footer action row. Added the isolated `generated/payment-voucher-review.module.css` so the redesign cannot alter the form, records, details, Director, Finance, or sidebar UI. Existing amendment and submission behavior is preserved. TypeScript passes, all 32 referenced CSS classes exist, and CSS braces are balanced.
- Restyled only the Payment Breakdown inside the generated creation form to match the compact light wireframe. Voucher Lines now shows an item-count badge and a small pale-blue Add line button; the line-entry grid uses a subtle table header and denser controls; and the amount-in-words, subtotal, tax, and grand total share a light two-column summary with no navy total bar. Payment Voucher fields and calculations are unchanged, responsive stacking is retained, the existing shared stylesheet remains the sole form CSS file, TypeScript passes, and CSS braces are balanced at 761/761.
- Corrected the Payment Voucher form scope after the user clarified that the supplied shared module's screen width must remain unchanged. Rebuilt `generated/payment-voucher.module.css` from the latest supplied module, removed obsolete legacy Staff review rules now owned by `payment-voucher-review.module.css`, restored `generated/payment-voucher-form.tsx` to the original full-width `.panel` wrapper with no review-like form-card header, and limited the visual redesign to Payment Breakdown. TypeScript passes, all form CSS classes resolve, no `.formPanel` or legacy review selectors remain, and CSS braces are balanced at 696/696.
- Increased only the compact Payment Breakdown typography for readability: column labels, line inputs, totals, amount-in-words text, item badge, and Add line button are now slightly larger, with Grand total increased to 20px. Layout dimensions and the rest of the form remain unchanged; CSS braces remain balanced at 696/696.
- Located the Beta Payment Request form, which was implemented directly in `src/app/beta/payment-requests/new/page.tsx` rather than under `features`. Generated a clean feature split: `payment-request-form.tsx`, its isolated `payment-request-form.module.css`, and a thin `payment-requests-new-page.tsx` route. The form now follows the supplied unified-card wireframe with Request Overview, Recipient/Vendor, supporting-document upload, Approver Workflow, compact Payment Breakdown, amount-in-words, totals, and a dark action footer. Existing four Prisma-backed Payment Request types, validation, file checks, and prototype draft API behavior are retained; Petty Cash remains separate. TypeScript passes, all 33 CSS-module classes resolve, and CSS braces are balanced at 91/91.
- Increased typography consistently across the generated Payment Request form for parity with the Payment Voucher form. Section headings are now 18px, descriptive text 13–14px, labels 12px, main inputs 14px, breakdown inputs 13px, row totals 14px, final total 18px, and the primary action 13px. Widths, spacing structure, responsive layout, and behavior are unchanged; TypeScript still passes and CSS remains balanced at 91/91.
- Enabled Add line for every Payment Request type, including Invoice. Removed the disabled button condition and handler guard, stopped request-type changes from collapsing Invoice back to one line, and clarified that Invoice starts with one line but may be split across accounts. TypeScript validation passes.
- Fixed duplicate Payment Request line React keys after removing and re-adding lines. Line IDs no longer derive from `current.length + 1`; a monotonic `useRef` counter now issues each new line number once for the component session. TypeScript validation passes. Existing duplicate state from hot reload requires one browser refresh after copying the replacement.
- Diagnosed the Manager-preview missing-export errors as file-placement issues, not missing implementation. The completed browser API was copied under `src/domain/payment-vouchers/payment-voucher-api.ts` instead of `src/data/payment-vouchers/payment-voucher-api.ts`, and the completed repository was placed under `src/domain` with the misspelled filename `prisma-payment-voucher-respository.ts`. The correct `src/data` files still lack the Manager exports, and the actual `[id]/manager-preview/route.ts` is zero bytes. The existing generated API, repository, and manager-preview route form a complete validated replacement set and expose both required Manager functions.
- Diagnosed “records disappear after reopening” as a database-read failure rather than data loss. PostgreSQL at `127.0.0.1:15432` is reachable, but the `DATABASE_URL` currently loaded from the project's `.env` fails authentication for `adlina_dev`. The supplied runtime trace confirms Prisma authentication failure in `listPaymentVouchersFromDatabase`. Prisma Studio was launched from a separate PowerShell session containing the valid temporary URL, while the dev server was launched from VS Code's separate terminal, which did not inherit that variable. `usePaymentVouchers` catches the failed GET and resets records to `[]`, while the records page ignores the hook's `error`, making the failure look like an empty database. The environment variables and `pnpm dev` must be run in the same terminal; later, surface the hook error in the page UI.
- Confirmed the project `.gitignore` contains `.env*`, so a correct local `.env` can persist the database URL across terminal and app restarts without being committed to Git. This stores the credential locally (and potentially in the user's OneDrive-synced project), so it should only be used if allowed by the team's secret-handling policy. The `127.0.0.1:15432` tunnel/server connection may still need to be started separately whenever it is unavailable.
- Diagnosed the empty Project Manager Payment Voucher queue as an identifier mismatch. The Manager page filters by the signed-in beta account ID `nadia-hassan`, while the Staff form was storing the placeholder `operations-manager`. Updated `generated/payment-voucher-form.tsx` so new vouchers store `nadia-hassan`, and updated the generated Prisma repository to normalize the old placeholder for existing vouchers both when listing and recording Manager preview. The complete Payment Voucher database overlay passes TypeScript validation.
- Fixed the Project Manager list view's clipped `View details` button by expanding the action column to 14%, rebalancing the other desktop columns, reducing action-cell side padding, and constraining the button to its available cell width. CSS remains balanced at 122/122 rule braces.
- Added Finance/Director-style Grid and List modes to the generated Project Manager Payment Voucher queue. List is the default and shows PV number, recipient, division, amount, workflow status, preview status, and a View details action. The action opens a responsive modal containing the existing live Manager preview card, so Mark as viewed still refreshes the queue and counts. Added Escape/backdrop/close dismissal and body scroll locking. The isolated Manager UI TypeScript check passes; all 39 CSS-module classes resolve and the stylesheet has balanced braces.

- Generated the first database-backed Finance Payment Voucher slice. Added active `FINANCE_ADMIN` membership validation, an idempotent `APPROVED_FOR_PAYMENT` to `FINANCE_PROCESSING` transition, durable payment date/reference/remarks/actor persistence, append-only `RECORD_PAYMENT` transition metadata, and audit events. Added two real Finance API routes and browser API methods, then updated the Finance panel/page to await the server actions and refresh PostgreSQL-backed records. Payment-proof filenames are recorded as pending metadata only; actual proof bytes and generated PDFs remain blocked on the existing S3 storage stub and are intentionally the next document-storage phase. The isolated Finance database overlay passes TypeScript validation.

- Diagnosed the Next-generated `.estuary-next/dev/types/validator.ts` errors after adding Finance routes. Both Finance source routes now exist and contain valid code, so their validator diagnostics are stale generated-cache output. A separate real error remains: `src/app/beta/payment-requests/[requestId]/page.tsx` is a zero-byte file. Generated `payment-request-detail-page.tsx` to restore that beta route using the existing `PaymentRequestDetailScreen`. Stop Next, remove only `.estuary-next`, restart the dev server, and restart the VS Code TypeScript server; never edit generated validator files.

- Added `generated/start-estuary.ps1` to prevent repeated empty-record symptoms caused by launching Next.js without the temporary database environment. The script stores no password, checks the `127.0.0.1:15432` tunnel, prompts securely, sets `DATABASE_URL`/`DIRECT_URL` only in its process, verifies Prisma migration connectivity, and launches the development server in that same process. PowerShell parser validation reports no syntax errors.

- Fixed the database-backed Finance PDF action while preserving the already-working client-side PDF builder/download. Finance now downloads the PDF in the browser, then calls a real POST `/api/v1/payment-vouchers/[id]/pdf` route instead of the localStorage `generatePaymentVoucherPdf()` operation. The repository validates saved payment information and active Finance membership, records the annual PV filename and client-download mode in the transition/audit trail, and moves `FINANCE_PROCESSING` to `AWAITING_RECIPIENT_SIGNATURE`. Mapping supports the generated filename/time without pretending that PDF bytes exist in S3. Also aligned new Finance-start transitions with the seeded `START_FINANCE_REVIEW` action while retaining fallback mapping for earlier beta rows. The Finance/PDF database overlay passes TypeScript validation.

## Next Recommended Step

- Copy and test the generated Finance start-processing/payment-information slice. After those values survive a restart, connect the S3-backed payment-proof upload and generated Payment Voucher PDF lifecycle.

---

## Current State — 2026-10-24

### Latest session — unified Finance payment confirmation

- Standardised the Finance payment action across all six payment types. Payment Voucher, Invoice Payment, Travel Allowance, Cash Advance, Petty Cash and Claims now show an auto-filled, read-only reference based on the payment/request number and require an explicit `I confirm that this payment has been processed` checkbox before the primary Finance action is enabled.
- Preserved saved Finance references when they already exist; Travel Allowance, Petty Cash and Claims fall back to their request number and continue persisting the reference through their existing Finance APIs. Payment Voucher already persists its voucher number. Invoice Payment displays its request number while retaining its existing completion API, which does not currently accept separate Finance payment metadata.
- Added handler-level guards as well as disabled-button conditions, so Travel Allowance, Petty Cash, Claims and Payment Voucher cannot bypass the confirmation through a direct click/action call. Petty Cash still requires a payment receipt in addition to date, reference and confirmation.
- Added the Petty Cash and Claims stylesheets to `generated/FINANCE_PENDING_PROCESSING_COPY_FILES.md`. Focused TSX syntax validation passed for all five changed Finance review/panel files.
- Corrected the Cash Advance Finance review to read its persisted payment date from the actual `CashAdvanceRecord.financePaidAt` field rather than the nonexistent `financePaymentDate` field. ISO timestamps are sliced to `YYYY-MM-DD` for the date input.
- Added vertical spacing around the Cash Advance Finance processed-payment confirmation using `.financePaymentConfirmation { margin: 10px 0 14px; }`, separating it from both the payment-reference input and Confirm payment button.
- Fixed the processed-payment confirmation styling for Travel Allowance, Claims, Petty Cash and Invoice Payment. Higher-specificity checkbox selectors now override each action panel's generic full-width input rules, enforcing a compact 16px checkbox, left alignment and consistent spacing. The Invoice read-only payment reference now uses the same bordered input treatment as the other Finance forms.
- Corrected Claims and Travel Allowance confirmation alignment by overriding their generic vertical label layout with an explicit horizontal flex row. The checkbox and confirmation sentence now remain together on one line where space allows.
- Locked the Claims and Travel Allowance processed-payment confirmation sentence to one line with `white-space: nowrap` and a scoped 11px label size, without changing other Finance-panel typography.

### Workspace and delivery model

- This repository is a lightweight, manual handoff workspace. Copy-ready Next.js source lives under `generated/src` and mirrors paths in the separate live Estuary project.
- The workspace has no independent package manifest, runtime, database or Git metadata. Do not describe it as directly deployable, and do not invent run, test or lint commands for it.
- Use the relevant `generated/*_COPY_FILES.md` manifest when moving a completed feature into the live project. The current unified Finance manifest is `generated/FINANCE_PENDING_PROCESSING_COPY_FILES.md`.

### Unified role queues

- Manager approvals are combined under one `Pending Approvals` navigation item for Payment Voucher, Petty Cash, Invoice Payment, Travel Allowance, Cash Advance and Claims. The queue retains payment-type tabs, appropriate filters, selection, overlay review and bulk confirmation.
- Director approvals are also combined under one pending-only `Pending Approvals` destination. Each opened request requires an explicit Approve or Reject decision; rejection requires remarks. Approved, forwarded and completed records belong in Payment Records rather than the pending queue.
- Finance processing is combined under one `Pending Processing` destination. The queue contains only records that still require Finance action and supports Payment Voucher, Petty Cash, Invoice Payment, Travel Allowance, Cash Advance and Claims.
- The unified Finance table includes payment reference and transaction-proof state. Claims additionally provide a Claim type filter. Multi-selection opens an overlay with Previous, Next and Close controls instead of navigating to the legacy bulk page.
- Payment-type tab count badges use a pale amber background with dark amber text to communicate pending work. The rendered count element is `<b>`, so the effective selector is `.tabs button b` rather than `.typeTabs button span`.

### Current Finance overlay architecture

- `generated/src/features/payment-request/components/finance-pending-processing/finance-pending-processing.tsx` owns the combined queue, filters, selection, shared overlay shell and navigation between selected records.
- Payment-specific detail and action implementations remain in their own feature folders and are imported by the unified queue. Invoice Payment, Travel Allowance, Cash Advance, Petty Cash and Claims are imported directly, and the unified queue passes each already-loaded request into its Finance review as `initialRecord`. This removes the lazy-chunk placeholder and redundant detail fetch so opening an overlay is immediate; the accepted tradeoff is a larger initial Finance page bundle.
- Those payment-specific `*-finance-review.tsx` files are still active dependencies and must not be deleted merely because their old queue navigation was merged.
- Normalized embedded review presentation: Cash Advance now receives the same 20px left/right overlay inset as the `<main>`-rooted Invoice, Travel, Petty Cash and Claims reviews. Invoice Payment uses its green ARUS top indicator and Travel Allowance uses its orange ARUS top indicator, matching the existing Cash Advance red and Claims dark indicators.
- Aligned Finance action gating across payment types. Cash Advance `Confirm payment` is disabled until payment date and bank reference are present, and `Return to Staff` requires at least three characters of remarks. Invoice `Verify and mark as completed` now requires an explicit reviewed-invoice/approvals/documents confirmation checkbox; handler-level guards mirror all disabled-button rules.
- Revised Cash Advance payment recording: Payment reference is read-only and automatically uses the saved Finance reference when present or otherwise the Cash Advance request number. Finance must tick `I confirm that this payment has been processed` before `Confirm payment` becomes enabled; the handler enforces the same requirement. Return-to-Staff remarks validation remains unchanged.
- Increased embedded Cash Advance detail typography to a medium scale (18px section headings, 12px labels/table headers and 14px values/table cells) and standardized every shared Current next process card at 11px label, 16px title and 13px description.
- Added an inline Invoice e-invoice preview below the existing external link. Direct image/data URLs render as contained images; other links use a lazy embedded frame and retain the external link as fallback for sources that block framing.
- Payment Voucher now follows the same separation. Its Finance workflow and prototype layout live in `generated/src/features/payment-voucher/components/finance/finance-processing-panel.tsx`, with styles in `finance-processing-panel.module.css`. The unified queue imports `FinanceProcessingPanel`; it no longer contains inline PV-specific state, API calls, markup or styling.

### Payment Voucher Finance design and behaviour

- The PV overlay matches the supplied prototype: a single rounded two-column workspace beneath the shared modal header and above the shared Previous/Next/Close footer.
- The left column is one consolidated details surface containing Payment details, Recipient information and the complete Payment breakdown with grand total.
- The right pale Finance rail contains payment date, a read-only payment reference automatically set to the PV number, payment-receipt upload, optional Finance remarks, the navy Generate PV action, signed-PV download when available and a compact Current next process card at the bottom.
- Generate PV records Finance payment information, marks the PV as generated and notifies the requester to deliver it to the external recipient for signing. It does not force a browser download.
- The PV Finance rail exposes the established bank-rejection/inactive workflow as a visible red-outlined `Bank rejected` button beside `Generate PV`. Opening it requires remarks before `Mark PV as bank rejected`; the action locks the original PV and notifies Staff to create a new voucher when another payment attempt is required.
- The unified overlay now uses a fixed flex-column modal frame so the Previous, Next and Close footer remains visible while only the detail body scrolls. Disabled navigation buttons retain readable contrast.

### Petty Cash Finance lifecycle

- Petty Cash is an advance workflow. Finance releases funds first; the requester later submits purchase receipts and reconciliation information.
- Purchase receipts are mandatory. A positive remaining balance requires return details and proof; zero balance requires the no-balance declaration or explanatory remark defined by the current form.
- Finance verifies the reconciliation or returns it with correction remarks. A completed reconciliation records returned money where applicable and closes the request as `RECONCILED`.

### Cleanup and verification notes

- Old payment-specific queue and bulk-route files are cleanup candidates only after checking all sidebar links, direct routes, back links and imports. Do not delete payment-specific Finance review components currently embedded by the unified queue.
- Formatting passes for the latest extracted PV panel and unified queue changes.
- A complete project TypeScript/build verification cannot run from this handoff scaffold because it has no independent dependencies. Copy the files into the live project and run that project's verified checks there. A direct standalone check currently stops at expected missing React, alias and CSS-module resolution.

# Historical Timeline

## 2026-10-22 — Standardized payment-status source implementation

- Corrected an initial misunderstanding: the Excel testing tracker was restored to its prior 89-test content. The status amendment belongs in the application source, not the tracker.
- Added a shared `standard-payment-status.ts` mapper for Invoice Payment, Travel Allowance, Cash Advance, Claims and Petty Cash. Payment Voucher remains unchanged.
- Standardized the affected queues, status badges, confirmations and primary review screens to the requested user-facing labels: Draft, Submitted, Pending Manager Approval, Pending Director Approval, Payment Rejected, Finance Verifying, Payment is processed, and Payment transaction proof has been uploaded.
- Preserved existing internal status enums and Cash Advance reconciliation routing. Existing rejection-reason fields remain visible on rejected detail/review screens.
- Focused TypeScript and ESLint validation passed for the generated copy-ready source.
- Added `generated/STANDARD_PAYMENT_STATUS_COPY_FILES.md` as the complete copy manifest. It lists every copy-ready source file, its matching live-project destination and the required copy order.
- Packaged all 24 complete updated source files under `outputs/standard-payment-status-copy/src` with their exact live-project folder structure, plus `outputs/standard-payment-status-copy.zip` for one-step copying.

## 2026-10-22 — Testing tracker Google Sheet and workflow coverage

- Expanded `outputs/estuary-testing-tracker/Estuary_Testing_Tracker.xlsx` from 72 to 89 workflow tests.
- Added valid and invalid Google Sheet Link coverage for bulk Payment Vouchers and Travel Allowances.
- Added Cash Advance Google Sheet coverage for both request entry and reconciliation, plus returned-reconciliation correction, resubmission and Finance completion.
- Added Claims Google Sheet coverage for all six Claim types: Expense, Internet / commute, Medical, Mileage, PD and Tech. Also added mismatched Claim-type and inaccessible-link validation cases.
- Preserved the existing workbook tabs, formatting, validations, conditional formatting and formula-driven Overview. The final formula-error scan returned no matches.

## 2026-10-21 — Cross-payment queue-filter date decision

- Confirmed that Manager, Director and Finance queue filters for Invoice Payment, Cash Advance, Travel Allowance, Claims and Petty Cash should use the request submission/updated date for Month and Exact date.
- This keeps filter behaviour consistent across payment types instead of changing to travel, claim or payment dates.

## 2026-10-21 — Intermittent local PostgreSQL outage diagnosis

- The recurring Prisma `Can't reach database server at 127.0.0.1:15432` failure occurs because no process is listening on the configured database port when the error appears.
- This is database-process availability, not a query, migration, dashboard, or connection-limit error. Restarting temporarily helps only because the local database launcher is also being restarted or becomes available again.
- The documented setup still refers to Docker, but this machine has no persistent Docker/PostgreSQL process detected. Development should use a persistent PostgreSQL Windows service/container rather than a temporary embedded instance.

## 2026-10-21 — Director Payment Voucher filter card

- Added the missing Director approvals page and its Payment Voucher stylesheet to the generated copy workspace.
- Added the standalone Search, Status, Month, Exact date and Sort filter card between the four Director statistics and approval records.
- Replaced the visible Pending/History and history-filter tab rows with the Status dropdown, while preserving their underlying filtering behaviour.
- Focused ESLint and strict TypeScript validation passed.

## 2026-10-21 — Manager duplicate tabs and ESLint cleanup

- Removed the visible Manager Payment Voucher queue-tab row because status selection is handled by the standalone filter card.
- Replaced synchronous session state updates inside the Manager page effect with lazy account initialization, preserving the unauthenticated redirect without cascading renders.
- Focused ESLint and strict TypeScript validation passed.

## 2026-10-21 — Finance duplicate queue tabs removed

- Removed the visible Finance Payment Voucher queue-tab row because status selection is now handled by the standalone filter card.
- The records panel now moves directly from its heading to the result count and Grid/List controls.

## 2026-10-21 — Standalone Payment Voucher filter cards

- Reworked the Finance and Manager Payment Voucher pages to match the supplied wireframe: statistics, a standalone filter card, then a separate records card containing the queue tabs.
- Added Search, Status, Month, Exact date, Sort and Clear filters. Sorting supports newest, oldest waiting, highest amount and lowest amount.
- Added responsive two-column and single-column filter layouts.
- The generated scaffold does not currently contain the main Director `approvals/page.tsx`; the same treatment remains to be applied when that source is added to the copy workspace.
- Focused strict TypeScript checking passed.

## 2026-10-21 — Finance page unused helper cleanup

- Removed the unused `formatDate` helper from the Finance Payment Voucher page after the filter-card refactor, clearing the `@typescript-eslint/no-unused-vars` warning.

## 2026-10-21 — Finance page effect lint fix

- Removed synchronous React state updates from the Finance page effects to satisfy the cascading-render lint rule.
- The signed-in account now uses lazy state initialization, while URL-driven queue/modal state is scheduled after the effect with cancellation protection.
- Preserved the existing redirect, processing-queue selection, voucher opening and transition-message behaviour.

## 2026-10-21 — Finance Payment Voucher filter-card placement

- Added the Payment Records-style filter card to the actual main Finance Payment Vouchers page rather than only the separate bulk-processing component.
- Positioned it between the four Finance statistics and the Payment Voucher results panel, with search, queue-status tabs and a Clear filters action.
- Kept the records in a separate `Finance Payment Vouchers` panel below the filter card.
- Focused strict TypeScript checking passed.

## 2026-10-21 — Role action-queue filter cards

- Standardised Finance, Manager and Director action queues with a Payment Records-style filter-card surface around their existing search, status and view controls.
- Applied the shared visual treatment to Invoice Payment, Travel Allowance, Cash Advance, Petty Cash and Claims queues without changing their role-specific workflow rules.
- Added the previously missing Payment Voucher search for Finance processing and Manager preview, matching PV number, recipient, requester, purpose and division.
- Focused strict TypeScript checking passed for the changed Payment Voucher queue components.

## 2026-10-21 — SQL Tracker terminal-status eligibility

- Tightened SQL Entry Tracker eligibility so records appear only after their payment workflow reaches its terminal paid/completed status.
- Payment Vouchers, Invoice Payments, Travel Allowances and Cash Advances now require `COMPLETED`; Petty Cash and Claims require `PAID`.
- Removed date-field shortcuts that could expose records while approval, payment processing or reconciliation was still underway.

## 2026-10-21 — Brighter expenditure graph palette

- Changed only the dashboard expenditure graph and its summary legend to a brighter visualisation palette: Payment Voucher blue, Invoice green, Travel Allowance purple, Cash Advance amber, Petty Cash teal and Claims pink.
- Other dashboard components retain the established ARUS category colours.

## 2026-10-21 — Dashboard cards returned to white

- Removed the payment-category gradients from the dashboard portfolio cards and restored a clean white card background.
- Retained the ARUS category colours on the payment-type badges so each category remains easy to identify without tinting the full card.

## 2026-10-21 — SQL Entry Tracker status-card dashboard

- Replaced the compact pending, recorded and correction legend with three dashboard summary cards matching the approved prototype.
- Pending SQL Entry now uses an amber-tinted card and amber text; Recorded uses green and Need correction uses red/pink styling.
- Kept the completion percentage and full-width progress bar, with the status cards stacking into one column on small screens.
- Focused strict TypeScript checking passed.

## 2026-10-21 — Finance SQL Entry Tracker bulk selection

- Added row selection, select-all for the currently visible filtered records, a sticky selection summary and a bulk-update modal to the Finance SQL Entry Tracker.
- Bulk updates support all four SQL statuses. Recorded entries require a shared recorded date plus a separate SQL reference for every selected payment; correction updates require notes.
- Each selected payment is persisted through the existing Finance-authorised Prisma save operation, preserving per-submission organisation checks and independent SQL references.
- Moved Finance `SQL Entry Tracker` out of `Payment processing` into its own `SQL system` sidebar group to match the approved wireframe.
- Focused strict TypeScript checking passed. Copy destinations are listed in `generated/SQL_ENTRY_TRACKER_BULK_COPY_FILES.md`.

## 2026-10-21 — Dashboard ARUS card gradients

- Added subtle ARUS-colour gradients to the six dashboard payment portfolio cards, fading each category tint into white to preserve contrast and readability.
- Payment Voucher uses navy, Invoice green, Travel orange, Cash Advance red, Claims black/grey, and Petty Cash a very light navy tint so its white identity remains visible.
- The change is CSS-only; copy instructions are in `generated/DASHBOARD_PAYMENT_GRADIENT_COPY_FILES.md`.

## 2026-10-21 — Compact prototype sidebar and record-card actions

- Restyled the shared Beta sidebar to follow the compact prototype: dark navy surface, white Estuary identity, muted uppercase role/group labels, grouped translucent navigation panels and a clearer slate active state.
- Changed the shared Payment Records/My Requests category-card action from a large solid bar to a compact white outlined `View records →` button with a dark hover state.
- The changes are CSS-only and therefore apply across every role and both record scopes without duplicating component logic. Copy destinations are listed in `generated/SIDEBAR_AND_RECORD_BUTTON_COPY_FILES.md`.
- Refined sidebar action-count badges into fixed solid-red circles with centred white numbers for stronger contrast on the dark navigation.

## 2026-10-21 — ExcelJS Buffer type compatibility fix

- Fixed the Google Sheet XLSX smart-chip reader's TypeScript failure under the live project's newer Node Buffer typings.
- The route still creates a real Node `Buffer` at runtime, but now narrows it to ExcelJS's declared `load` parameter type to bridge the dependency typing mismatch safely.
- The updated route passed the focused strict TypeScript check together with the Prisma-backed SQL Entry Tracker integration.

## 2026-10-21 — Prisma-backed Finance SQL Entry Tracker integration

- Replaced the SQL Entry Tracker's browser-only persistence with a Finance-authorised API backed by Afiq's approved `SqlEntryTracking` Prisma model.
- Added list and upsert repository operations scoped to the signed-in Finance user's active organisation membership. The server verifies the `FINANCE_ADMIN` role, prevents cross-organisation submission updates, and requires an SQL reference and recorded date for `RECORDED_IN_SQL_SYSTEM`.
- Added client API helpers and changed the tracker to merge shared database entries into paid/completed records across all six payment types. The update modal now saves through the API, and the interface identifies the tracker as shared database data instead of an interface preview.
- No schema or migration was added or changed. Copy instructions are in `generated/SQL_ENTRY_TRACKER_PRISMA_COPY_FILES.md`.
- The five-file integration passed a focused strict TypeScript check against the live project's newly generated Prisma Client.

## 2026-10-20 — Dashboard database loading diagnosis

- Confirmed the dashboard fallback message is unrelated to the removed SQL Tracker migration. `/api/v1/dashboard/records` fails on the existing `prisma.submission.findMany()` call before SQL Tracker state is involved.
- The live project's generated Prisma Client reports `copyEngine: false`, meaning it was generated in no-engine/Accelerate mode. Estuary supplies a normal PostgreSQL `DATABASE_URL`, so that client rejects it and asks for a `prisma://` or `prisma+postgres://` URL.
- The live schema still uses the standard PostgreSQL provider. Regenerate Prisma Client normally (without `--no-engine` or `PRISMA_GENERATE_NO_ENGINE`) and restart the Next.js development server; do not convert the existing database URL to an Accelerate URL unless the project intentionally adopts Prisma Accelerate.

## 2026-10-20 — Estuary testing tracker workbook

- Created `outputs/estuary-testing-tracker/Estuary_Testing_Tracker.xlsx` for UAT tracking.
- The workbook contains an automatic Overview, separate tabs for all six payment types, role-based workflow test cases, status and severity dropdowns, conditional status colours, frozen headers, filters, evidence fields, and a central Bug Log.
- Seeded 72 workflow tests covering Staff, Manager, Director and Finance actions from draft and validation through approval, return/rejection, payment, completion and reconciliation where applicable.
- Verified all eight worksheet layouts and scanned the workbook formulas with no spreadsheet errors found.

## 2026-10-19 — Preserve smart-chip label through Finance handoff

- Fixed Claim persistence so a retrieved smart chip keeps its display filename, MIME metadata and file-size metadata when the receipt is a linked Drive document rather than an uploaded file.
- Previously the database save retained `receiptLink` but reset `receiptFileName` to an empty string, causing Finance to see the long URL as the chip label.
- New submissions now preserve the same `display label + clickable URL` pair from Staff retrieval through Manager, Director and Finance review screens.
- All 18 focused document-reference tests passed; focused ESLint and TypeScript checking also passed.

## 2026-10-19 — No-key extraction of renamed Google Drive smart chips

- Added public XLSX workbook retrieval to the shared Google Sheet route. XLSX retains both sides of a renamed Google Drive smart chip: its visible filename and original hyperlink.
- Estuary now merges XLSX hyperlinks with public HTML links and optional Google Sheets API metadata before parsing Claim and Cash Advance receipt rows.
- This provides reliable no-key extraction for sheets shared as “Anyone with the link can view”; private sheets still require authenticated Google access.
- All 18 focused document-reference and Google Sheet tests passed, along with focused ESLint, TypeScript checking and the Next.js production build.

## 2026-10-19 — Lenient raw URL and smart-chip document references

- Document chips now accept both raw web URLs and Google Sheet smart-chip filenames resolved through rich-link metadata.
- Added safe repairs for common pasted-link formats such as `https//drive.com`, `http//...`, and `www.example.com/...`; ordinary filenames such as `receipt.pdf` are not misclassified as URLs.
- Applied normalized URL storage to Claim and Cash Advance reconciliation sheet imports, and the shared chip renderer now uses the repaired URL when opening a document.
- All 17 focused document-reference and Google Sheet tests passed; focused ESLint and TypeScript checking also passed.

## 2026-10-19 — Smart-chip clickability label-matching fix

- Fixed a case where a retrieved smart chip rendered as a non-clickable grey chip because the CSV filename and public HTML link label used different Unicode dash or whitespace characters.
- Added normalized rich-link matching for Google Sheet document labels and applied it to Claims and Cash Advance reconciliation imports.
- Existing records that were previously saved with only a filename still need to be retrieved from the sheet and submitted again because they contain no stored URL to open.
- All 14 focused Google Sheet and smart-chip tests passed; focused ESLint and TypeScript checking also passed.

## 2026-10-19 — Clickable Google Sheets smart chips without a required API key

- Strengthened the shared Google Sheet retrieval route so publicly shared sheets are checked through both Google HTML view and Google Visualization HTML output, in addition to CSV.
- The hidden URL behind a file smart chip is preserved and submitted with its visible label, allowing Staff and later reviewers to click the rendered document chip without requiring a Google API key.
- `GOOGLE_SHEETS_API_KEY` remains an optional fallback. A no-key sheet must be shared as “Anyone with the link can view”; private Google files still enforce their own access permissions when opened.
- Added coverage for direct Drive smart-chip anchors and Google redirect links. Smart-chip tests, focused ESLint and TypeScript checking passed.

## 2026-10-19 — Direct styling coverage for every Payment Request type

- Added the compact review/detail treatment directly to the individual Payment Voucher, Travel Allowance, Cash Advance, Petty Cash and Claims style modules; Invoice Payment retains its earlier direct implementation.
- Each request type now owns its ARUS-coloured top indicator instead of relying only on the beta-shell selector: PV navy, Travel orange, Cash Advance red, Claims black, and Petty Cash white with a dark inset edge.
- Kept workflow/progress rails in normal document flow and removed constrained internal scrolling from the affected request modules.
- TypeScript, focused ESLint and the Next.js production build passed.

## 2026-10-19 — Unified Payment Request review styling

- Applied the ARUS payment-type indicator to request review/detail surfaces across Payment Voucher, Invoice Payment, Travel Allowance, Cash Advance, Petty Cash and Claims.
- Kept review-page headings compact and updated the Invoice staff-review badge to “Review & Verification Stage”.
- Removed sticky and independently scrolling behavior from request workflow/progress rails so they remain static in the page layout and the main page performs the scrolling.
- Focused ESLint and full TypeScript checking passed.

## 2026-10-19 — Detail-card payment-type indicator placement

- Moved the route-aware ARUS payment-type indicator from a separate chip beneath the global header onto the top edge of the main request detail card, matching the supplied Invoice prototype.
- Invoice detail pages now show the green `#0c6f50` top edge; the same route-level mapping retains the defined colors for Payment Voucher, Travel Allowance, Cash Advance, Claims and Petty Cash.
- Petty Cash keeps a subtle dark inset edge so its white category color remains visible on the white card.
- Focused ESLint and full TypeScript checking passed.

## 2026-10-08 — Claims detail button hover refinement

- Changed the Claims record-detail hover from solid dark navy to a soft
  light-blue fill with blue text and a gentler blue shadow, matching the user's
  preferred outlined-button reference.
- Added a slightly stronger light-blue pressed state while retaining the compact
  sizing, border, lift and keyboard focus behavior.

## 2026-10-08 — Claims record-detail button styling

- Standardized Claims record-detail links in the live Claims stylesheet using
  a scoped URL selector under the Claims page.
- Buttons now use compact white/blue styling by default and transition to a
  dark navy background with white text, a subtle lift and shadow on hover.
- Added matching active and keyboard focus-visible states without affecting
  Claims back-navigation or unrelated links.

## 2026-10-08 — Beta shell hydration-safe session state

- Replaced the live Beta shell's render-time `localStorage` session read with
  `useSyncExternalStore` and an explicit server snapshot.
- The server and initial hydration render now both use the loading state; the
  authenticated shell appears only after the browser session snapshot is
  available, preventing the reported `<main>` versus `<div>` mismatch.
- Added storage/custom-event subscriptions and dispatch the custom event during
  sign-out, without adding synchronous state setters to an effect.
- The local process launcher remained unavailable, so focused ESLint and
  TypeScript verification could not be executed.

## 2026-10-08 — Cash Advance repository unused metadata cleanup

- Removed the unused `financeMetadata` declaration from the live Prisma Cash
  Advance repository, resolving `@typescript-eslint/no-unused-vars` without
  changing record mapping or Finance payment behavior.
- The generated repository copy was already clean. The local process launcher
  remained unavailable, so focused ESLint execution could not be run.

## 2026-10-08 — Bulk manual-entry expansion effect cleanup

- Updated the live bulk Payment Voucher manual-entry panel so its automatic
  first-row expansion is scheduled from a timer callback rather than calling
  `setExpandedRowId` synchronously in the effect body.
- Preserved the existing behavior when the current expanded row is no longer
  available while resolving `react-hooks/set-state-in-effect` at the reported
  line.
- The local process launcher remained unavailable, so focused ESLint execution
  could not be run.

## 2026-10-08 — Unused ESLint directive warning policy

- Updated the active ESLint 9 flat configuration to set
  `reportUnusedDisableDirectives` to `off`.
- Existing image-rule suppression comments in the Finance Processing and
  Recipient Payment Voucher components therefore no longer produce warnings
  after `@next/next/no-img-element` was disabled centrally.
- Kept all substantive React, TypeScript, Next.js and accessibility rules
  active. Updated both the live project and repository config copies.
- The local process launcher remained unavailable, so the zero-warning lint
  command could not be rerun in this session.

## 2026-10-08 — Finance payment image directive cleanup

- Removed the obsolete inline `@next/next/no-img-element` disable comment from
  the live Finance Payment panel now that the rule is disabled centrally.
- This resolves ESLint's unused-disable-directive warning without changing the
  rendered image or Finance workflow.
- The local process launcher remained unavailable, so focused zero-warning
  ESLint execution was not run.

## 2026-10-08 — Travel Allowance correction effect cleanup

- Updated the live Staff Travel Allowance edit component to read the beta
  account through lazy state initialization and derive access/error/checked
  defaults before the loading effect runs.
- The effect now only performs asynchronous loading and guarded callback state
  updates, with cleanup preventing updates after unmount.
- This removes the direct `setError` and `setChecked` calls that triggered
  `react-hooks/set-state-in-effect`. The local process launcher remained
  unavailable, so focused ESLint execution was not run.

## 2026-10-08 — Travel Allowance Manager queue effect cleanup

- Updated the live Travel Allowance Manager queue to initialize its beta
  account lazily rather than calling `setAccount` inside an effect.
- Initialized checked state for invalid sessions and changed the loading effect
  to use the stable account value; remaining state updates occur only from the
  asynchronous request callbacks.
- Added the account dependency to the loading effect. The local process launcher
  remained unavailable, so focused zero-warning ESLint execution was not run.

## 2026-10-08 — Claim role queue session and prop cleanup

- Updated the live role-based Claim queue to initialize its account lazily and
  removed the synchronous `setAccount` effect update.
- Initialized the checked state for invalid sessions and kept subsequent state
  changes in asynchronous request callbacks.
- Removed the now-unused `pendingStatus` destructuring binding left behind after
  the earlier manual-memoization removal; the prop type remains compatible with
  existing callers.
- The local process launcher remained unavailable, so focused ESLint execution
  could not be performed in this session.

## 2026-10-08 — Claim queue memoization error cleanup

- Removed the unnecessary `useMemo` wrapper from the live role-based Claim
  queue's inexpensive record filter.
- This removes the React Compiler dependency mismatch involving `needsAction`
  while preserving the same filtering, searching and sorting result.
- Removed the now-unused `useMemo` import. The local process launcher remained
  unavailable, so focused ESLint verification could not be executed.

## 2026-10-08 — Claim form unused setter cleanup

- Removed the unused `setSheetMessage` binding from the live Claim form while
  retaining the existing `sheetMessage` value consumed by the rendered form.
- This resolves both TypeScript `ts(6133)` and
  `@typescript-eslint/no-unused-vars` diagnostics shown by the editor.
- The local process launcher remained unavailable, so the focused zero-warning
  ESLint command could not be rerun in this session.

## 2026-10-08 — Cash Advance Finance queue effect cleanup

- Updated the live Cash Advance Finance queue to initialize its beta account
  lazily instead of calling `setAccount` synchronously inside an effect.
- Derived the unauthorized-account error from the initial session and left the
  data effect responsible only for asynchronous Cash Advance loading.
- Changed filter/search pagination reset to a cancellable timer callback,
  removing the second direct state update from the effect while preserving the
  reset-to-page-one behavior.
- The local execution helper still fails before processes start, so the focused
  `eslint --max-warnings 0` verification could not be executed in this session.

## 2026-10-08 — Native image ESLint allowance

- Disabled `@next/next/no-img-element` in the active ESLint 9 flat config so
  native `<img>` and Next.js `<Image>` are both accepted project-wide.
- Kept image accessibility and all unrelated Next.js, React and TypeScript lint
  rules enabled.
- Updated both the live project config and its repository copy. The local
  command runner remained unavailable, so `eslint . --max-warnings 0` could not
  be rerun in this session.

## 2026-10-08 — Director signature image lint cleanup

- Replaced the raw HTML signature `<img>` in the live Director signature upload
  component with Next.js `Image`.
- Added explicit intrinsic dimensions and `unoptimized` for the dynamic
  signature source, resolving `@next/next/no-img-element` without suppressing
  the rule.
- The command execution helper was unavailable after the edit, so the focused
  zero-warning ESLint command could not be rerun in this session.

## 2026-10-08 — Lenient ESLint identifier naming

- Updated the ESLint 9 flat configuration so the core `camelcase` rule is off
  globally, allowing both camelCase application identifiers and snake_case
  Prisma/database identifiers without per-file suppression comments.
- Kept `new-cap` and the Next.js/TypeScript rule sets active; only identifier
  naming was relaxed.
- Kept the legacy `.eslintrc.json` fallback aligned with `eslint.config.mjs` and
  copied both configurations to the live Estuary project.

## 2026-10-07 — Full attached lint report cleanup

- Cleared all 719 diagnostics from the pasted report across the Prisma seed,
  Dashboard and payment-request repositories, beta role pages, Signature
  Settings, Payment Records and shared list pagination.
- Added documented file-scoped `camelcase` exceptions only where identifiers
  must match the existing snake_case Prisma schema; removed the unused Cash
  Advance metadata value without changing repository behavior.
- Reworked beta-session initialization and URL-derived Finance state so effects
  only redirect, synchronize browser history or apply asynchronous results.
  Pagination now resets through derived state rather than a synchronous effect.
- Updated all 17 affected files in the live project and mirrored the available
  generated seed, Dashboard and Cash Advance repository copies.
- Verified the entire live project: `pnpm lint` passes, and
  `tsc --noEmit --incremental false` passes.

## 2026-10-07 — Prisma adapters and Cash Advance records lint cleanup

- Added documented, file-scoped `camelcase` exceptions to the Petty Cash,
  Travel Allowance and Payment Voucher Prisma repositories because their field
  names intentionally mirror the existing snake_case Prisma/database schema.
- Updated the Cash Advance Payment Records list to initialize its beta session
  lazily and guard asynchronous loading updates during effect cleanup.
- Mirrored all available source copies, including the standalone generated
  Payment Voucher Prisma repository.
- The focused lint run now passes with zero diagnostics (resolving the pasted
  set of 888 errors). Petty Cash, Travel Allowance and Cash Advance generated
  TypeScript checks and the full live TypeScript compilation all pass.

## 2026-10-07 — Prisma signature repository camelcase lint fix

- Added a documented, file-scoped `camelcase` exception to the Prisma signature
  repository because its field and compound-key identifiers intentionally match
  the existing snake_case Prisma/database schema.
- Preserved every query and database field name, avoiding a breaking schema or
  migration change. Updated both live and generated copies.
- Focused repository ESLint and the full live TypeScript compilation with
  incremental output disabled both pass.

## 2026-10-07 — Signature and PV service-stub lint cleanup

- Updated both signature upload components so object URLs are created by file
  selection handlers and effects only revoke them during cleanup; successful
  saves also clear the preview.
- Replaced raw signature `<img>` elements with explicit, unoptimized Next.js
  `Image` components and switched the legacy Director upload screen to the
  existing shared `useUserSignature` hook, removing its missing-hook type error.
- Marked the intentionally unused notification, beta-PDF and storage adapter
  inputs as consumed while retaining their explicit not-yet-connected errors.
- Mirrored the shared signature upload changes in generated source. Focused
  ESLint passes with zero diagnostics. Full live TypeScript compilation passes
  with incremental output disabled; the package script itself remains unable to
  write OneDrive's `tsconfig.tsbuildinfo` because of `EPERM`.

## 2026-10-07 — Petty Cash, Travel Allowance and bulk PV lint cleanup

- Updated Petty Cash Director, Finance and Manager queues plus the Staff detail
  page to initialize sessions lazily and guard asynchronous state updates during
  effect cleanup.
- Updated the Petty Cash ledger so filter handlers establish loading/error state
  while its effect only performs the external fetch and guarded callbacks.
- Applied the same session and request-loading pattern to the Travel Allowance
  Director, Finance and Manager queues and the Staff correction page. Finance
  month changes now reset loading state in the input handler.
- Replaced the bulk Payment Voucher row-repair effect with a derived active row
  identifier, preserving the first-row fallback without synchronous effect state.
- Mirrored changes in live and generated source. Focused ESLint passes with zero
  diagnostics, and the Petty Cash, Travel Allowance and bulk Payment Voucher
  TypeScript configurations all pass.

## 2026-10-07 — Claims and Invoice Payment request lint cleanup

- Removed the unused Claims Google Sheet success-message state and initialized
  the Claim form session lazily.
- Updated Claims Manager/role queues to initialize session/loading state without
  synchronous effect setters, guard asynchronous request updates during cleanup,
  and move action predicates outside component memoization so React Compiler can
  preserve the queue filters.
- Updated Invoice Payment Director, Finance and Manager queues plus the Staff
  correction editor with lazy session state and cancellation-safe fetch effects.
- Mirrored the changes in live and generated source. Focused ESLint passes with
  zero errors or warnings; focused Claims and Invoice Payment TypeScript checks
  also pass.

## 2026-10-07 — Travel Allowance and Cash Advance lint cleanup

- Updated Travel Allowance record detail/list loading to initialize the beta
  account lazily and keep `useEffect` state updates inside guarded asynchronous
  callbacks with cleanup cancellation.
- Updated the Cash Advance Director, Finance, Manager and Staff queues to avoid
  synchronous effect state changes. Search/filter handlers now reset pagination
  directly instead of using a pagination-reset effect.
- Initialized the Cash Advance request account and default account-holder name
  without an effect, and replaced three raw signature images with unoptimized
  Next.js `Image` components carrying explicit dimensions.
- Mirrored all changes in live and generated source. Focused ESLint for both
  feature folders and focused TypeScript compilation for both generated feature
  configurations pass with no diagnostics.

## 2026-10-07 — Invoice and Petty Cash records effect lint fixes

- Updated the Invoice Payment record detail/list and Petty Cash records list to
  initialize the beta account lazily instead of synchronously setting it inside
  `useEffect`.
- Loading effects now perform only asynchronous repository calls, guard all
  promise-driven state updates, and cancel updates after cleanup. Updated both
  live and generated copies.

## 2026-10-07 — Claims Payment Records effect lint fixes

- Updated both the Claims records list and record-detail components to read the
  beta session through lazy state initialization instead of calling account and
  checked-state setters synchronously inside `useEffect`.
- Their effects now contain only asynchronous Claim loading, with guarded
  promise callbacks and cleanup cancellation. Updated live and generated files.

## 2026-10-07 — Cash Advance record-detail lint fix

- Removed the unused live Cash Advance records stylesheet import.
- Read the signed-in account through lazy state initialization instead of
  synchronously setting account/error state inside `useEffect`.
- The request-loading effect now performs only the external fetch and updates
  state from its promise callbacks, with cancellation protection during
  unmount or request changes. Updated live and generated source.

## 2026-10-07 — Notification hook effect lint fix

- Fixed `react-hooks/set-state-in-effect` in `use-notifications.ts` by keeping
  the external-store subscription synchronous while scheduling the initial
  `refresh` for the next event-loop turn.
- Cleanup now cancels the pending initial refresh and unsubscribes from both
  notification events. Updated the live and generated copies.

## 2026-10-07 — Director Petty Cash route 404 fix

- Added the missing Director Petty Cash queue route at
  `/beta/director/payment-requests/petty-cash` and the dynamic preview route at
  `/beta/director/payment-requests/petty-cash/[requestId]` in both generated and
  live source.
- The existing sidebar, notification and queue links now resolve to the
  Director queue and `PettyCashDirectorReview` instead of reaching Next.js 404.
- Added both pages to the Petty Cash implementation copy map.

## 2026-10-07 — Non-blocking Petty Cash previews

- Changed all new Petty Cash submissions to enter `PENDING_FINANCE_PAYMENT`
  immediately. Manager, Director and Finance-peer preview steps remain durable
  approval-step assignments but no longer control the request state or Finance
  assignee.
- Staff requests notify both assigned previewers and Finance; Manager requests
  notify the Director and Finance; Director requests notify Finance; Finance
  requests support a different Finance user, Manager or Director as the
  independent previewer while still notifying Finance for processing.
- Manager and Director queues now count missing preview timestamps rather than
  legacy pending-approval states. Their detail screens record informational
  previews only and no longer expose return controls.
- Updated confirmation and Payment Records tracking to show Finance as active
  immediately while unfinished previews remain informational instead of being
  falsely marked complete. Dashboard/sidebar action rules now count assigned
  Petty Cash previews independently from Finance status.
- Updated both copy-ready and live source. Focused Petty Cash TypeScript
  compilation passes. The live compiler reached only the existing unrelated
  missing `use-director-signature` module, and OneDrive blocked writing
  `tsconfig.tsbuildinfo`.

## 2026-10-07 — Petty Cash manual-entry-only cleanup

- Kept the existing Petty Cash manual-entry request, correction, approval,
  Finance, Payment Records and ledger workflows unchanged.
- Removed the Petty Cash Google Sheet entry tab, importer component and
  Sheet-specific submission path. The shared Google Sheet API remains because
  other payment types still use it.
- Removed the generated Petty Cash PDF card from Staff, Manager, Director and
  Finance details; removed Payment Records form ZIP entries and the ledger form
  preview link while preserving receipt/proof links.
- Deleted the Petty Cash PDF component, builder, API route, live PDF template
  and the corresponding now-empty PDF/route directories from both generated
  and live source where applicable.
- Removed the obsolete Petty Cash Google Sheet copy map and updated the Petty
  Cash implementation map, bulk-download notes, README, roadmap and durable
  project memory.
- Verification: `generated/tsconfig.petty-cash.json` passes with zero errors;
  repository searches find no remaining Petty Cash Google Sheet/PDF imports or
  URLs. Live full-project checking was attempted but was blocked by a stale
  `.estuary-next` route validator, an existing unrelated missing signature-hook
  import, and an EPERM write to `tsconfig.tsbuildinfo`. The local dev server was
  not running for an HTTP smoke test.

## 2026-10-06 — Claim PDF route-level 404 follow-up

- Confirmed the running Next.js manifest did not register the newer nested
  `/api/v1/payment-requests/claims/[id]/form` route, which caused the generic
  Next.js 404 before any Claim lookup or PDF generation occurred.
- Added Claim PDF preview/download handling to the already-registered
  `/api/v1/payment-requests/claims/[id]` endpoint behind `?form=1`; use
  `&download=1` for attachment delivery.
- Updated Claim detail preview/download buttons and Claims Payment Records ZIP
  entries to use the stable Claim number with the registered endpoint.
- Applied the change to both `generated/src` and the live Next.js source.
- Live verification against `localhost:3000` for Claim `CL26-10-03`:
  preview returned HTTP 200, `application/pdf`, inline disposition; download
  returned HTTP 200, `application/pdf`, attachment disposition. Focused Claims
  TypeScript compilation also passed.

## 2026-10-06 — Stable Claim form preview and download URLs

- Fixed Claim form Preview, direct PDF Download and Payment Records ZIP entries
  to address the form API with the stable Claim number rather than the internal
  database UUID. The Claims repository already resolves either identifier, so
  this also remains compatible with existing records.
- Applied the fix to both `generated/src` and the live Next.js source under
  `C:/Users/hp/OneDrive/Documents/Estuary-main/src`.
- Confirmed the Next.js development manifest registers the dynamic Claim form
  route at `/api/v1/payment-requests/claims/[id]/form`.
- Verified all six configured Claim templates (Expense, Internet / commute,
  Medical, Mileage, PD and Tech) are present and readable one-page PDF files.
- Focused Claims TypeScript compilation passes. A direct TSX PDF-generation
  smoke test could not start because the local Node runtime failed in
  `os.userInfo()` with `uv_os_get_passwd ENOMEM`; this occurred before project
  code loaded and is an environment limitation, not an application diagnostic.

## 2026-10-06 — Claim type filters for approval and processing queues

- Added a reusable Claim type dropdown beside Search in the Manager, Director
  and Finance Claims queues. The options come from the shared `CLAIM_TYPES`
  domain constant and default to `All Claim types`.
- Combined the type selection with the existing status tabs and text search in
  both grid and list views. Pagination resets automatically when the filtered
  result set changes through the existing list-pagination hook.
- Added responsive queue-filter styling: type and search remain side by side on
  wider screens and stack on small mobile screens.
- Updated both `generated/src` and the live Next.js source under
  `C:/Users/hp/OneDrive/Documents/Estuary-main/src`.
- Verification: focused Claims TypeScript compilation passed with
  `repository/node_modules/.bin/tsc.CMD --noEmit -p generated/tsconfig.claims.json`;
  generated and live Claims CSS each have balanced braces (151/151).

## 2026-09-30 — Consistent correction forms and loading states

- Added one reusable correction-edit layout for Invoice Payment, Travel
  Allowance, Claims, Cash Advance and Petty Cash. Returned remarks now appear
  in a red Action Required card on the right of the form, with a single-column
  responsive fallback.
- Placed the reusable correction and loading files directly in the existing
  `src/shared` folder. No additional `components/shared` folder is required.
- Standardized edit headings to use the record reference (`Edit IV/TA/CL/CA/PC
…`) and added a back link to the matching payment-type record list.
- Left new-request layouts and workflows unchanged; the correction rail is
  rendered only when an existing record is being edited.
- Added a reusable centered loading state and applied it to the available
  Invoice, Travel, Claim, Cash Advance, Petty Cash and Payment Voucher detail
  or amendment loaders. The existing record-list loaders already use this
  Cash Advance-style pattern.
- Left-aligned the Cash Advance reconciliation receipt/proof Drive-link header
  and input within its scrollable column.
- Added `updated-files/EDIT_FORM_AND_LOADING_COPY_FILES.md` with the full copy
  map. Focused TSX syntax validation passes for all 15 changed TSX files. A
  full project type-check remains unavailable in this scaffold because it does
  not contain the complete live alias/dependency tree.

### Correction navigation and typography follow-up

- Reduced the red correction card typography and spacing to the same compact
  scale as the yellow Action Required cards.
- Changed all five correction-form back links to return to the exact Invoice,
  Travel, Claim, Cash Advance or Petty Cash detail record rather than its list.
- Removed underline styling from correction and loading-state back links in
  normal, hover, focus, active and visited states.
- Replaced the Invoice, Travel, Claim, Cash Advance and Petty Cash correction
  loaders with the shared centered loading state. Returned Claims are now
  accepted by the Claim editor in addition to saved Drafts.

## 2026-09-30 — Dedicated Cash Advance reconciliation form

- Removed the View Request/Reconciliation tab switcher from the Staff Cash
  Advance record flow. The Start/Continue Reconciliation action now opens only
  the reconciliation form when the reconciliation view is requested.
- Updated the dynamic Cash Advance route to read `?view=reconciliation` and
  pass that view to the Staff detail component. The previous live route ignored
  query parameters and therefore continued opening the details view.
- Added a client-side `useSearchParams` fallback in the Staff detail component,
  so the reconciliation form still opens from the URL even when an older route
  page is still installed and does not forward the query value.
- Added a `Back to view details` link that returns to the same Cash Advance
  Payment Records detail page without the reconciliation query, restoring the
  yellow Start Reconciliation action card.
- Reworked the reconciliation form and review step to use the same page order
  as the other request forms: back navigation, unboxed page heading with status
  badge, then one bordered form card.
- Preserved the existing expense, Google Sheet, participant allowance, balance
  return, validation, review and submission behavior.
- Made the Cash Spent Summary horizontally scrollable with stable column widths
  and expanded the final field label/help text to clearly request a shareable
  Google Drive receipt or proof link.
- Added complete copy-ready components and stylesheet updates under
  `updated-files`; focused TypeScript and CSS structure checks pass. No
  generated source was changed.

## 2026-09-30 — White correction buttons across Payment Requests

- Standardized the staff-facing correction buttons for Travel Allowance, Petty
  Cash, Invoice Payment and Claims to use a white background, navy text and a
  subtle border by default.
- Added a dark-navy background with white text on hover, matching the Payment
  Voucher and Cash Advance action-card treatment.
- Updated both current combined return-card selectors and older correction-card
  variants where present. Approval, submission and Finance buttons are
  unaffected.
- Updated only complete copy-ready stylesheets under `updated-files`; CSS
  structure checks pass and no generated source was changed.

## 2026-09-30 — Yellow Payment Voucher and Cash Advance action cards

- Changed the rejected Payment Voucher correction card from red to the shared
  yellow Action Required treatment used by returned Payment Requests.
- Changed the Cash Advance Start Reconciliation card to the same yellow visual
  treatment without affecting Manager, Director or Finance action panels.
- Changed the amendment, reconciliation and returned-reconciliation links to
  white buttons with navy text; hover changes them to dark navy with white text.
- Delivered the complete copy-ready files under `updated-files`; no generated
  source was changed. Focused TypeScript and CSS structure checks pass.

## 2026-09-30 — Travel-style request layout for Claims, Cash Advance and Petty Cash

- Reorganized all three request forms to match the Travel Allowance page order:
  page heading and Draft/Correction badge first, Manual/Google Sheet tabs
  second, and the bordered form or Sheet card below.
- Standardized the page labels, active tab styling, spacing and mobile heading
  behavior while preserving each form's existing fields and workflow.
- Hid entry-method tabs during correction flows so returned requests stay on
  their intended amendment form.
- Updated only the complete copy-ready TSX and CSS files under `updated-files`;
  no generated source was changed. The focused TypeScript check passes.

## 2026-09-29 — Payment Voucher submitter action moved to right rail

- Kept the full-width Current Next Action banner as an informational summary,
  but removed the draft submission button and its feedback messages from it.
- Added a dedicated `Submitter action` card at the top of the right-hand column
  with the `Submit to Director` button and submission error/success feedback.
- The right rail now stacks Submitter Action first, any correction/director
  actions next, and Payment Progress below. At narrower widths it follows the
  existing single-column responsive layout.
- Updated both complete detail-source mirrors and the Payment Voucher stylesheet.
  The focused detail TypeScript check passes, CSS blocks are balanced and the
  `updated-files` delivery copies match.

## 2026-09-29 — Dark navy Payment Voucher bulk actions

- Changed the shared bulk Payment Voucher `.primaryButton` from bright blue to
  the existing Estuary navy token (`--bulk-navy`, `#0f2f57`).
- Applied a darker `#0b2443` hover state. This covers both `Continue to preview`
  and `Submit selected`; secondary white actions remain unchanged.
- The complete bulk stylesheet is available under `updated-files`; CSS balance
  and delivery-copy verification pass.

## 2026-09-29 — Payment Voucher detail back-link consistency

- Restyled the Payment Voucher detail back link to match Invoice Payment:
  muted `#526987`, 13px text, 700 weight and no underline.
- Removed the bright-blue/underlined hover treatment so it no longer looks like
  a prominent hyperlink. Navigation behavior and destination are unchanged.
- The complete override stylesheet is available under `updated-files`; CSS
  balance and copy verification pass.

## 2026-09-29 — Payment Records action and Travel status alignment

- Changed the Petty Cash Payment Records list `View record` button to the same
  white background, blue-grey border and navy text used by the other records.
  The override is scoped to Payment Records so workflow action buttons retain
  their existing styling.
- Increased the Travel Allowance list table minimum width and reserved separate
  Status and Action column widths. The long `Pending Finance Verification`
  badge now stays inside its own column instead of extending underneath the
  `View record` button.
- Both complete stylesheets were copied to `updated-files`; CSS block balance
  checks pass.

## 2026-09-29 — Compact Payment Voucher record cards

- Reduced Payment Voucher record-card padding, gaps, radius, title, amount,
  metadata, status, next-action and button sizing to align with the more compact
  Invoice Payment and Travel Allowance record grids.
- Preserved the existing two-column grid, card information and Grid/List
  controls. Only sizing and spacing changed.
- Matched the rejected card's Director Remarks panel to the compact Next Action
  panel using the same padding, radius and label/body typography scale.
- Delivered the complete stylesheet under
  `updated-files/src/features/payment-voucher/components/`. CSS braces are
  balanced and the delivery copy matches the updated source.

## 2026-09-29 — Travel Allowance employee dropdown for every entry

- Removed the Manager-only visibility condition from the Travel Allowance
  Employee Name selector. Every manual Travel Allowance entry now displays the
  Staff dropdown regardless of which form mode rendered the page.
- Removed automatic Staff self-assignment so the dropdown remains usable, and
  kept a compatibility option for previously saved employee IDs that are not in
  the temporary four-person list.
- The change is isolated to Travel Allowance. Its focused TypeScript check
  passes with zero errors.

## 2026-09-29 — Temporary Manager Travel Allowance Staff list

- Added four temporary Staff options to the Manager-only Travel Allowance manual
  form so a Manager can choose an employee when submitting on their behalf.
- Kept the options in `MANAGER_TRAVEL_EMPLOYEES` at the top of
  `travel-allowance-form.tsx` so the official names, IDs and positions can be
  replaced without changing the dropdown implementation.
- The Staff Travel Allowance form is unchanged. The focused Travel Allowance
  TypeScript check passes with zero errors.

## 2026-09-29 — Google Sheet same-page request routing

- Updated Travel Allowance, Cash Advance, Claims and Petty Cash so a retrieved
  Google Sheet no longer sends the requester back to the manual-entry form just
  to select routing information.
- Travel Allowance and Cash Advance now collect their required Manager and
  Director choices in the retrieved-sheet panel and continue directly to their
  existing review screens.
- Claims now collects role-aware reviewers, contact, date, notes and declaration
  in the sheet panel and submits the imported claim directly after policy
  validation.
- Petty Cash now collects date, contact, location, Manager, notes and declaration
  in the sheet panel and submits directly to Manager. It remains Manager-only
  because the existing Petty Cash workflow has no Director approval field.
- Sheet metadata populates the visible same-page controls immediately after
  retrieval, while allowing the requester to correct those values before the
  next action.
- Compacted the Travel Allowance and Petty Cash retrieval summary cards into a
  four-column desktop row with smaller typography and responsive fallbacks.
- Added `generated/GOOGLE_SHEET_SAME_PAGE_ROUTING_COPY_FILES.md`. Focused
  TypeScript checks for Travel Allowance, Cash Advance, Claims and Petty Cash
  pass with zero errors using the repository TypeScript binary.

## 2026-09-27 — Travel Allowance Google Sheet retrieval

- Left Invoice Payment unchanged and implemented the agreed Google Sheet flow for Travel Allowance first.
- Added `Manual form` and `Google Sheet Link` modes. A user may paste any shared Google Sheet URL; one sheet represents one request and every populated row becomes one travel entry.
- The importer validates request date/contact/reviewer emails, travel date/project/reason, meal or special allowance selection, special-allowance reasons and HTTPS supporting-document links. It resolves Manager, Director and Staff emails against Estuary accounts before applying data.
- Retrieved entries, reviewer assignments, request information, remarks and unique Google Drive links populate the normal form. The user must still review the existing form and confirmation screen before submission.
- Added optional `supportingDocumentLinks` to the Travel Allowance snapshot contract and both create/resubmit API schemas. Manager and Director review screens expose those links in Supporting Information. No Prisma migration is required.
- Added `generated/TRAVEL_ALLOWANCE_GOOGLE_SHEET_COPY_FILES.md` with the copy map and exact headings. Focused TypeScript validation passes with zero errors.

## 2026-09-27 — Bulk Payment Voucher Google Sheets link import

- Replaced the bulk Excel/CSV template download and file-upload UI with a single Google Sheets sharing-link field.
- Added a server-side Google Sheet reader that accepts only standard HTTPS `docs.google.com/spreadsheets/d/...` links, preserves the selected numeric `gid`, fetches the CSV export and rejects inaccessible HTML, empty sheets and responses above 2 MB.
- The linked rows are parsed through the existing Payment Voucher header aliases and validation rules, then displayed immediately in a table with amount and valid/issue status before continuing to the existing full preview and draft-creation workflow.
- Renamed the visible tab to `Google Sheet Link` and removed all visible Excel/CSV upload and template-download language. Internal `spreadsheet` source values remain for compatibility with the existing preview state.
- Added `generated/GOOGLE_SHEET_BULK_PV_COPY_FILES.md`. Focused TypeScript validation passes with zero errors.
- Diagnosed the subsequent missing-export error: the live `bulk-payment-voucher-create-flow.tsx` was accidentally replaced with the `BulkPreviewPanel` source, so it no longer exported `BulkPaymentVoucherCreateFlow`. The generated flow file is correct; the copy guide now includes an explicit wrong-file troubleshooting check.
- Fixed shared Google Sheet links without a `gid`: the API no longer forces worksheet ID `0`, which can fail after the original first tab is deleted. It now omits `gid` for the default worksheet and retries through Google's public `gviz` CSV endpoint, while returning the attempted HTTP/sign-in failure details when both methods fail.

## 2026-09-27 — Payment Voucher bulk Manager, Finance and signed downloads

- Added a Manager bulk-preview route that reuses the Director full-detail review modal, requires every selected voucher to be reviewed and records only `projectManagerViewedAt`; it does not approve or move the Payment Voucher workflow.
- Added a Finance bulk-processing route for Director-approved vouchers. Finance reviews every selected record, supplies one payment date and a unique payment reference per voucher, then starts and saves the records sequentially with partial-failure reporting.
- Kept payment proof, PDF generation, recipient signing and final Finance verification individual because those artifacts and outcomes can differ per voucher.
- Added role-aware Manager and Finance bulk workflow links to Payment Voucher Payment Records.
- Added a dependency-free ZIP download for completed signed Payment Vouchers. It supports manually uploaded signed PDFs and digitally signed generated PDFs, and only includes records already visible to the signed-in role and matching the active filters.
- Added `generated/PAYMENT_VOUCHER_BULK_WORKFLOWS_COPY_FILES.md` and a focused TypeScript configuration. The focused check passes with zero errors; no Prisma change is required.
- Placement correction: removed Manager and Finance bulk workflow links from Payment Records. The Manager button now appears in the Payment Voucher preview/Pending Approvals workspace, the Finance button appears in Payment processing, and Payment Records retains only the signed-PV ZIP download.
- Payment Records visual follow-up: forced the five Payment Voucher filters into one desktop row with responsive two-column/mobile fallbacks, and restyled the signed-PV ZIP action as a navy download button with an 18px gap before the Grid/List selector. Focused TypeScript validation passes and the override stylesheet has balanced braces.
- Removed the `Create Payment Voucher` button from Payment Voucher Payment Records. Voucher creation remains available through the role sidebar's Create Payments workflow instead of the records archive.

## 2026-09-22 — Petty Cash Division selector fix

- Added the supplied `DIVISION_TYPES` list to the Petty Cash domain constants
  and changed the expense-row Division field from free text to a dropdown.
- Fixed the controlled select binding from `value={line.accountType}` to
  `value={line.division}`; selections now remain visible after being chosen.
- Focused TypeScript validation passes.

## 2026-09-22 — Consolidated Petty Cash ledger navigation

- Removed the redundant Transactions submenu and route. Director and Finance
  now have only Petty Cash → Overview.
- Overview remains the shared screen for both roles and already contains the
  complete filterable transaction ledger, so no data or visibility was lost.
- Removed the obsolete transaction page/component and Director wrapper from
  the copy-ready implementation map.

## 2026-09-22 — Role sidebar prototype alignment

- Reworked both copy-ready `role-sidebar.tsx` files into four role-specific
  sidebars using separate Dashboard, Create payments, Approvals/Processing,
  Petty cash and Records sections where applicable.
- The labelled sections now render as pale blue-grey cards with compact
  uppercase labels, medium blue-grey navigation text and a dark navy active
  item, matching the supplied prototype while preserving the existing Estuary
  identity header.
- Payment Request is the expandable request-type menu. Claims is included in
  that submenu for every role. Staff and Manager retain Payment Voucher creation; Manager also
  retains Staff voucher preview. Director and Finance receive Payment Voucher
  only in their approval/processing queues.
- Staff has Petty Cash creation. Manager and Finance have its workflow queues;
  Director and Finance have Petty Cash Overview and Transactions. All links
  point to the existing copy-ready routes.
- Focused TypeScript validation through
  `generated/tsconfig.petty-cash.json` passes with zero errors.

## 2026-09-22 — Petty Cash Payment Records grid alignment

- Updated the Petty Cash Payment Records grid to match Invoice Payment: two
  equal columns, larger card typography, blue reference text, top-right status,
  a shaded two-column details panel and a bordered bottom-right View record
  button.
- Retained responsive two-column and single-column breakpoints and added the
  same accessible pressed-state semantics to the Grid/List control.

## 2026-09-22 — Petty Cash Manager queue redesign

- Rebuilt the Manager Petty Cash queue to match the Invoice Payment review
  workspace: account hero, three summary cards, pending/forwarded/all tabs,
  search, Grid/List switch, empty state and pagination.
- Added a Payment Voucher-style list table with a tinted uppercase header,
  bordered rounded table, vertically aligned status pills and right-aligned
  Review request/View details buttons. The optional grid view uses the same
  two-column request cards as the other payment workflows.
- The queue now filters to the signed-in Manager's assignments, defaults to
  records requiring review and treats requests moved beyond Manager approval
  as forwarded to Finance. Focused TypeScript and CSS validation pass.

## 2026-09-22 — Petty Cash Manager approval detail redesign

- Rebuilt the individual Manager approval screen into the same two-column
  hierarchy as Invoice Payment: complete request information and expense table
  on the left, with the Manager decision card and payment-progress tracker
  stacked on the right.
- The left document now contains the request total header, overview fields,
  receipt-linked expense breakdown, total and notes. The action card supports
  approval to Finance or return-to-Staff remarks and changes to a read-only
  result after action.
- Added a four-stage Petty Cash tracker (Submitted, Manager Approval, Finance
  Processing, Paid), assignment checks, loading/access/not-found states,
  feedback notices and responsive single-column behavior. Focused TypeScript
  and CSS validation pass.

## 2026-09-22 — Petty Cash Finance queue and processing redesign

- Rebuilt the Finance Petty Cash queue using the Invoice Payment workspace
  structure: Finance identity hero, three summary cards, processing/paid/all
  tabs, search, Grid/List modes and pagination.
- The Finance list uses the Payment Voucher table treatment with a rounded
  bordered table, tinted uppercase header, status pills and right-aligned
  Process payment/View details actions.
- Rebuilt the Finance processing detail as a left request document with a
  stacked Finance action card and four-stage tracker on the right. Finance must
  verify the date/reference/proof first, then explicitly Mark as Paid to create
  the Money Out ledger entry. Return-to-Staff remains available before payment.
- Focused TypeScript validation passes and the shared Petty Cash stylesheet is
  balanced.

## 2026-09-22 — Finance payment receipt upload

- Replaced the Finance Petty Cash payment-proof URL input with a single receipt
  upload accepting PDF, JPG and PNG up to 2.5 MB. The UI shows the selected
  filename and supports Preview and Remove before verification.
- Kept the existing `paymentProofLink` transport/storage field for compatibility
  but now sends the uploaded file as a data URL. The Finance verification API
  accepts supported receipt data URLs while retaining URL compatibility for
  older records.
- Focused TypeScript and CSS validation pass.

## 2026-09-22 — Shared Petty Cash overview ledger

- Completed the `/beta/petty-cash` and `/beta/petty-cash/transactions` page
  components so empty route files no longer trigger Next.js default-export
  errors. Both routes allow only Director and Finance and render the same
  shared ledger data.
- Expanded Overview into a monthly dashboard with money-in, money-out and
  balance totals plus a complete table for Date, Name, Location, Money In,
  Money Out, Balance, Proof and Notes. Added location, month and search filters,
  loading/empty/error states and a link to the dedicated Transactions view.
- Focused TypeScript and CSS validation pass.

## 2026-09-22 — Petty Cash ledger spacing and notes cleanup

- Added a 22px gap between the Transactions filters and ledger table.
- New paid-request ledger entries now store only the optional Finance note in
  the Notes column instead of generating `request number · requester name`.
  Overview and Transactions also hide that legacy generated value for existing
  rows, displaying an em dash when no genuine note exists.
- Focused TypeScript validation passes.

## 2026-09-21 — Petty Cash feature implementation

- Added the complete no-PDF Petty Cash vertical slice under `generated/src`:
  domain types/policy, browser API, Prisma repository, API routes, Staff form
  and detail, Manager queue/review, Finance queue/review, Director read-only
  wrappers, shared ledger views and Payment Records.
- Workflow is Staff submit (< RM300) → Manager approve/return → Finance verify
  payment → Mark as Paid. The final action locks the location float, checks for
  an existing source-submission disbursement, ensures the RM500 monthly opening
  entry, creates Money Out and decrements the balance transactionally.
- Penang and Kuala Lumpur are independent ledgers. Overview and transactions
  provide location/month filters; the transaction table shows Date, Name,
  Money In, Money Out, Balance, Proof and Notes.
- Enabled Staff New Request → Petty Cash, Manager Pending Approval → Petty Cash,
  Finance Pending Processing → Petty Cash, and Director/Finance Petty Cash
  Overview/Transactions. Integrated Petty Cash into Payment Records.
- Added `generated/PETTY_CASH_IMPLEMENTATION_FILES.md` with every copy path and
  `generated/tsconfig.petty-cash.json` for focused validation. The focused
  TypeScript check passes with zero errors. Runtime database testing remains a
  live-project step. PDF generation is explicitly deferred.

## 2026-09-21 — Petty Cash requirements and architecture

- Captured the proposed Petty Cash feature in
  `generated/PETTY_CASH_REQUIREMENTS.md`: Staff requests below RM300, Manager
  approval, Finance verification/payment, idempotent Mark as Paid, automatic
  money-out entry and balance recalculation.
- Penang and Kuala Lumpur are separate RM500 monthly funds. Director and Finance
  share a read-only ledger presentation with location/month filters; Finance
  retains mutation controls.
- Agreed to reuse the existing Prisma schema without a migration. The legacy
  `PETTY_CASH_TOPUP`/`PettyCashTopupDetail` names remain internal compatibility
  names for the request; `PettyCashFloat` represents the Penang/KL funds and
  `PettyCashEntry` stores monthly opening top-ups and paid disbursements.
  Mark as Paid must lock the float row and check the source submission inside
  one transaction to prevent duplicate money-out entries.
- Documented the required domain, data, component, API and page-route folder
  structure. Four policy assumptions remain to confirm: strict total below
  RM300, no monthly carry-forward, proof required before payment, and Director
  read-only access.
- Added the explicit Director component folder for thin read-only wrappers over
  the shared ledger components. Standardized Staff, Manager and Finance Petty
  Cash beta detail routes on `[requestId]`; their page props must read
  `params.requestId`. API routes retain `[id]`.

## 2026-09-21 — Role sidebar refinement

- Reworked both copy-ready `role-sidebar.tsx` files around the requested role
  navigation. Staff receives Dashboard, Payment Voucher and Payment Request;
  Manager adds Approvals and Payment Records; Director adds Approvals, Petty
  Cash and Payment Records; Finance adds Payment Processing, Petty Cash and
  Payment Records.
- Every role can open New Request and choose Invoice Payment, Travel Allowance,
  Cash Advance or one Claims link. Claims opens the shared form in Expense
  Claim mode; the form itself contains the Internet / Commute, Medical,
  Mileage, PD and Education Tech claim-type selector. My Requests points to
  `/beta/payment-records?scope=mine` so it remains distinct from the full
  Payment Records link.
- Pending Approval and Pending Processing retain nested request-type links to
  the existing role queues. Petty Cash Overview and Transactions are visible
  but disabled as `Soon` because no corresponding routes exist in this
  copy-ready workspace.
- Refined sidebar hover/expanded backgrounds and spacing in
  `generated/beta.module.css`. This workspace has no runnable app or dependency
  manifest, so runtime verification remains a live-project copy-and-check step.
- Revised Payment Voucher role access: only Staff and Manager receive the
  `/beta/payment-vouchers/new` creation link and pass the single/bulk form role
  checks. Director sees Payment Voucher under Approvals → Pending Approval,
  linked to `/beta/approvals`; Finance sees it under Payment Processing →
  Pending Processing, linked to `/beta/finance`. Requester-side amendment and
  follow-up actions continue to use the original submitter's ID. Payment
  Voucher records include records created by the current user, and `scope=mine`
  filters the list to that user's submissions.
- Restored the existing Manager Payment Voucher preview responsibility without
  removing Manager creation access. Approvals → Pending Approval now includes
  `Payment Voucher Preview`, linked to
  `/beta/project-manager/payment-vouchers`, where the Manager can preview Staff
  vouchers as before.

## Current State

- Project: Estuary
- Summary: Manual documentation scaffold initialized; the repository has no documented implementation or product purpose yet.
- Current Worker:
- Current Branch: Not established
- Last Updated: 2026-09-22

## Current Blockers And Quirks

- Product purpose, stack, runtime, and verification workflow are not yet documented.
- No Git metadata was present when this scaffold was initialized.

## Latest Session Changelog

- Organized the user-supplied stylesheet as `output/organized.css` without changing selectors or declarations.
- Consolidated repeated responsive rules into one media block per breakpoint, reducing 15 media blocks to 9.
- Created `output/infographics/payment-voucher-life-cycle-swimlane.png`, a landscape swimlane flowchart based on the supplied payment voucher lifecycle reference.
- The infographic uses five lifecycle stages and role-labelled lanes, with no legend or ARUS logo.
- Generated `generated/local-payment-voucher-store.ts` from the user's current 2,340-line store, adding explicit manual/digital recipient signature selection, recipient manual-PDF upload, Staff manual-PDF upload and confirmation, reset handling, and Finance completion validation.
- Verified that the generated store transpiles without TypeScript syntax errors and that each new exported signature function appears once.
- Generated full replacement files `generated/recipient-signature-panel.tsx` and `generated/recipient-payment-voucher.module.css` for recipient digital/manual signing. The TSX syntax check passed and CSS braces were verified balanced.
- Generated `generated/payment-voucher-detail.tsx` with Staff manual signed-PV upload, confirmation, Finance notification, manual-PDF download, and signature-method/source audit display. TSX syntax transpilation passed.
- Generated `generated/payment-voucher.module.css` from the current full stylesheet with responsive Staff manual-upload card styles; verified 496 opening and 496 closing braces.
- Revised the chosen manual-signature UX by generating `generated/recipient-link-panel.tsx` and its full CSS: manual signed-PV upload now opens in a modal from the existing Staff recipient panel, while the secure recipient link is described as digital signing. TSX syntax and CSS brace checks passed.
- Generated the complete `generated/bulk-csv-upload-panel.tsx` replacement. It downloads the formatted `.xlsx` template through `download-payment-voucher-template.ts`, accepts both `.xlsx` and `.csv`, converts Excel cell values safely (including dates, formulas, rich text, IC numbers, and bank account values), and reuses the existing bulk row validation. A TypeScript project check using the generated file as an overlay reported zero errors in the uploader.
- Generated complete replacements for `generated/bulk-payment-voucher-create-flow.tsx` and `generated/bulk-preview-panel.tsx`. The visible bulk-import terminology now consistently says Spreadsheet Upload / Excel or CSV, while retaining draft creation, draft selection, and submission to assigned Directors. A combined TypeScript overlay check of these files plus the updated uploader reported zero errors.
- Generated `generated/finance-page.tsx` and `generated/finance-payment.module.css` with an accessible Grid/List view toggle beside the Finance queue result count. List view is the default and presents compact PV number, Staff, recipient, division, amount, status, update date, and View details columns; Grid view retains the existing full Finance action panels. The page passed a TypeScript overlay check with zero errors, and the stylesheet has balanced braces.
- Extended the generated Finance Grid/List replacements so List-view `View details` opens a responsive modal containing the live `FinancePaymentPanel`. Finance can perform each currently available action without leaving the queue; the modal follows store updates and displays the new status/action. Added Escape, backdrop, and close-button dismissal plus body scroll locking. Also added the current `AWAITING_RECIPIENT_SIGNATURE` and `AWAITING_STAFF_CONFIRMATION` statuses to the Finance queue/waiting filter. TypeScript reports zero target errors and CSS braces remain balanced.
- Refreshed `generated/payment-voucher-detail.tsx` from the current project and made its back navigation role-aware for Finance: Finance users now see `Back to payment processing` linking to `/beta/finance`; Director and Staff destinations remain unchanged. TypeScript reports zero target errors.
- Generated `generated/payment-vouchers-page.tsx`, `generated/payment-voucher-record-list.tsx`, and an updated `generated/payment-voucher.module.css` to add a shared Grid/List toggle to Payment Records for every role. The list table shows PV number, creator, recipient, division, amount, status, PV date, updated date, and View details. Modern workflow statuses were added to filters and Finance visibility. Both TypeScript targets report zero errors and the stylesheet has balanced braces.
- Generated `generated/approvals-page.tsx` for the redesigned Director workspace. It separates Pending approvals and Approval history, supplies Grid/List controls, history filters, bulk approval access, and a live modal using `PaymentVoucherDetail` for decision-making or read-only review. Prepared callback-compatible updates to the generated shared record list/card for the next handoff. The page and both dependencies pass a combined TypeScript overlay check with zero errors. Approval history is currently derived from voucher state until an immutable decision-event store is added.
- Completed the three Director-workspace dependencies: `generated/payment-voucher-record-list.tsx`, `generated/payment-voucher-record-card.tsx`, and `generated/payment-voucher.module.css`. The shared Grid/List components now support modal callbacks and custom action labels; the stylesheet includes the Director tabs, view selector, responsive review modal, and button normalization. All 43 CSS-module selectors used across the Director page and its two list components are present, and the stylesheet has 551 balanced rule braces.
- Updated the generated shared voucher list CSS so List view is fixed within its container instead of horizontally scrollable. The table now uses a fixed layout and explicit column widths, wraps long content, constrains status badges, and progressively hides secondary columns on narrower screens. The generated stylesheet has 562 balanced braces and no horizontal-auto overflow on the table wrapper.
- Refined the fixed voucher list so status badges remain on one line. The status column now receives 18% width, the recipient column 15%, and table badges use compact padding/font sizing with `white-space: nowrap`.
- Aligned the shared voucher List view with the Finance queue: it now uses the compact eight-column layout (PV number, Staff, recipient, division, amount, status, updated, action), removes the separate PV-date column, and uses Finance-style white outline action buttons with a blue hover state. Column widths and responsive hiding rules were recalibrated while retaining the fixed, non-horizontal-scroll layout.
- Aligned `generated/finance-payment.module.css` with the Director table behavior. The Finance table no longer has horizontal scrolling or a forced minimum width, uses a fixed eight-column layout, preserves the right-side action button, and hides secondary columns at narrower breakpoints. Shared status badges now default to a single line. Both generated stylesheets have balanced braces.
- Updated the generated Finance List view after removing the Updated column. `generated/finance-page.tsx` now renders seven matching columns, while `generated/finance-payment.module.css` redistributes the table widths and gives the action cell 16px left/20px right padding so the outline button no longer touches the table edge. Responsive rules no longer hide the seventh-column action. The table structure validates as seven headers/seven cells and CSS braces remain balanced.
- Redesigned the generated Payment Voucher detail UI to follow the user's cleaner prototype while preserving workflow behavior. `generated/payment-voucher-detail.tsx` now places the title and current-action banner above the two-column content/tracker layout, groups the information sections into one bordered card, adds Print and context-aware PV download actions to the banner, and retains Staff/Director/Finance panels. `generated/payment-voucher.module.css` adds compact information typography, consolidated-card styling, a denser sticky tracker, responsive stacking, and print rules. TSX transpilation reports zero diagnostics, all 34 referenced CSS-module classes exist, and CSS has 621 balanced braces.
- Refined the PV detail replacement to match the two-card wireframe precisely: one consolidated Details card and one tracker card. Removed the duplicate external tracker heading, added the blue current-action icon, exact Print Voucher/Download Signed PV button treatment with icons, Recipient Details and verification badges, itemized breakdown metadata plus subtotal/tax/amount-in-words/grand-total summary, and Finance audit verification styling. TSX transpilation still reports zero diagnostics; all 38 CSS classes exist and CSS has 642 balanced braces.
- Relaxed the Director/shared eight-column list table spacing in `generated/payment-voucher.module.css`: row cell padding increased to 16px/12px, the action column increased from 9% to 13%, and its cell now has 16px left/20px right padding. Other columns were proportionally rebalanced to retain a 100% fixed, non-scrollable layout, including a 21% single-line status column.
- Strengthened the PV detail prototype styling so legacy beta rules cannot visually override it: the full Details card now has a visible outer border and section separators, Payment Details includes the requested thin divider, the layout uses an approximately 2:1 details/tracker split, and the action banner enforces a pale-blue background, blue square icon, white Print button, and bright-blue Download button. Validation remains clean with zero TSX diagnostics, no missing classes, and 646 balanced CSS braces.
- Recalibrated the final PV detail CSS directly from the user-supplied Tailwind prototype HTML. The generated view now maps the prototype's 20px action-card padding, 40px icon, 16px action title, 12px description/buttons, 24px lower-grid gap with an 8/4-equivalent split, 24–32px detail section padding, 10px labels/12px values, and 24px tracker markers with 12px/11px step typography. Replaced temporary Unicode action symbols with the prototype's inline SVG check, printer, and download icons. Validation reports zero TSX diagnostics, no missing styles, and 715 balanced CSS braces.
- Added a final high-specificity PV detail prototype block to `generated/payment-voucher.module.css` that explicitly enforces the requested three-card composition: one full-width Current Action card, then a two-column row containing the full Details card and Payment Progress card. It locks card borders/backgrounds, internal thin separators, compact typography, exact print/download hierarchy, 2:0.96 lower-grid proportions, a dense tracker, and responsive one-column stacking. The TSX still has zero syntax diagnostics, all CSS-module classes resolve, and the stylesheet has 705 balanced braces.
- Removed duplicate action icons defensively. The latest TSX contains only the prototype SVG icons, and the CSS now suppresses any legacy `aria-hidden` text-icon spans left in a manually merged copy; the action-icon container also uses zero font size so a leftover check character cannot render beside its SVG. CSS has 717 balanced braces.
- Simplified shared voucher grid cards: `generated/payment-voucher-record-card.tsx` no longer renders the Next Action block for rejected vouchers, leaving only the Director's remarks. `generated/payment-voucher.module.css` replaces the Next Action block's blue left indicator with a neutral one-pixel border for all other statuses. TSX transpilation reports zero diagnostics and CSS remains balanced.
- Removed the dark-red left indicator from `.notice` in the generated Payment Voucher stylesheet. Amendment/error notices now use a consistent thin `#fecaca` border on all four sides while retaining the light-red background and readable dark-red text. CSS remains balanced at 735 rules braces.
- Redesigned the rejected/amendment state in the generated PV detail files. A rejected voucher now uses one compact red Action Required banner containing the rejecting Director, amendment guidance, a dated remarks box, and the sole Amend Payment Voucher link. The previous separate rejection notice was removed, eliminating duplicated messaging/actions. Print Voucher was removed from every status; non-rejected records retain only the context-appropriate PV download action. TSX transpilation reports zero diagnostics, only one Amend label remains, no Print action remains, all CSS classes resolve, and CSS has 735 balanced braces.
- Generated `generated/role-sidebar.tsx` and `generated/beta.module.css` for the first Payment Request navigation step. After reviewing the Prisma schema, the Staff sidebar now shows three clean entries: Payment Voucher, Payment Request, and Petty Cash Top-up. Payment Request links to the single shared `/beta/payment-requests/new` form; its four Prisma-backed types belong in that form's dropdown rather than as sidebar children. Petty Cash remains clearly marked Soon, while other roles and Records navigation are preserved. The provisional Staff → Manager → Director → Google Form → Finance flow is intentionally not implemented until Finance confirms it.
- Generated `generated/payment-requests-new-page.tsx` as the complete replacement for the currently empty beta Payment Request creation page. After correcting an initial prototype-styled draft, the page now reuses the established Beta Payment Voucher CSS module and its panel, form-section, responsive line-entry, summary, notice, and action patterns. Its dropdown values remain compile-time checked against Prisma's `PaymentType` enum, while draft saving temporarily uses the existing prototype API until Prisma persistence and the final workflow are confirmed.
- Began the Payment Voucher PostgreSQL migration with a database-backed vertical slice. Generated a singleton Prisma client, a Payment Voucher Prisma repository, real collection/detail API routes, a browser API client, an async database-backed `usePaymentVouchers` hook, and a database-backed Staff creation flow. Creation now atomically allocates a monthly PV number and writes `Submission`, `PaymentVoucherDetail`, `SubmissionLine`, `ApprovalStep`, `SubmissionTransition`, and `AuditEvent` records in one transaction. Compatibility-only UI fields that are absent from the normalized schema are kept in the immutable CREATE transition snapshot. Approval, amendment, Finance processing, binary document storage, external signature tokens, and existing browser data migration remain follow-up phases; the generated creation flow explicitly prevents a rejected amendment from silently falling back to localStorage.
- Verified the six-file PostgreSQL vertical slice with the project's TypeScript compiler; it reports zero errors. A live `prisma migrate status` check resolved the configured datasource as PostgreSQL database `estuary` on `localhost:5432` but failed at the schema engine because no process is listening on port 5432. Database runtime verification and migration status remain blocked until PostgreSQL is started locally or `DATABASE_URL` is changed to the reachable server address.
- Generated `generated/seed.ts`, a rerunnable Prisma seed for the database-backed Payment Voucher slice. It creates the `beta-arus-org` organization, all IDs used by the Beta accounts, active memberships and roles, GL accounts 5100/5200/5300, reference areas/projects, and Payment Voucher workflow version 1 with the current ten states and eleven transition rules. It deliberately creates no dummy Payment Vouchers.
- Diagnosed the first live database test. The one-off migration-status command connected successfully through `127.0.0.1:15432`, but its temporary `DATABASE_URL` was removed afterward, so Prisma Studio/app processes still need the same working URL in their own environment. The actual `src/app/api/v1/payment-vouchers/route.ts` was also inspected and remains the original `betaNotImplemented` stub; this directly explains the UI message “Create Payment Voucher is scaffolded but not connected to the database yet.” The generated collection route still needs to replace that exact file, followed by a dev-server restart.
- Extended the generated Beta Payment Request page with supporting-document selection. Staff can select up to ten PDF/PNG/JPG files of at most 10 MB each, see file names and sizes, avoid duplicates, remove individual files, and send their filenames in the draft payload. The current JSON API does not persist binary file contents, so a multipart/object-storage endpoint plus Prisma `Document` and `SubmissionEvidence` writes remain required for real uploads.
- Diagnosed the Director approval failure after database-backed PV creation: `payment-voucher-detail.tsx` was still calling the old localStorage approve/reject functions, while both action API routes remained placeholders. Generated database-backed approve/reject repository operations, real action routes, browser API methods, and an updated async detail handler. The transaction validates the assigned active Director, records `ApprovalDecision`, `SubmissionTransition`, `AuditEvent`, updates the approval step and current submission state, and maps the stored signature key. All generated database files pass the project TypeScript compiler.
- Changed the generated PostgreSQL Payment Voucher numbering from the date-like monthly format `PV-YYYY-MM-NN` to the requested annual sequence `PV-YYYY-NNNN`. `DocumentSequence.month = 0` is reserved internally for the yearly PV counter, allowing numbers such as `PV-2026-0001` and `PV-2026-0002` without a Prisma schema migration. Existing issued voucher numbers are intentionally left unchanged. The complete database overlay still passes TypeScript validation.
- Generated the database-backed Project Manager preview slice. The repository now validates the assigned active Manager, writes an idempotent informational `MANAGER_PREVIEW` submission transition plus audit event, and leaves the workflow state unchanged. Added the real manager-preview API route and browser method, updated the Manager card to await the database action, and updated the Manager page to refresh counts/queues afterward. The complete database overlay passes TypeScript validation.
- Rebuilt the single Payment Voucher creation form styling inside the user-supplied shared `payment-voucher.module.css`, aligned with the clean receipt-style review page without changing the sidebar or form data/validation. The form uses a unique `formPanel` root so its overrides do not leak to other components. Removed the obsolete legacy review-page selectors from the shared stylesheet because the review screen now owns its separate `payment-voucher-review.module.css`; no extra form CSS file remains. The PV-specific Voucher Lines breakdown, responsive layout, summary, amount in words and navy grand-total bar remain. TypeScript passes, all form CSS-module references resolve, no legacy review-only selectors remain, and CSS braces are balanced.
- Rebuilt the single-PV Step 2 review as an isolated receipt-style page using `generated/payment-voucher-review.tsx` and a new review-only CSS module. It follows the supplied prototype without changing the sidebar or shared PV pages. Added review-step reporting from `PaymentVoucherCreateFlow` to `PaymentVoucherCreateWorkspace`, allowing the workspace to hide the redundant Creation Method / Single payment voucher toolbar only while Step 2 is visible. The combined generated overlay passes TypeScript validation.
- Rebuilt the Staff Payment Voucher review step from the supplied HTML prototype without changing the sidebar or other screens. `generated/payment-voucher-review.tsx` now presents a compact Step 2 header and one unified receipt-style card containing general, recipient, and payment information, a responsive itemized breakdown with aligned totals, amount in words, supporting documents, and a quiet footer action row. Added the isolated `generated/payment-voucher-review.module.css` so the redesign cannot alter the form, records, details, Director, Finance, or sidebar UI. Existing amendment and submission behavior is preserved. TypeScript passes, all 32 referenced CSS classes exist, and CSS braces are balanced.
- Restyled only the Payment Breakdown inside the generated creation form to match the compact light wireframe. Voucher Lines now shows an item-count badge and a small pale-blue Add line button; the line-entry grid uses a subtle table header and denser controls; and the amount-in-words, subtotal, tax, and grand total share a light two-column summary with no navy total bar. Payment Voucher fields and calculations are unchanged, responsive stacking is retained, the existing shared stylesheet remains the sole form CSS file, TypeScript passes, and CSS braces are balanced at 761/761.
- Corrected the Payment Voucher form scope after the user clarified that the supplied shared module's screen width must remain unchanged. Rebuilt `generated/payment-voucher.module.css` from the latest supplied module, removed obsolete legacy Staff review rules now owned by `payment-voucher-review.module.css`, restored `generated/payment-voucher-form.tsx` to the original full-width `.panel` wrapper with no review-like form-card header, and limited the visual redesign to Payment Breakdown. TypeScript passes, all form CSS classes resolve, no `.formPanel` or legacy review selectors remain, and CSS braces are balanced at 696/696.
- Increased only the compact Payment Breakdown typography for readability: column labels, line inputs, totals, amount-in-words text, item badge, and Add line button are now slightly larger, with Grand total increased to 20px. Layout dimensions and the rest of the form remain unchanged; CSS braces remain balanced at 696/696.
- Located the Beta Payment Request form, which was implemented directly in `src/app/beta/payment-requests/new/page.tsx` rather than under `features`. Generated a clean feature split: `payment-request-form.tsx`, its isolated `payment-request-form.module.css`, and a thin `payment-requests-new-page.tsx` route. The form now follows the supplied unified-card wireframe with Request Overview, Recipient/Vendor, supporting-document upload, Approver Workflow, compact Payment Breakdown, amount-in-words, totals, and a dark action footer. Existing four Prisma-backed Payment Request types, validation, file checks, and prototype draft API behavior are retained; Petty Cash remains separate. TypeScript passes, all 33 CSS-module classes resolve, and CSS braces are balanced at 91/91.
- Increased typography consistently across the generated Payment Request form for parity with the Payment Voucher form. Section headings are now 18px, descriptive text 13–14px, labels 12px, main inputs 14px, breakdown inputs 13px, row totals 14px, final total 18px, and the primary action 13px. Widths, spacing structure, responsive layout, and behavior are unchanged; TypeScript still passes and CSS remains balanced at 91/91.
- Enabled Add line for every Payment Request type, including Invoice. Removed the disabled button condition and handler guard, stopped request-type changes from collapsing Invoice back to one line, and clarified that Invoice starts with one line but may be split across accounts. TypeScript validation passes.
- Fixed duplicate Payment Request line React keys after removing and re-adding lines. Line IDs no longer derive from `current.length + 1`; a monotonic `useRef` counter now issues each new line number once for the component session. TypeScript validation passes. Existing duplicate state from hot reload requires one browser refresh after copying the replacement.
- Diagnosed the Manager-preview missing-export errors as file-placement issues, not missing implementation. The completed browser API was copied under `src/domain/payment-vouchers/payment-voucher-api.ts` instead of `src/data/payment-vouchers/payment-voucher-api.ts`, and the completed repository was placed under `src/domain` with the misspelled filename `prisma-payment-voucher-respository.ts`. The correct `src/data` files still lack the Manager exports, and the actual `[id]/manager-preview/route.ts` is zero bytes. The existing generated API, repository, and manager-preview route form a complete validated replacement set and expose both required Manager functions.
- Diagnosed “records disappear after reopening” as a database-read failure rather than data loss. PostgreSQL at `127.0.0.1:15432` is reachable, but the `DATABASE_URL` currently loaded from the project's `.env` fails authentication for `adlina_dev`. The supplied runtime trace confirms Prisma authentication failure in `listPaymentVouchersFromDatabase`. Prisma Studio was launched from a separate PowerShell session containing the valid temporary URL, while the dev server was launched from VS Code's separate terminal, which did not inherit that variable. `usePaymentVouchers` catches the failed GET and resets records to `[]`, while the records page ignores the hook's `error`, making the failure look like an empty database. The environment variables and `pnpm dev` must be run in the same terminal; later, surface the hook error in the page UI.
- Confirmed the project `.gitignore` contains `.env*`, so a correct local `.env` can persist the database URL across terminal and app restarts without being committed to Git. This stores the credential locally (and potentially in the user's OneDrive-synced project), so it should only be used if allowed by the team's secret-handling policy. The `127.0.0.1:15432` tunnel/server connection may still need to be started separately whenever it is unavailable.
- Diagnosed the empty Project Manager Payment Voucher queue as an identifier mismatch. The Manager page filters by the signed-in beta account ID `nadia-hassan`, while the Staff form was storing the placeholder `operations-manager`. Updated `generated/payment-voucher-form.tsx` so new vouchers store `nadia-hassan`, and updated the generated Prisma repository to normalize the old placeholder for existing vouchers both when listing and recording Manager preview. The complete Payment Voucher database overlay passes TypeScript validation.
- Fixed the Project Manager list view's clipped `View details` button by expanding the action column to 14%, rebalancing the other desktop columns, reducing action-cell side padding, and constraining the button to its available cell width. CSS remains balanced at 122/122 rule braces.
- Added Finance/Director-style Grid and List modes to the generated Project Manager Payment Voucher queue. List is the default and shows PV number, recipient, division, amount, workflow status, preview status, and a View details action. The action opens a responsive modal containing the existing live Manager preview card, so Mark as viewed still refreshes the queue and counts. Added Escape/backdrop/close dismissal and body scroll locking. The isolated Manager UI TypeScript check passes; all 39 CSS-module classes resolve and the stylesheet has balanced braces.

- Generated the first database-backed Finance Payment Voucher slice. Added active `FINANCE_ADMIN` membership validation, an idempotent `APPROVED_FOR_PAYMENT` to `FINANCE_PROCESSING` transition, durable payment date/reference/remarks/actor persistence, append-only `RECORD_PAYMENT` transition metadata, and audit events. Added two real Finance API routes and browser API methods, then updated the Finance panel/page to await the server actions and refresh PostgreSQL-backed records. Payment-proof filenames are recorded as pending metadata only; actual proof bytes and generated PDFs remain blocked on the existing S3 storage stub and are intentionally the next document-storage phase. The isolated Finance database overlay passes TypeScript validation.

- Diagnosed the Next-generated `.estuary-next/dev/types/validator.ts` errors after adding Finance routes. Both Finance source routes now exist and contain valid code, so their validator diagnostics are stale generated-cache output. A separate real error remains: `src/app/beta/payment-requests/[requestId]/page.tsx` is a zero-byte file. Generated `payment-request-detail-page.tsx` to restore that beta route using the existing `PaymentRequestDetailScreen`. Stop Next, remove only `.estuary-next`, restart the dev server, and restart the VS Code TypeScript server; never edit generated validator files.

- Added `generated/start-estuary.ps1` to prevent repeated empty-record symptoms caused by launching Next.js without the temporary database environment. The script stores no password, checks the `127.0.0.1:15432` tunnel, prompts securely, sets `DATABASE_URL`/`DIRECT_URL` only in its process, verifies Prisma migration connectivity, and launches the development server in that same process. PowerShell parser validation reports no syntax errors.

- Fixed the database-backed Finance PDF action while preserving the already-working client-side PDF builder/download. Finance now downloads the PDF in the browser, then calls a real POST `/api/v1/payment-vouchers/[id]/pdf` route instead of the localStorage `generatePaymentVoucherPdf()` operation. The repository validates saved payment information and active Finance membership, records the annual PV filename and client-download mode in the transition/audit trail, and moves `FINANCE_PROCESSING` to `AWAITING_RECIPIENT_SIGNATURE`. Mapping supports the generated filename/time without pretending that PDF bytes exist in S3. Also aligned new Finance-start transitions with the seeded `START_FINANCE_REVIEW` action while retaining fallback mapping for earlier beta rows. The Finance/PDF database overlay passes TypeScript validation.

## Next Recommended Step

- Copy and test the generated Finance start-processing/payment-information slice. After those values survive a restart, connect the S3-backed payment-proof upload and generated Payment Voucher PDF lifecycle.

# 2026-09-08 — External recipient Prisma slice

- Prepared a complete database-backed external recipient flow under `generated/`.
- Secure recipient tokens are generated with 32 random bytes; only SHA-256 hashes
  are stored in `ExternalActionToken`. Issuing a new token revokes prior unused
  tokens for the Payment Voucher, and links expire after seven days.
- Added internal link-issuance and public token-lookup/signature route files.
- Updated the Staff recipient-link panel and recipient portal to use the API
  instead of local Payment Voucher storage.
- Digital recipient signatures now transition the voucher from
  `AWAITING_RECIPIENT_SIGNATURE` to `AWAITING_STAFF_CONFIRMATION`, mark the token
  used, and write transition/audit records in PostgreSQL.
- Because private object storage is unavailable, the beta stores the signature
  data URL in transition metadata. This is temporary and must be moved to private
  object storage before production.
- `generated/tsconfig.recipient-database.json` passes TypeScript checking.
- Copy mapping and the manual test sequence are documented in
  `generated/RECIPIENT_DATABASE_FILES.md`.

# 2026-09-08 — Shared Payment Voucher records route diagnosis

- Diagnosed the “Project Manager access required” screen from the shared Payment
  Records flow.
- `src/app/beta/payment-vouchers/page.tsx` currently contains the Project Manager
  queue implementation, so all roles reaching it are incorrectly blocked.
- Restore `generated/payment-vouchers-page.tsx` to that shared route.
- Keep the Manager-specific queue at
  `src/app/beta/project-manager/payment-vouchers/page.tsx`.
- The generated shared page supports Staff, Director, Manager, and Finance with
  role-appropriate record filtering and passed its focused TypeScript check.

# 2026-09-08 — Recipient action button sizing

- Updated `generated/recipient-link-panel.module.css` so recipient workflow
  buttons use a compact 40px height, content-sized width, smaller padding, and
  single-line desktop labels. Mobile buttons remain full width.

# 2026-09-08 — Recipient button alignment follow-up

- Refined the recipient action cards: headings and descriptions reserve matching
  desktop space so the first buttons align; button labels wrap within the card
  instead of overflowing. Single-column layouts remove the reserved height.

# 2026-09-08 — Recipient portal wireframe redesign

- Updated the generated external-recipient interface to follow the supplied
  compact wireframe: one receipt-style left column and a sticky confirmation/
  signature card on the right.
- Refined the voucher header, disbursement summary, recipient information,
  line-item table, total, upload drop zone, acknowledgement copy, and responsive
  layout without changing API or Prisma behavior.
- Files: `generated/recipient-payment-voucher-view.tsx`,
  `generated/recipient-signature-panel.tsx`, and
  `generated/recipient-payment-voucher.module.css`.
- Focused recipient TypeScript check passes.

# 2026-09-08 — Recipient scrolling and overview alignment

- Removed sticky positioning from the recipient confirmation column so both
  sides scroll naturally with the page.
- Rebuilt Payment Overview as one four-column information grid: PV date,
  payment date, division and payment method on row one; payment reference,
  recipient reference, purpose and payment proof on row two.
- Updated generated recipient view/CSS pass the focused TypeScript check.

# 2026-09-08 — Recipient confirmation notice placement

- Moved recipient success/error notices outside the two-column CSS grid so they
  render directly below the public header instead of being auto-placed below the
  receipt and signature columns.
- Updated generated recipient view/CSS pass the focused TypeScript check.

# 2026-09-09 — Staff confirmation Prisma slice prepared offline

- User is working from home and the Penang database endpoint currently returns
  `TcpTestSucceeded: False`; live database testing is deferred until network or
  server access returns.
- Prepared the Staff action after a recipient submits a digital signature.
- The original Staff submitter can confirm a voucher only in
  `AWAITING_STAFF_CONFIRMATION`. The database operation records
  `CONFIRM_SIGNED_PV`, populates `signature_verified_at`, creates an audit event,
  and moves the voucher to `PENDING_FINANCE_VERIFICATION`.
- Added the explicit route file
  `generated/payment-voucher-staff-confirmation-route.ts` and changed the Staff
  panel from the local store to the Payment Voucher API.
- Copy mapping is in `generated/STAFF_CONFIRMATION_DATABASE_FILES.md`.
- Focused TypeScript checking passes; no live DB call was attempted.

# 2026-09-09 — Final Finance verification Prisma slice

- Prepared the Finance action after Staff confirms the recipient signature.
- Normal path: `PENDING_FINANCE_VERIFICATION` -> `COMPLETED` using the `COMPLETE`
  transition, with `closed_at`, transition history and audit event persisted.
- Correction path: Finance can return the signed PV with remarks using
  `RETURN_SIGNED_PV`, clearing current signature state, revoking active tokens,
  and returning the voucher to `AWAITING_RECIPIENT_SIGNATURE` for a fresh link.
- Updated repository, API helper, Finance panel, and two explicit Finance route
  files under `generated/`.
- Focused Finance TypeScript checking passes. No live database call was made
  because the user is working remotely and TCP connectivity is unavailable.

# 2026-09-09 — Manual signature Prisma slice

- Completed both manual-signature alternatives for the single Payment Voucher
  workflow while preserving the digital-signature option.
- The recipient portal now lets the recipient choose digital signing or
  download, sign and upload a PDF. Recipient manual upload moves the voucher to
  `AWAITING_STAFF_CONFIRMATION` for the original Staff submitter to review.
- The Staff fallback upload now uses an API instead of local browser storage.
  A PDF received by email can be uploaded and confirmed in one action, moving
  the voucher directly to `PENDING_FINANCE_VERIFICATION` and revoking the
  recipient token.
- Manual PDF data is temporarily stored in transition metadata with a 2.5 MB
  source-file limit because private object storage is not available. This is
  beta-only and must be replaced before production.
- Added two explicit route files, updated repository mapping, API helpers, and
  both recipient/Staff components. Copy and test instructions are in
  `generated/MANUAL_SIGNATURE_DATABASE_FILES.md`.
- `generated/tsconfig.recipient-database.json` passes offline TypeScript
  checking; no live database call was made.

# 2026-09-09 — Payment Request sidebar hierarchy

- Began the Payment Request prototype while database connectivity is
  unavailable.
- Updated the generated Staff sidebar to show Travel Allowance, a nested Claims
  group with five claim types, Invoice Payment, Cash Advance and Petty Cash.
- Invoice Payment is the only enabled request link for now; unfinished request
  types are visible as `Soon` items to avoid broken routes.
- Added reusable nested-navigation rendering and matching CSS indentation.
- Copy mapping is documented in
  `generated/PAYMENT_REQUEST_SIDEBAR_FILES.md`.
- The focused sidebar TypeScript check passes.

# 2026-09-09 — Invoice Payment local prototype form

- Added a dedicated Invoice Payment route, component and CSS rather than
  extending the generic request-type selector.
- Added the previously empty Payment Request domain types and local repository.
- The form covers request/staff/project details, vendor and e-invoice URL,
  GIRO/instant transfer, payment portion, requested amounts, supporting
  documents, Manager/Director reviewers, optional remarks and review-before-
  submit.
- Local submission creates an `INV-YYYY-NNNN` reference and begins at
  `PENDING_MANAGER_REVIEW`.
- Supporting document data URLs are retained for prototype review, capped at
  five documents and 2.5 MB combined to reduce local-storage quota failures.
- Copy mapping is in `generated/INVOICE_PAYMENT_FORM_FILES.md`.
- `generated/tsconfig.invoice-payment.json` passes TypeScript checking.
- Corrected an initial requirements mismatch: removed the generic accounting
  line-item/Payment Breakdown table from Invoice Payment. The form now stores
  Invoice Total, informational Tax/SST and Amount Requested. Amount Requested is
  calculated automatically for 50% upfront, 50% balance and full payment, or
  entered manually for Other. Manager review was updated to the same model and
  the local-storage key advanced to `estuary-payment-requests-v2` to avoid
  loading incompatible prototype records.
- Restyled the Staff pre-submission review page to the supplied invoice
  prototype. It now presents a compact Ready for Review header, request hero
  and total, four-column parties/project and financial summaries, active
  e-invoice link, individual document downloads, and aligned Back/Submit
  actions. Form persistence and workflow behaviour are unchanged. Focused
  TypeScript validation passes and CSS braces are balanced.
- Copy follow-up: the user's Manager `[requestId]/page.tsx` and an incorrectly
  created Manager `new/page.tsx` were both empty (0 bytes), producing Next.js
  validator `TS2306: file is not a module`. The Manager queue page was missing.
  Correct layout is a queue `invoice-payments/page.tsx`, a populated
  `[requestId]/page.tsx`, and no Manager `new` route; Staff owns the separate
  `payment-requests/invoice-payment/new/page.tsx` route.
- Final verification after the user corrected the tree: the Staff creation
  page and both Manager pages exist with non-empty code, the incorrect Manager
  `new` folder is absent, and the full project check
  `tsc --noEmit --incremental false` passes. Remaining red squiggles in an open
  generated validator editor are stale VS Code state.
- Runtime follow-up: inspected the Staff Invoice creation route and its imported
  client component after Next reported “default export is not a React
  Component.” Both exports are valid and the full type check passes. No Node
  development process was listening on ports 3000-3002 during diagnosis, so a
  clean cache removal and single-server restart is required rather than another
  route-code change.
- Extracted the Staff pre-submission review into dedicated
  `invoice-payment-review.tsx` and `invoice-payment-review.module.css` files.
  `invoice-payment-form.tsx` now owns form state/validation and renders the
  review component when the user continues. The focused TypeScript check passes
  and the new review stylesheet has balanced braces. The copy map lists both
  new component files and their exact destinations.
- Removed the confirmation screen's Print/Save action at the user's request and
  right-aligned the remaining Create Another and Track buttons. The responsive
  mobile layout still stacks both actions at full width; TypeScript validation
  passes.
- Fixed the Manager queue grid-card status colour: the request-number selector
  had also overridden the pending badge text to blue. It now targets only the
  first/request-number span, so Manager Review Required remains amber in both
  grid and list views.
- Redesigned the Manager Invoice Payment detail/review component to the supplied
  prototype: a single bordered information card on the left, a Manager action
  card and payment-progress card on the right, compact request/status hero,
  aligned request/invoice/payment sections, and downloadable document rows.
  The tracker uses the agreed five stages (Submitted, Manager, Director,
  Finance Verification, Completed) and derives its active/completed state from
  the locally stored request status. The responsive layout moves the action and
  tracker above the details on narrow screens. Focused TypeScript checking
  passes and the shared Manager stylesheet remains balanced.
- Aligned the Invoice Payment Manager queue with the existing Payment Voucher
  previews workspace: matching padded bordered header, typography, signed-in
  summary card, page spacing, summary-card sizing and queue-panel radius. Also
  corrected the queue description so it no longer refers to the removed
  Payment Breakdown table. Mobile page padding mirrors the voucher workspace;
  the focused Invoice Payment TypeScript check passes.
- Added a separate Staff submission confirmation component and stylesheet,
  matching the supplied prototype while using the correct five-stage workflow:
  Request Submitted, Manager Review, Director Review, Finance Verification and
  Completed. It displays the generated reference, request summary, assigned
  Manager, working copy-reference, print/save, create-another and Payment
  Records actions. The copy avoids promising unimplemented email delivery or
  recall behaviour. `invoice-payment-form.tsx` now renders this component after
  local creation. Focused TypeScript validation passes and CSS braces balance.
- Added the complete local Invoice Payment Director slice. It includes an
  assigned-request queue, Director detail/approval interface, dedicated CSS,
  App Router wrappers, and an enabled Director sidebar entry. Director approval
  requires no signature and advances `PENDING_DIRECTOR_REVIEW` to
  `PENDING_FINANCE_REVIEW`; returning requires remarks and sends the request to
  `RETURNED_TO_STAFF`. Domain records now retain optional Director actor,
  review/return timestamps and return remarks. The detail page follows the same
  two-column prototype and five-stage progress tracker used for Manager review.
  Focused TypeScript validation passes and the Director CSS is balanced.
- Added Grid/List switching to the Director Invoice Payment queue, matching the
  Manager queue. Grid cards show reference, status, vendor, project, requested
  amount, requester and document count; both views retain the same filters and
  detail links. Pending badge text remains amber because the request-number
  colour selector is scoped to the first card-header span. TypeScript checking
  passes and the stylesheet remains balanced.
- Standardized Payment Requests navigation for Staff, Manager, Director and
  Finance through one shared sidebar item builder. Every role now receives the
  expandable hierarchy through Travel Allowance, nested Claims, Invoice
  Payment, Cash Advance and Petty Cash. Only implemented role routes are
  enabled; future modules display Soon. The nested Invoice label was shortened
  to `Invoice Payment` so the active item stays on one line, and redundant
  Director claim/advance entries were removed. Queue/detail paths automatically
  expand and activate their parent submenu. Sidebar TypeScript checking passes.
- Updated Manager and Director sidebars so Invoice Payment is nested beneath an
  expandable/collapsible Payment Requests branch, matching the Staff navigation
  pattern. The branch opens automatically for each role's Payment Request queue
  and detail routes, and nested links remain active on `[requestId]` pages.
  Focused sidebar TypeScript validation passes.

# 2026-09-09 — Invoice Payment Manager review

- Added the Manager Invoice Payment queue at
  `/beta/project-manager/payment-requests/invoice-payments` with pending,
  forwarded and all filters plus grid/list views.
- Added the `[requestId]` detail page and review component. The assigned Manager
  can inspect invoice details, open the e-invoice URL, download locally retained
  documents, review the requested amount, forward to the Director without
  a signature, or return to Staff with required remarks.
- Extended the local repository with guarded Manager forward/return actions and
  persisted timestamps/actor IDs. Forwarding moves to
  `PENDING_DIRECTOR_REVIEW`; returning moves to `RETURNED_TO_STAFF`.
- Added the Manager sidebar link and updated the copy map in
  `generated/INVOICE_PAYMENT_FORM_FILES.md`.
- Focused Invoice Payment and sidebar TypeScript checks pass.
- Refined submenu emphasis: Payment Requests and Claims use regular text while
  collapsed and become bold only when expanded.
- Follow-up: diagnosed unstyled native submenu buttons in the user's copied CSS.
  The copied file retained an obsolete, unclosed `.navigationBranchLabel {`
  fragment before `.navigationBranchButton`, causing the new rules to be parsed
  incorrectly. The generated `beta.module.css` is balanced and should replace
  the malformed copy in full.

# 2026-09-09 — Collapsible Payment Request navigation

- Replaced the permanently expanded Payment Request hierarchy with accessible
  expand/collapse submenu buttons for `Payment Requests` and `Claims`.
- Added rotating chevrons, keyboard focus styling, `aria-expanded`, associated
  submenu IDs, and compact nested indentation.
- Payment Requests starts expanded on its own routes and collapsed elsewhere.
- The focused sidebar TypeScript check passes after the interaction change.

# 2026-09-10 — Invoice Payment Finance verification

- Added the complete local Finance slice: Grid/List queue, verification detail
  interface, responsive Finance CSS, and queue/detail App Router wrappers.
- Finance sees requests that reached `PENDING_FINANCE_REVIEW`, can verify and
  mark them `COMPLETED` without a signature, or return them to Staff with
  mandatory correction notes.
- Extended the domain/local store with Finance actor IDs, verification/return
  timestamps and return remarks, and enabled Invoice Payment in the expandable
  Finance Payment Requests sidebar.
- Focused Invoice Payment and sidebar TypeScript checks pass, and Finance CSS
  braces are balanced.

# 2026-09-10 — Invoice Payment records and tracking

- Enabled Invoice Payment as the second available type on the shared Payment
  Records landing page while preserving Payment Voucher behavior and counts.
- Added a role-filtered Invoice Payment records screen with search, All,
  Attention, In Progress, Completed and Returned filters plus Grid/List views.
- Added a universal read-only record detail page showing request, invoice,
  payment, supporting documents, return remarks and the five-stage workflow.
  Staff sees owned records, Manager and Director see assigned records, and
  Finance sees records that reached Finance verification.
- Updated returned/completed Invoice Payment notification links to open the
  exact read-only record. Focused TypeScript checking passes and the new records
  stylesheet has balanced braces.

# 2026-09-11 — Records filters and role visibility

- Reworked Invoice Payment records filtering to match Payment Voucher records:
  a separate filter card with Search, Status, Month, Exact Date and Clear
  Filters, followed by a results card with the same segmented Grid/List control.
- Standardized visibility for both record types: Staff sees owned records,
  Manager and Director see assigned records, and Finance sees all records.
- Added a `Back to Payment Records` link above the Payment Voucher records
  header and corresponding styling.
- Focused Invoice Payment and Payment Voucher records TypeScript checks pass;
  Invoice Payment records CSS remains balanced.

# 2026-09-10 — Invoice Payment in-app notifications

- Reused the existing generic notification local store, hook, bell, dropdown,
  styles and Beta header integration; no duplicate notification UI or storage
  was introduced.
- Extended the shared notification domain union with Invoice Payment submission,
  Manager approval, Director approval, return and completion events.
- Added `invoice-payment-notifications.ts` as the Payment Request-specific event
  adapter. Submission notifies the assigned Manager; Manager approval notifies
  the assigned Director; Director approval notifies Finance accounts; returns
  notify Staff; Finance completion notifies Staff. Each notification carries
  `entityType: INVOICE_PAYMENT` and a role-correct internal link.
- Connected the adapter to the Staff form and Manager, Director and Finance
  review components. Notification creation is failure-isolated so a successful
  workflow transition is not undone by a notification storage error.
- Focused Invoice Payment notification TypeScript checking passes.

# 2026-09-14 — Shared payment-record reference numbering

- Added `generated/payment-record-reference.ts` as the shared creation-time
  reference generator for every Payment Records type.
- Standardized prefixes as Payment Voucher `PV`, Invoice Payment `INV`, Expense
  Claim `EC`, Cash Advance `CA`, Travel Allowance `TA`, and Petty Cash `PC`,
  using the format `<PREFIX>-<YEAR>-<at least 4 digits>`.
- Each payment type has an independent annual sequence. The generator finds the
  highest existing sequence instead of counting records, preventing accidental
  number reuse after a local record is removed.
- Wired Invoice Payment into the shared local Payment Request generator.
  Existing stored references remain unchanged; newly created records use the
  standard format.
- Correction: Payment Voucher was not connected to the local helper because its
  production flow is already Prisma-backed. The Prisma repository assigns its
  `submission_number` transactionally through `DocumentSequence`, using month
  `0` as a reserved yearly counter. This already resets PV numbering to `0001`
  for each new calendar year. The temporary generated dummy-store change was
  reverted.
- Focused Invoice Payment TypeScript validation passes.

# 2026-09-14 — Payment Records reference ordering

- Clarified that the requested change concerns list ordering, not identifier
  generation: Payment Records should appear by reference sequence rather than
  by most recently updated timestamp.
- Added a shared natural reference comparator and applied ascending reference
  order to both Invoice Payment and Payment Voucher Grid/List results. Example:
  `INV-2026-0001`, `INV-2026-0002`, `INV-2026-0003`.
- Future Claims, Cash Advance, Travel Allowance, and Petty Cash records pages
  should reuse this comparator.

# 2026-09-14 — Travel Allowance Staff interface

- Added the first Travel Allowance slice at
  `/beta/payment-requests/travel-allowance/new` and enabled its Staff sidebar
  link.
- Replaced the Google Sheet-link workflow with structured travel entries. Each
  row captures travel date, employee, division/project, reason, meal selections,
  optional special allowance and mandatory special-allowance reason.
- Fixed meal rates are Breakfast RM10, Lunch RM20 and Dinner RM20; line and
  request totals are calculated automatically. Up to 12 rows are supported.
- Added Staff review and confirmation states, optional local supporting files,
  local `TA-YYYY-0001` creation, `PENDING_DIRECTOR_APPROVAL`, and payment-target
  calculation for one business day before the earliest travel date.
- Added a browser-downloadable landscape A4 TA PDF matching the supplied form's
  header, requester fields, 12-row allowance table and totals. A representative
  sample PDF was rendered and visually checked after correcting header overlap.
- User already owns the official TA template, so the temporary sample PDF was
  removed from the delivery set. Target template location is
  `public/templates/travel-allowance-template.pdf`; exact PDF positioning must
  be mapped against the real file when it is supplied.
- Focused Travel Allowance TypeScript validation passes.

# 2026-09-14 — Payment Request domain organization

- Reorganized Payment Request domain types by payment type to keep modules
  understandable: Invoice Payment copies to
  `domain/payment-requests/invoice-payment/types.ts` and Travel Allowance to
  `domain/payment-requests/travel-allowance/types.ts`.
- Initially considered a shared uploaded-document type, then simplified it at
  the user's request: Invoice Payment and Travel Allowance now each export their
  own `PaymentRequestDocument` from their payment-type `types.ts` file. There is
  no required `payment-requests/shared/types.ts` file.
- Updated all generated Invoice Payment and Travel Allowance imports, TypeScript
  configurations, and copy maps. Both focused TypeScript checks pass and no old
  `domain/payment-requests/types` imports remain.

# 2026-09-14 — Travel Allowance Staff-only copy set

- Deferred TA PDF generation until the final workflow step because the user
  already owns the official template.
- Removed the PDF import and download action from the current Staff confirmation
  and removed the generated temporary PDF builder, leaving a self-contained
  Staff submission/review/confirmation slice.
- Focused Travel Allowance TypeScript validation passes without any PDF file.

# 2026-09-14 — Self-contained payment-type document types

- Kept the existing Invoice Payment `PaymentRequestDocument` unchanged in
  `domain/payment-requests/invoice-payment/types.ts` so the user's pasted review
  import remains valid.
- Travel Allowance owns the equivalent document shape in its own `types.ts`.
  Removed the generated shared type file and updated all imports and copy maps.

# 2026-09-14 — Travel Allowance requester and fixed meals

- Removed the redundant employee-name field from every Travel Allowance entry.
  The signed-in Staff name is stored once on the request and displayed in the
  requester/review summary.
- Kept meal prices fixed in the domain: Breakfast RM10, Lunch RM20 and Dinner
  RM20. Staff selects meal types but cannot edit the rates.
- Updated validation, form rows, review table and documentation. Focused Travel
  Allowance TypeScript validation passes.

# 2026-09-14 — Travel Allowance Project Name selector

- Replaced each Travel Allowance row's free-text division/project field with a
  Project Name dropdown containing the Finance-provided project-code list.
- Added `Other`; selecting it reveals a required free-text Project Name input.
  The resolved value is stored as `line.projectName` and shown consistently on
  the review page.
- Updated the domain line shape, form, validation, CSS and documentation.
  Focused Travel Allowance TypeScript validation passes.

# 2026-09-14 — Return to Prisma PV manual-signature testing

- User confirmed TCP/database connectivity and passed the complete single-PV
  digital-signature flow through `COMPLETED`.
- Inspected the active project and confirmed that both manual alternatives are
  already present: recipient manual-PDF upload and Staff upload of a signed PDF
  returned outside Estuary. Prisma repository methods, API routes and both UI
  entry points exist.
- The next verification order is single-PV recipient manual upload, single-PV
  Staff manual upload, digital regression, then bulk creation. In bulk, signing
  remains per voucher so manual and digital vouchers can coexist in one batch.
- Focused generated recipient/manual database TypeScript validation passes.

# 2026-09-14 — Bulk and manual-multiple PV Prisma conversion

- User confirmed that the single-PV digital and manual-signature flows both pass.
- Converted the existing Staff bulk workflow from the local Payment Voucher store
  to the Prisma-backed Payment Voucher API. Both manual multiple-entry rows and
  spreadsheet rows share this path.
- Preserved the two-stage workflow: create database drafts first, then select the
  drafts to submit. Added a real draft-submit API route and transactional Prisma
  repository method with ownership, draft-state and Director-membership checks.
- Converted Director bulk approval from the local store to the already-tested
  per-voucher Prisma approval API and remove successfully approved vouchers from
  the visible pending list immediately.
- No Prisma schema change is required. Every row is a normal Payment Voucher and
  receives a unique yearly `PV-YYYY-xxxx` number through `DocumentSequence`.
- Focused TypeScript validation passes. Exact copy map is in
  `generated/BULK_PAYMENT_VOUCHER_PRISMA_FILES.md`.

# 2026-09-14 — Bulk PV review styling correction

- Fixed the bulk preview component importing the general Payment Voucher CSS
  module instead of its own bulk CSS module.
- Replaced mismatched single-PV breakdown class names with bulk preview table
  and card classes. Added compact five-card summary styling and responsive
  three-, two- and one-column layouts.
- The copy set now includes the corrected `bulk-preview-panel.tsx` and full
  `bulk-payment-voucher.module.css`. Focused TypeScript validation passes.
- Added a 12px gap between the Back and Create Drafts actions in the bulk review
  footer; this follow-up requires replacing only the bulk CSS module.

# 2026-09-14 — Prisma TCP transaction timeout

- Bulk draft creation reached the audit insert slightly after Prisma's default
  five-second interactive transaction timeout (`5054 ms`).
- Increased global Prisma interactive transaction `maxWait` to 10 seconds and
  `timeout` to 20 seconds in `src/lib/db/prisma.ts`. This keeps submission,
  numbering and audit creation atomic while accommodating TCP database latency.
- A development-server restart is required because PrismaClient is cached as a
  development singleton.

# 2026-09-14 — Invoice project selector and amended TA workflow

- Invoice Payment Project Name now uses the same Finance project-code dropdown
  and conditional `Other` input as Travel Allowance. The stored field remains
  `projectName`, so downstream Invoice views are unchanged.
- Amended Travel Allowance to support two paths: Staff self-request goes through
  Manager review before Director; Manager on-behalf request bypasses Manager
  review and goes directly to Director. Both then proceed to Finance.
- Manager has a combined request queue/tracker with a right-side New Request for
  Staff action. Manager-created requests remain visible for tracking without a
  self-review action.
- Added employee identity per travel line. Staff lines are populated and hidden
  automatically; Manager entry exposes an Employee selector and can include
  several employees in one request.
- Increased the row limit from 12 to 100 and added Duplicate for faster repeated
  entries. Spreadsheet import is deferred as the best later enhancement for
  very large batches.
- Added local Manager review/return and Director approve/return state changes,
  shared progress tracking, routes and sidebar links. Focused Invoice and Travel
  Allowance TypeScript checks pass.

# 2026-09-14 — Travel Allowance Finance and Payment Records

- Added Finance Travel Allowance queue and detail routes using the shared queue
  and progress interface. Finance must enter payment date and reference before
  verifying the request as `COMPLETED`, or may return it with correction notes.
- Added Finance completion/return metadata and local-store transitions.
- Added Travel Allowance Payment Records list and detail pages with consistent
  search, status/month/date filters and grid/list views.
- Record visibility: Staff sees requests created for them or containing their
  employee ID; Manager sees assigned or self-created requests; Director sees
  assigned requests; Finance sees all Travel Allowances.
- Enabled the Travel Allowance card on the Payment Records landing page and the
  Finance sidebar link. Focused Travel Allowance TypeScript validation passes.

# 2026-09-15 — Travel Allowance confirmation tracker

- Replaced the small inline Travel Allowance success state with a dedicated
  Invoice-style confirmation component and CSS module.
- Confirmation shows reference copy action, current status, total, employees,
  first travel date, payment target, next reviewer, create-another action and a
  direct Travel Allowance Payment Records link.
- Staff self-requests show the five-stage Manager workflow; Manager on-behalf
  requests show the four-stage workflow with Manager self-review omitted.
- Focused Travel Allowance TypeScript validation passes.

# 2026-09-15 — Travel Allowance Staff Prisma slice

- Replaced the generated Staff Travel Allowance form's local-storage create call
  with `POST /api/v1/travel-allowances`.
- Added a Prisma repository, collection route, record route and browser API
  client for Staff request creation/readback.
- Expanded the Travel Allowance domain input with `organizationId` and retained
  `managerApproverId` on both input and `TravelAllowanceRecord`, fixing the
  reported interface mismatch.
- Staff creation now writes Submission, TravelAllowanceDetail, SubmissionLine,
  ApprovalStep, SubmissionTransition, DocumentSequence and AuditEvent records in
  one transaction, beginning in `PENDING_MANAGER_REVIEW`.
- Corrected Prisma approval timestamps to use `ApprovalDecision.created_at`.
- Added `generated/TRAVEL_ALLOWANCE_STAFF_PRISMA_FILES.md` with the exact copy
  map. Manager actions remain intentionally deferred.
- Verified the Staff-only generated slice with TypeScript against the real app
  dependencies and Prisma client; it passes with zero errors.
- Standardized Payment Request organization across domain, data, feature and API
  layers. Type-specific data now uses
  `src/data/payment-requests/<payment-type>/`, and API routes use
  `src/app/api/v1/payment-requests/<payment-type>/`.
- Added an organized, copy-ready Travel Allowance Staff tree under
  `generated/src/` plus `generated/PAYMENT_REQUEST_FOLDER_STRUCTURE.md` for the
  five categories: travel-allowance, invoice-payment, cash-advance, claim and
  petty-cash.
- Copied the complete matched Staff set directly into the real Estuary-main
  checkout after the user reported 84 TypeScript errors. Root causes were an old
  Travel Allowance `types.ts` and a zero-byte `[id]/route.ts`; both were replaced.
- Mechanically updated remaining Invoice imports from the removed shared
  `@/domain/payment-requests/types` path to the separated
  `@/domain/payment-requests/invoice-payment/types` path.
- Full-project TypeScript errors dropped to seven. All seven are intentionally
  isolated to the unfinished Travel Allowance Manager review component importing
  obsolete local-store actions. Staff Travel Allowance has no remaining reported
  TypeScript errors and no local-store import.

# 2026-09-15 — Travel Allowance Manager Prisma slice

- Replaced the Travel Allowance Manager queue and review UI's obsolete local
  storage calls with the type-owned Travel Allowance browser API.
- Added Prisma Manager review and return operations with assignment/state checks,
  approval decisions, step activation, transitions and audit events.
- Extended Travel Allowance creation for Manager-on-behalf requests. Those begin
  at `PENDING_DIRECTOR_APPROVAL`, assign the selected Director and mark the
  Manager step `BYPASSED`.
- Added Manager-scoped database queue loading and dedicated API routes at
  `[id]/manager-review` and `[id]/manager-return`.
- Installed the organized Manager components, API routes, data changes and page
  routes directly into Estuary-main.
- Full Estuary-main TypeScript check now passes with zero errors.
- Updated `src/app/beta/role-sidebar.tsx` so the Manager Payment Requests submenu
  exposes separate `Travel Allowance reviews` and `New Travel Allowance` links.
  The queue points to `/beta/project-manager/payment-requests/travel-allowances`
  and the on-behalf form points to the nested `/new` route. Revalidated the full
  project with zero TypeScript errors.
- Refined the Manager navigation from two flat entries into an expandable
  `Travel Allowance` branch with `Reviews` and `Request for Staff` children.
  Changed active-item selection to the longest matching route, preventing both
  the queue and `/new` child from appearing active simultaneously. Preserved the
  user's removal of Manager `Review history`.
- Removed the duplicate `+ New request for Staff` button from the Manager queue;
  creation is now accessed only from the sidebar submenu. Full TypeScript check
  still passes with zero errors.

# 2026-09-15 — Travel Allowance Director Prisma slice

- Added Director-scoped Travel Allowance database listing, showing requests only
  after Manager review (or immediately for Manager-on-behalf requests).
- Added Prisma Director approval and return operations with state/assignment
  checks, ApprovalDecision updates, transitions, audit events and forwarding to
  `PENDING_FINANCE_VERIFICATION`.
- Added dedicated `director-approve` and `director-return` API routes and browser
  client methods.
- Replaced placeholder Director queue/review outputs with complete database-aware
  components and packaged their two Next.js pages under `generated/src/`.
- Focused Staff + Manager + Director Travel Allowance TypeScript check passes.
- Per user preference after editor save conflicts, Director files were packaged
  for manual copying and were not written into the live Estuary-main checkout.

# 2026-09-15 — Travel Allowance Finance + PDF slice

- Inspected the user's real `public/templates/travel-allowance-template.pdf`: one
  842x595 landscape page, 12 static rows, no AcroForm fields.
- Added Finance-scoped Prisma listing with optional travel-month filtering,
  Finance completion/payment recording and Finance return actions.
- Added `finance-complete`, `finance-return` and private no-store `form` API
  routes plus matching browser-client functions.
- Added Finance queue/review components and pages with month/status/search
  filters, PDF preview/download, payment date/reference capture and return notes.
- Added a server-side `pdf-lib` TA generator using the existing blank template.
  It duplicates the page every 12 entries, uses global row numbering, prints
  `Page X of Y`, shows `Continued` on intermediate pages and the grand total on
  the final page.
- Generated and rendered a 14-entry two-page sample. Visual QA confirmed aligned
  header fields, rows 1-12 then 13-14, blank unused continuation row numbers and
  final-page total. The generated PDF has two pages and zero form widgets.
- Focused Staff + Manager + Director + Finance + PDF TypeScript check passes.
- Finance files are packaged under `generated/src/` for manual copy and were not
  installed into the live checkout.

# 2026-09-15 — Travel Allowance PDF alignment refinement

- Adjusted generated header values so name, position, date and contact begin
  after their printed labels and remain inside their respective boxes.
- Increased populated header text to 8pt and table values to approximately
  6–7pt, with totals and page labels also enlarged for readability.
- Enlarged the white masks over the template's example row numbers so unused
  continuation rows remain clean.
- Regenerated and visually inspected the 14-entry, two-page sample; rows remain
  contained within their cells and pagination still continues from 12 to 13.
- Updated the manual-copy version under `generated/src/`; the live Estuary-main
  checkout was not overwritten.

# 2026-09-15 — Travel Allowance Finance action/PDF numbering refinement

- Removed first-page row-number masking from the TA PDF generator. The first
  page now preserves the template's native 1-12 labels without white overlays.
- Kept masking and global renumbering only for continuation pages, allowing
  rows 13 onward while blank continuation rows remain unnumbered.
- Removed the direct `Download form` action from the Finance queue. Pending
  rows now show only `Verify request`; PDF preview/download remains inside the
  Finance verification screen. Completed rows retain `View record`.
- Focused Travel Allowance TypeScript checks passed and the 14-entry sample was
  regenerated and visually inspected on both pages.
- Changes remain packaged under `generated/src/` for manual copying; the live
  Estuary-main checkout was not overwritten.

# 2026-09-15 — Travel Allowance Prisma payment records

- Replaced the old Travel Allowance payment-record list/detail browser-storage
  reads with the existing Travel Allowance API and PostgreSQL/Prisma repository.
- Extended Travel Allowance list scoping to Staff as well as Manager, Director
  and Finance. Staff sees requests submitted by or made for them; Manager sees
  assigned/on-behalf records; Director sees assigned records. A separate
  `includeAll` records mode lets Finance see every TA record while its work queue
  remains limited to requests that reached Finance.
- Added the Travel Allowance records list and detail pages under the dedicated
  `payment-records/travel-allowances` route and component folder.
- Kept the records design consistent with Invoice Payment: summary cards,
  search/status/month/exact-date filters, grid/list views, ordered TA numbers,
  record detail, progress tracker and generated-form preview/download.
- Updated the Payment Records landing page so Travel Allowance is available and
  its count/attention values come from the database. Invoice remains local until
  its separately planned Prisma migration.
- Verified no Travel Allowance records component imports the local store, and
  both focused Travel Allowance and Invoice/records TypeScript checks pass.
- Confirmed Prisma operations exist for create, Manager approve/return, Director
  approve/return, and Finance complete/return. Correction editing/resubmission
  after a return is not implemented yet and remains the final workflow gap.

# 2026-09-15 — Invoice Payment Prisma migration (backend + Staff submission)

- Confirmed the live Invoice `api.ts` and `prisma-repository.ts` placeholders
  were empty and the Invoice interfaces still used the local browser store.
- Added Prisma-backed Invoice creation/list/get, Manager review/return, Director
  review/return and Finance complete/return operations using Submission,
  InvoicePaymentDetail, lines, approval decisions, transitions and audit events.
- Added yearly `INV-YYYY-0001` document sequencing and 15-second interactive
  transaction timeouts. No Prisma schema migration is required.
- Added the Invoice API client and eight Next.js routes (collection, single
  request, and six workflow actions).
- Added `organizationId` to the Invoice creation input and changed the Staff
  form submission to await the database API.
- Packaged the completed files under their exact `generated/src/...` paths and
  confirmed the focused Invoice TypeScript check passes.
- Manager, Director, Finance, records and landing-page UI components still need
  their local-store calls replaced before the Invoice migration is complete.

# 2026-09-15 — Invoice Payment Prisma migration completed

- Replaced local Invoice reads/actions in Manager, Director and Finance queues
  and detail screens with the Invoice API client.
- Replaced local Invoice payment-record list/detail reads and Payment Records
  dashboard counts with role-scoped PostgreSQL API queries.
- Packaged all role components and record components under dedicated
  `invoice-payment` folders, while keeping shared payment-record card/CSS files
  at the component root per user preference.
- Packaged all role pages and record pages under their exact final `src/app`
  routes. Corrected Project Manager page imports to include its folder.
- Confirmed the complete generated Invoice UI contains no imports or calls to
  `local-payment-request-store`; focused TypeScript validation passes.
- Invoice request/workflow/record data is now Prisma-backed. Existing browser
  notification behavior remains separate, and historical browser-only Invoice
  records are not automatically migrated into PostgreSQL.

# 2026-09-16 — Travel Allowance form card UI

- Restyled the dedicated TA Form section in Finance verification and Travel
  Allowance payment-record details to match the supplied visual reference.
- Added a red document icon, PDF title and generation note, plus separate
  preview and download actions without changing supporting-document styling.
- Added responsive behavior that moves the actions below the form information
  on narrow screens.
- Organized the shared workflow stylesheet at its final imported
  `generated/src/features/payment-request/components/travel-allowance` path.
- Confirmed the focused Travel Allowance TypeScript validation passes.

# 2026-09-16 — Shared pagination for record and workflow lists

- Added a reusable list-pagination component and hook with 10, 25, 50 and 100
  rows per page, first/previous/numbered/next/last controls, and a 1,000-record
  client-side safety boundary.
- Applied pagination to Invoice Payment and Travel Allowance Manager, Director
  and Finance queues, plus both payment-record list screens.
- Pagination resets safely after searches, filters or database results change
  and paginates both card and table views from the same result set.
- Added a drop-in paginated Payment Voucher record-list wrapper for the general
  voucher records and approvals pages.
- Focused Invoice Payment, Travel Allowance and Payment Voucher TypeScript
  validation completed without errors.

# 2026-09-16 — Prisma Studio deletion diagnosis

- Investigated the Prisma Studio failure shown while deleting a Submission.
- The visible popup is a Prisma Studio query-engine/module-resolution stack,
  rather than a normal PostgreSQL foreign-key error.
- Installed Prisma CLI and Client are both 6.19.3; the active runtime is Node
  24.19.0.
- Submission children mostly use cascade deletion, but ApprovalDecision does
  not cascade through ApprovalStep. AuditEvent and SignatureEvent keep plain
  submission IDs, so direct Studio deletion can also leave orphaned history.
- Recommended restarting Studio through the project-local pnpm command after
  regenerating Prisma Client, then using a controlled development cleanup
  transaction rather than deleting workflow submissions directly in Studio.

# 2026-09-16 — Invoice and Travel Allowance correction/resubmission

- Added PATCH-based resubmission for Invoice Payment and Travel Allowance
  requests in `RETURNED_TO_STAFF` state.
- Resubmission updates the existing Prisma Submission and preserves its
  document number rather than creating a duplicate request.
- The transaction replaces editable detail/line data, clears prior approval
  decisions, resets Manager and Director approval steps, records a RESUBMIT
  transition and audit event, and routes the request back into approval.
- Existing forms now accept returned records as prefilled initial data and show
  the latest Manager, Director or Finance correction reason.
- Added Staff correction pages and an `Edit and resubmit` action to Invoice and
  Travel Allowance payment-record details. Access is limited to the original
  requester; employees included in a Manager-created TA remain read-only.
- Updated snapshot mapping to use the latest CREATE/RESUBMIT snapshot while
  preserving the original request number and transition history.
- Focused Invoice Payment and Travel Allowance TypeScript checks pass.

# 2026-09-16 — Returned-record wireframe redesign

- Redesigned Invoice Payment and Travel Allowance returned-record details from
  the supplied prototypes while treating their HTML as visual reference only.
- Added a structured correction notice identifying the returning role, actor,
  date, remarks and correction guidance.
- Added a sticky right rail with the existing progress tracker and a separate
  amber Action Required card containing the Start Corrections entry point.
- Added a Returned tag to the exact halted workflow step and retained the
  existing Staff/requester authorization checks for correction access.
- Preserved the TA PDF card, record data, Prisma behavior and resubmission
  routes; this change is interface-only.
- Added responsive behavior for tablet/mobile layouts and confirmed both
  focused TypeScript checks pass.

# 2026-09-16 — Payment Voucher rejected-amendment Prisma repair

- Diagnosed the Staff amendment failure: the amendment workspace still read from the legacy local-storage store, while the new Prisma-backed voucher existed only through the API.
- Added a Prisma-backed resubmission path that updates the rejected voucher in place, preserves its PV number and audit history, creates a new Director approval step, and returns it to `PENDING_DIRECTOR_APPROVAL`.
- Limited the **Amend Payment Voucher** action to the original Staff submitter. Director/Finance may retain the rejected record for history but cannot invoke the Staff action.
- Generated copy-ready files and a destination map in `generated/PAYMENT_VOUCHER_AMENDMENT_FILES.md`.

# 2026-09-16 — Travel Allowance record sidebar scrolling

- Removed sticky positioning from the returned Travel Allowance record's right-side progress/action rail.
- The Payment Progress and Action Required cards now remain in their normal document position while the page scrolls.
- Updated copy-ready CSS: `generated/src/features/payment-records/components/travel-allowance/travel-allowance-records.module.css`.

# 2026-09-16 — Cash Advance implementation planning

- Defined Cash Advance as two connected lifecycles: initial request/approval/payment and post-payment reconciliation.
- Kept Participant Allowance conditional and balance-return proof conditional on an underspend.
- Deferred PDF generation.
- Added a complete path-by-path implementation checklist at `generated/CASH_ADVANCE_IMPLEMENTATION_FILES.md` for the next work session.

# 2026-09-17 — Cash Advance Prisma workflow generated

- Implemented a no-schema-change Cash Advance workflow using the existing `Submission`, `CashAdvanceDetail` (`ca_detail` relation), lines, transitions, approvals and audit structures.
- Generated domain/policy, Prisma repository, API client/validation, twelve API route files, shared UI, Staff request/correction/reconciliation, Manager approval, Director approval, Finance payment/reconciliation and role pages.
- Staff signs during final review before the record is submitted to Manager.
- Reconciliation details are stored as transition snapshots; initial request rows remain in `SubmissionLine`.
- PDF, sidebar wiring and Payment Records are deferred until core workflow testing.
- Full generated set passes TypeScript with `generated/tsconfig.cash-advance.json`.
- Copy map: `generated/CASH_ADVANCE_COPY_FILES.md`.

# 2026-09-17 — Shared signatures for every beta role

- Generalized the existing Director-only browser signature store so Staff, Manager, Director and Finance can each save an active signature from `/beta/settings/signature`.
- Preserved legacy Director signature function names and migrated legacy records while reading, maintaining compatibility with Payment Voucher code.
- Cash Advance Staff, Manager and Director actions now require and use the active saved signature ID instead of a typed-name signature.
- Finance can manage a signature in Settings, although the current Cash Advance workflow records Finance payment/verification without requiring a Finance signature.
- Updated generated signature files and Cash Advance components pass the combined TypeScript check.

# 2026-09-17 — Cash Advance role page hierarchy correction

- Moved Manager, Director and Finance Cash Advance pages beneath each role's `payment-requests/cash-advance` segment.
- Standardized role detail route parameters as `[requestId]`.
- Updated role queue links to target the corrected paths and removed the obsolete generated role page paths.

# 2026-09-17 — Cash Advance role sidebar

- Enabled Cash Advance inside the Payment Requests submenu for Staff, Manager, Director and Finance.
- Staff receives nested `My requests` and `New Cash Advance` links; approval roles receive their role queue link.
- Added `My signature` under Settings for every role.
- Cash Advance submenus automatically expand on Cash Advance routes.

# 2026-09-17 — Database signatures and Cash Advance UI redesign

- Replaced Cash Advance/Settings local signature usage with PostgreSQL-backed active signature references using the existing `UserOrgMembership.signature_url` and `Document` models; no migration required.
- Signature image binaries are written to `runtime/private/signatures`, never `public`; metadata and active storage key are persisted in PostgreSQL.
- Added signature GET/POST/DELETE API, private image route, API client and Prisma repository.
- Cash Advance submission and Manager/Director approvals verify that the supplied signature Document is owned by the actor and is still their active database signature.
- Refactored Staff Cash Advance into Request Details → Review & Sign → Confirmation with a dedicated expense-entry component, consistent section cards, totals and responsive layout.
- Refined the progress tracker and confirmation layout to match Invoice Payment and Travel Allowance patterns.
- Full generated Cash Advance and signature set passes TypeScript.

# 2026-09-17 — Payment Voucher database signature migration

- Migrated single and bulk Payment Voucher Director approval from the browser-local signature store to the shared PostgreSQL signature API.
- Added server-side approval validation tying the supplied signature Document to the assigned Director, voucher organization and active `UserOrgMembership.signature_url` value.
- Migrated Payment Voucher PDF signature loading to the private signature Document endpoint while preserving the approved historical Document ID.
- Corrected Payment Voucher draft submission in the detail interface to use the PostgreSQL API rather than the local voucher store.
- The combined Payment Voucher/database-signature TypeScript project passes with zero errors.
- Copy map: `generated/PAYMENT_VOUCHER_SIGNATURE_DATABASE_FILES.md`.

# 2026-09-17 — Cash Advance interface consistency redesign

- Rebuilt the Cash Advance request and review forms as single receipt-style surfaces with divided sections, matching the supplied wireframe and the Invoice/Travel interface language.
- Rebuilt Manager, Director and Finance Cash Advance queues with role workspace headers, signed-in identity cards, action statistics, search, action/history filters, Grid/List views and pagination.
- Rebuilt Cash Advance detail presentation as one continuous receipt for overview, request entries, supporting documents and reconciliation information.
- Moved the role action/return panel above the payment tracker in the right rail for Manager, Director and Finance.
- Removed Staff `My requests` from the Cash Advance sidebar submenu; submitted requests direct Staff to Payment Records.
- Cash Advance TypeScript and CSS-module class coverage checks pass.

# 2026-09-17 — Cash Advance compact form refinement

- Removed the Cash Advance submenu entirely; Staff Cash Advance links directly to the new request form and approval roles link directly to their queues.
- Reduced Cash Advance form-only typography to align with Invoice Payment and Travel Allowance without shrinking the role workspace pages.
- Refined the request breakdown to match the supplied compact reference: blue Add expense button, smaller headers and inputs, subtle delete control, grey minimum strip and neutral total panel.
- Cash Advance TypeScript passes after the refinement.

# 2026-09-17 — Cash Advance role queue sizing and detail-route fix

- Reduced the shared Manager/Director/Finance Cash Advance workspace and list typography to Travel Allowance proportions.
- Changed role queue detail links from the internal Prisma submission ID to the stable encoded Cash Advance request number, which the repository already resolves.
- Confirmed all three role detail pages exist under `[requestId]` and accept the request number.
- Found the live `.estuary-next/dev/types/routes.d.ts` cache malformed while the dev server was unresponsive; the user should stop the server, remove `.estuary-next`, and restart so Next regenerates route metadata.
- Source-only Cash Advance TypeScript check passes after excluding the malformed generated Next cache from the verification project.

# 2026-09-17 — Cash Advance confirmation and tracker correction

- Corrected the Cash Advance tracker so submission completes `Request Submitted` in green and makes `Manager Review` the active blue-outlined step.
- Matched the Invoice tracker visual language with green checks, outlined current/returned markers, connecting lines, actor names and dates.
- Reduced confirmation typography and controls, resolved Manager IDs to display names, and changed the confirmation detail link to use the stable request number.
- Source-only Cash Advance TypeScript and CSS class coverage checks pass.

# 2026-09-17 — Cash Advance blank tracker markers and role-safe back links

- Removed numbering from all active and pending Cash Advance tracker circles; only completed checks and returned crosses retain symbols.
- Replaced the broken relative `../` Cash Advance back link with explicit role-specific queue destinations for Manager, Director and Finance; Staff defaults to Payment Records.
- Source-only Cash Advance TypeScript passes.

# 2026-09-17 — Cash Advance simplified stages and unified confirmation

- Removed the segmented Request details / Review & sign / Confirmation strip from the Cash Advance form, review and confirmation screens while retaining the internal three-stage workflow.
- Rebuilt Cash Advance confirmation as one Invoice/Travel-style receipt with breadcrumb, success header, copyable reference, status, compact request summary, horizontal six-stage workflow and footer actions.
- Kept workflow circles unnumbered in accordance with the latest tracker design.
- Source-only Cash Advance TypeScript, segmented-stepper absence and CSS-module class coverage checks pass.
- Replaced empty Cash Advance confirmation `.complete` / `.pending` placeholder rules with explicit `data-state` selectors for complete, active and pending workflow states; TypeScript passes and no empty state rules remain.
- Normalized Cash Advance Manager/Director/Finance right-rail action panels with standard 9–14px typography, compact signature previews, full-width 11px action buttons, shorter remarks fields and consistent spacing; styles remain scoped to `.rail .sideCard` and verification passes.
- Added a scoped 10px gap between Finance input fields and their following primary action button so Confirm payment no longer touches the Bank reference field.

# 2026-09-18 — Payment Voucher local-store build and PDF download fix

- Diagnosed the PV download failure as a compile-time dependency problem, not a limitation of database-backed signatures: the Finance panel still imported the legacy local Payment Voucher store, which imported the deleted local signature store.
- Migrated Finance `Mark inactive` to the Prisma repository/API using the existing `FINANCE_PROCESSING → INACTIVE` workflow rule and `StateGroup.VOIDED`; no schema change is required.
- Added inactive transition metadata mapping so Finance actor, timestamp and remarks remain visible after reload.
- Migrated the remaining legacy Staff signed-PV upload panel from the local store to the existing Prisma/API upload path.
- After both component replacements are copied, the obsolete `src/data/payment-vouchers/local-payment-voucher-store.ts` has no callers and should be removed rather than restoring `local-signature-store.ts`.
- Verified the Finance/database set and the PV PDF/database-signature set with focused TypeScript checks; both pass with zero errors.
- Copy map: `generated/PAYMENT_VOUCHER_DOWNLOAD_FIX_FILES.md`.
- Live API diagnosis found historical vouchers referencing the pre-migration local signature ID while Amir's active Prisma signature Document and private image file were both healthy. Added a PDF compatibility fallback: try the approved Document ID first, then resolve the Director's active database signature only when the historical ID cannot be loaded. New approvals remain document-specific.

# 2026-09-18 — Cash Advance role and reconciliation file separation

- Removed the shared `cash-advance-role-queue.tsx`; Manager, Director and Finance now have independent queue implementations with role-specific counters, filters, action labels and routes while retaining shared status/CSS primitives.
- Split Staff reconciliation into the requested `cash-spent-summary.tsx`, `participant-allowance.tsx`, `balance-return-proof.tsx`, `reconciliation-review.tsx` and orchestrating `cash-advance-reconciliation.tsx` files.
- Added complete client-side reconciliation validation and a review-before-submit stage.
- Split Finance reconciliation verification into `finance/cash-advance-reconciliation-review.tsx` and wired it into the Finance detail workflow.
- Updated `generated/CASH_ADVANCE_COPY_FILES.md`; the complete generated Cash Advance TypeScript project passes with zero errors.
- Added Travel Allowance-style supporting-document controls to the shared Cash Advance detail: icon/file metadata on the left and compact Preview document/Download buttons on the right. Preview uses a temporary browser blob URL; download preserves the original filename. Manager, Director and Finance receive the behavior through the shared detail component. TypeScript and CSS-module coverage checks pass.

# 2026-09-18 — Cash Advance Payment Records

- Activated Cash Advance on the Payment Records landing page with role-visible totals and attention counts; available beta types increased from three to four.
- Added `/beta/payment-records/cash-advances` with role-aware visibility, four summary counters, search, status/month/exact-date filters, Grid/List views and shared pagination supporting up to 1,000 records.
- Added the Cash Advance record detail route using the existing receipt, progress tracker and supporting-document preview/download UI.
- Added Staff-only action cards for returned requests and pending reconciliation; approval roles use their dedicated queues for mutations.
- Cash Advance TypeScript and Payment Records CSS-module coverage checks pass. Copy map: `generated/CASH_ADVANCE_PAYMENT_RECORDS_FILES.md`.

# 2026-09-18 — Empty Cash Advance route diagnosis

- Diagnosed the generated Next route-type error at `staff-sign/route.js`: the project contained a zero-byte `src/app/api/v1/payment-requests/cash-advance/[id]/staff-sign/route.ts`, so Next treated it as a route but TypeScript could not import it as a module.
- The current Cash Advance create/resubmit flow already submits and validates the Staff database signature; the separate `staff-sign` route is obsolete and should be deleted.
- Also found an unused zero-byte `cash-advance-signature-panel.tsx`; it should be removed because signature selection lives in `staff/cash-advance-review.tsx`.
- After deletion, stop the dev server, remove `.estuary-next`, and restart so Next regenerates route types.
- Added a scoped 14px gap and link-button alignment for the Payment Records Staff `Start reconciliation` / `Start corrections` action beneath its explanatory paragraph. The rule lives in the shared Cash Advance CSS and does not alter approval or Finance form buttons.

# 2026-09-18 — Unified Cash Advance Staff record and reconciliation

- Replaced the Staff detail page's stacked request receipt plus reconciliation form with one workspace that switches between `View request` and `Reconciliation`.
- Added `?view=reconciliation` handling to the existing Staff Cash Advance detail route, so Payment Records opens the same record directly in reconciliation mode rather than presenting a redundant second page.
- Refined returned-request behavior: request-stage returns still open the correction form, while reconciliation-stage returns open the saved reconciliation workspace and use the `Continue reconciliation` label.
- Added compact responsive workspace controls to the shared Cash Advance CSS.
- Cash Advance TypeScript passes with zero errors. The affected copy map is `generated/CASH_ADVANCE_PAYMENT_RECORDS_FILES.md`.
- Added a scoped 14px vertical gap between the Participant Allowance `Add participant` action row and its signed-proof upload area in the shared Cash Advance CSS.
- Made Payment Proof of Balance progressive: its return-date, bank-reference and upload controls stay hidden until Staff records spending and the calculated result has a positive balance. Exact-spend and overspend outcomes display a compact not-required notice instead.

# 2026-09-18 — Cash Advance PDF forms and Finance form pack

- Added server-side `pdf-lib` generation using the three templates already stored under `public/templates`.
- Added the signed Cash Advance Request Form after Director approval, the Cash Spent Summary after reconciliation, and Participant Allowance only when participants were recorded.
- Added individual Preview/Download controls plus one combined form pack that automatically contains one, two or three applicable forms.
- Request-line Purpose text wraps to two lines, reduces its font within a safe minimum and ellipsizes only when it still cannot fit the fixed template row.
- Embedded Staff, Manager and Director database signature images in the Request Form. PNG/JPG are supported; a saved WebP signature produces a clear re-upload-as-PNG/JPG error because `pdf-lib` does not embed WebP.
- Current structured reconciliation data fills the Summary and Participant templates. Template-only fields not collected by the current UI (Supplier, Type of Account, participant IC and handwritten recipient signature) remain blank; uploaded signed participant proof remains the signed evidence.
- Verified all three filled templates visually and confirmed the combined sample pack contains three A4 landscape pages. Cash Advance TypeScript passes.
- Replaced generic Cash Advance tracker actor/date labels with outcome and next-action sentences for every stage. Completed steps explain who acted and where the request went next; active steps identify the responsible role and action; pending, returned and final states now explain what must happen before progress continues.

# 2026-09-18 — Cash Advance account coding, bank details and upload-only Participant Allowance

- Added the complete approved Type of Account list and made Supplier plus Account Type required for every Cash Spent Summary row.
- Added Staff payment account fields (account holder name, bank name and account number) to the initial request, review, role detail and Cash Advance Request Form PDF. They remain in the existing submission snapshot metadata, so no Prisma schema change is required.
- Replaced structured Participant Allowance rows with a checkbox-driven workflow: download the blank template, obtain participant signatures, then upload the completed PDF/PNG/JPG.
- Finance can preview/download the uploaded participant-signed form from the reconciliation record and PDF forms section. The PDF route copies an uploaded PDF directly, or wraps an uploaded PNG/JPG as a PDF page for the combined pack.
- The Summary PDF now fills Supplier and the account code; the full account code plus description remains visible in the web review. Division continues to use the selected Project.
- Visually verified the amended Request Form, Summary, uploaded Participant form and three-page combined pack. Cash Advance TypeScript passes.

# 2026-09-18 — Cash Spent Summary responsive columns

- Removed the Cash Spent Summary table's forced `1120px` minimum width and replaced the fixed pixel columns with proportional widths, so the desktop form fits its card without a horizontal scrollbar.
- Expanded the Receipt Link column to 20% and added a reconciliation-specific override after the generic second-last-column rule, preventing the Google Drive input from being reduced to `100px`.
- Kept the existing small-screen horizontal overflow behavior because a seven-column editable table would otherwise become unusably narrow on phones.

# 2026-09-18 — Participant Allowance Excel template

- Replaced the blank Participant Allowance PDF download with an editable `.xlsx` template containing Project, Purpose, Currency, Payment Method and 25 participant rows for date, name, IC number, amount and handwritten signature.
- Updated the Staff reconciliation copy and link to download `/templates/Participant%20Allowance%20Template.xlsx`; the signed return upload remains PDF/PNG/JPG so Finance continues reviewing immutable signed evidence.
- Added the integration-ready workbook at `generated/public/templates/Participant Allowance Template.xlsx` and documented its project destination in the Cash Advance copy guides.
- Verified the workbook data, scanned for formula errors and rendered the full sheet to confirm that labels and columns are visible without clipping.

# 2026-09-18 — Participant Allowance kept as official PDF

- Restored the Staff reconciliation download to `Participant Allowance Template.pdf` so the approved logo and layout remain intact.
- The generated Excel workbook remains only as an unused draft and is not referenced by the Cash Advance interface or copy guides.
- Recommended future workflow: retain the official PDF download and optionally add a separate Google Sheet template link for data entry, printing and signature collection.

# 2026-09-19 — Payment Voucher amendment UI

- Confirmed that the copy-ready Payment Voucher detail already uses the consolidated Action Required amendment card: warning badge, rejecting Director, explanatory text, dated remarks panel and responsive action placement.
- Changed the `Amend Payment Voucher` action from bright blue to the shared dark navy (`#143b68`) with a darker navy hover state (`#0f3158`) and matching shadow.
- The affected copy-ready files remain `generated/payment-voucher-detail.tsx` and `generated/payment-voucher.module.css`; this workspace is not independently runnable.
- Aligned the amendment page's `Current action` toolbar with the `1240px` single-voucher form card by adding a scoped `amendmentWorkspace` class. Regular single/bulk creation widths are unchanged.

# 2026-09-19 — Cash Advance Request Form payment-account fields

- Diagnosed blank Account Holder Name, Bank Name and Account Number rows in the live PDF: the live `build-cash-advance-pdf.ts` does not contain any draw calls for those fields.
- Confirmed the Staff form, validation and Prisma transition snapshot already carry all three values.
- Confirmed the copy-ready PDF builder writes the fields into the correct template cells at `x=230` and center Y coordinates `190`, `177` and `164` on the final request-form page.
- Updated the Cash Advance copy guide to warn that older PDF builder copies show the template labels but leave their values blank.
- Added the Finance Use Only values to the Request Form: the forms route resolves `financePaidById` to the Prisma `User.name`, and the PDF writes the display name plus `financePaidAt` beside `Verified by:` and `Date:`. These remain intentionally blank before payment.
- Prevented reconciliation outcomes such as `UNDERSPEND` from breaking across lines in the Finance side card by overriding the shared `overflow-wrap: anywhere` rule and tightening the scoped three-column detail gap.
- Added a dedicated `reconciliationSection` scope to the Cash Advance detail. It provides medium typography and a 20px separation between the Total Spent/Balance/Outcome summary and the expense table.
- Increased the PDF form-row title, note and action text to balanced 14px/12px/12px sizing without altering other document rows.

# 2026-09-21 — Petty Cash compact page sizing

- Initially tested a centered `1180px` maximum width, then corrected it to match Cash Advance exactly: Petty Cash now fills the available Beta main column with `width: 100%`, `max-width: 100%` and `min-width: 0`.
- Adjusted the Petty Cash hero, card, field, table, button and total typography to the medium sizing used by the Invoice, Travel Allowance and Cash Advance interfaces.
- Added `min-width: 0` to the grid, cards and fields and scoped horizontal overflow to `.tableWrap`, preventing the expense table's minimum-content width from widening the full app and clipping the sidebar.

# 2026-09-22 — Petty Cash Staff UI refinement and tested-route diagnosis

- Diagnosed the live detail-page `405`: `src/app/api/v1/payment-requests/petty-cash/[id]/route.ts` exists but is empty, so the route has no `GET` export. The live ledger route was also copied under `[id]/ledger`; its correct destination is the top-level `petty-cash/ledger/route.ts`.
- Replaced the basic post-submit card with an Invoice/Travel-style Petty Cash confirmation containing reference copy, request summary, four-stage workflow tracker and Payment Records action.
- Reworked the Staff/Manager-readable Petty Cash detail into a receipt-style record with access checks, overview, expense evidence, totals, Finance payment details, correction action and four-stage progress rail.
- Rebuilt Petty Cash Payment Records to match Travel Allowance: back navigation, role summary, attention/completed metrics, clearable search/status/location/month/date filters, Grid/List views and shared pagination.
- Restyled the Staff form as one official voucher document based on the supplied wireframe while preserving the existing API contract, RM300-exclusive rule and receipt-link workflow.
- Focused Petty Cash TypeScript validation passes after the refinement.

# 2026-09-22 — Petty Cash returned-request UI consistency

- Removed the Manager review page's duplicate returned-request banner; the result and correction reason remain in the Manager Action card.
- Simplified the Staff amendment form by removing its large correction notice, adding a back link to the Petty Cash request and changing the compact correction badge to amber.
- Moved the Staff `Start corrections` action above the payment tracker and added deliberate spacing between the explanatory copy and action button.
- Added explicit shared Petty Cash badge colors: Manager pending is amber, Finance stages are blue, returned is red and paid is green, matching the Invoice, Travel Allowance and Payment Voucher status language.
- Focused Petty Cash TypeScript validation passes.
- Follow-up: hardened the shared status badge colors with semantic CSS variables and protected foreground/background colors from broad parent `span` rules used by detail views. Returned badges now retain dark red text on the pale-red background in every view.
- Replaced the amendment form's reused Manager back-row class with a dedicated padded `formBackRow`, preventing the link from overlapping the form border and header.
- Follow-up: moved `formBackRow` completely outside the amendment `<form>` and changed its styling to a separate 18px-spaced navigation row above the bordered form card.

# 2026-09-22 — Petty Cash PDF form

- Added `build-petty-cash-pdf.ts`, which overlays claimant details, request number, up to 12 expense rows per page, account/division values and totals onto the existing `public/templates/Petty Cash Template.pdf` asset.
- Kept the template's printed Penang office address unchanged, including for requests charged to the Kuala Lumpur Petty Cash float.
- Added the `[id]/form` PDF route with inline preview and attachment download behavior. The route becomes available only after Manager approval (`PENDING_FINANCE_PAYMENT`, `FINANCE_VERIFIED` or `PAID`).
- Added one Travel-style Petty Cash Form card to Staff record details, Manager review and Finance processing. It explains availability before approval and exposes Preview/Download afterward; Director access is through the shared Payment Records detail.
- Rendered a populated sample against the live template and visually verified the header fields, two expense rows and total alignment. Focused Petty Cash TypeScript validation passes.
- Follow-up clarification removed the Manager-approval gate: the latest PDF is now viewable at every status. Manager and Finance workflow pages show Preview only, Payment Record details show Preview and Download, and each paid request row in the Finance/Director ledger now shows `Preview form` beneath its payment-proof link.
- Final PDF/view refinement: moved the requester name, position, date and contact baselines from `417` to `408.5` and reduced them to 7pt so they sit cleanly inside the template row. Re-rendered against the live template and verified alignment.
- Staff and Manager detail pages now show historical correction remarks only while the current status is `RETURNED_TO_STAFF`; old remarks disappear after resubmission, re-approval and Finance processing while remaining preserved in transition history.
- Manager and Finance detail pages now expose both Preview and Download in the same Travel-style Petty Cash Form card as Staff Payment Records. The Finance/Director ledger remains preview-only for compactness.

# 2026-09-22 — Dynamic role-aware dashboard

- Replaced the Payment Voucher-only Beta dashboard with a normalized view of
  Payment Vouchers, Invoice Payments, Travel Allowances, Cash Advances, Petty
  Cash and Claims.
- Added role-aware visibility and action calculations for Staff, Manager,
  Director and Finance, including role-specific hero copy and primary action.
- Added cross-module totals, per-type record/amount/action cards and a merged
  recent-activity table with role-correct detail destinations.
- Loaded the six sources independently so one failed module produces a warning
  without hiding successful results from the other payment modules.
- Claims currently use the existing prototype payment-request endpoint and
  should move to a dedicated Claims API when that module is implemented.
- Focused dashboard TypeScript validation passes against the live project's
  installed Next.js/React dependencies.

# 2026-09-23 — Dashboard and sidebar action refinements

- Restyled `Records by payment type` to match the supplied compact wireframe:
  action badge at the top, tracked count, committed volume, category note and
  explicit category link.
- Corrected Staff category links so Invoice, Travel Allowance, Cash Advance and
  Petty Cash open their own record tables rather than the general landing page.
- Restyled the combined recent-activity table with the bordered, rounded and
  compact Payment Voucher table language.
- Added role-aware action-count bubbles to the sidebar for all six payment
  types. Staff sees only corrections and Staff-owned follow-up work; Manager,
  Director and Finance see only their own review or processing stages.
- Added a Staff `Action required` sidebar branch and Claims entries to the
  approval/processing branches so the navigation can expose all payment types.
- Added a dedicated role-filtered Claims records table, allowing the Claims
  dashboard card and sidebar item to open their own category like every other
  payment type. It remains backed by the prototype Claims endpoint.
- Updated the Petty Cash ledger so money-out values are red, proof links remain
  neutral and Petty Cash form preview links are blue.
- Focused dashboard and Petty Cash TypeScript checks pass. The validation uses
  `generated/next-env.generated.d.ts` because the live `.estuary-next` route
  cache was malformed and unrelated to these source changes.

# 2026-09-23 — Dashboard action UI simplification

- Removed the Staff `Action required` sidebar branch and stopped loading sidebar
  counts for Staff. Manager, Director and Finance retain their role-owned count
  bubbles.
- Changed sidebar action counts and dashboard `needs your action` badges from
  blue to red for stronger attention contrast.
- Removed the dashboard hero action buttons for every role.
- Removed the category phrases such as `Vendor settlements`, `Third-party
obligations` and `Field disbursement`; each card now ends only with its
  `View category` link.

# 2026-09-23 — Finance Petty Cash creation access

- Added Petty Cash to Finance's `Create payments` → `Payment Request` sidebar
  menu.
- Expanded the Petty Cash request form guard so Finance can create and resubmit
  a Petty Cash request using the same Manager-approval workflow as Staff.
- Existing Manager-approved Petty Cash requests continue to enter Finance's
  dedicated processing queue for payment verification and completion.

# 2026-09-23 — Right-column correction and remarks cards

- Removed the large returned-request banners from Invoice Payment, Travel
  Allowance, Cash Advance and Petty Cash Staff record details.
- Consolidated rejection state, reviewer identity/date, reviewer remarks,
  correction guidance and the Amend/Start corrections action into a compact
  right-column card above each workflow tracker.
- Added a reusable Payment Voucher correction card plus a validated patch that
  hides its old full-width rejection banner and inserts the new card above the
  Payment Voucher tracker.
- Follow-up: updated the complete `generated/payment-voucher-detail.tsx`
  replacement file itself. It now imports `PaymentVoucherCorrectionCard`,
  removes rejected-state branches from the old full-width action section and
  renders the correction card at the top of `pvTrackerColumn`.
- Visual follow-up: changed the Payment Voucher rejection card to a white card,
  added 16px spacing before Payment Progress and reduced the highlighted remarks
  area to one plain line: `Director's remark: …`.
- Final color adjustment: changed the Payment Voucher rejection card from white
  to a pale-red background with a soft red border so the required action remains
  visually distinct without reducing readability.
- Kept correction remarks on the editing forms where they provide necessary
  context while the Staff member is actively amending or reconciling a request.
- Invoice, Travel Allowance, Cash Advance, Petty Cash and the standalone Payment
  Voucher correction card pass focused TypeScript validation. The Payment
  Voucher integration patch also passes `git apply --check` against the current
  live detail component.

# 2026-09-23 — Payment Request correction-card rollback

- User decided to retain the existing returned-request layouts for Invoice
  Payment, Travel Allowance, Cash Advance and Petty Cash.
- Reverted only the newly introduced right-column correction-card changes for
  those Payment Request modules, including their related CSS.
- Kept the separate Payment Voucher rejection card, including its pale-red
  action treatment, one-line Director's remark and spacing above the tracker.
- Claims is the next feature area; requirements have not yet been provided.

# 2026-09-23 — Dynamic Claims request form, phase 1

- Added one shared Claims request form for Staff, Manager, Director and Finance.
- The form switches between Expense, Internet/Commute, Medical, Mileage, PD and
  Tech layouts while preserving the visual language used by the other Payment
  Request forms.
- Encoded the current policy assumptions: no Expense cap; RM70 Internet/Commute;
  RM500 annual Medical balance; per-trip Mileage rates of RM0.50/km through
  500km and RM0.30/km over 500km; RM500 PD; and RM500 standard or RM1,000
  extended Tech with a three-year Tech-claim lock.
- Added dynamic official-template preview links, automatic Mileage calculation,
  itemized rows, live policy feedback, role-neutral claimant information and a
  submission confirmation.
- Replaced the initial browser-local prototype immediately after user feedback.
  Claim submission now uses a dedicated API and Prisma repository backed by the
  existing `Submission`, `SubmissionLine` and `ExpenseClaimDetail` models.
- The repository stores the complete six-type request in the immutable CREATE
  transition snapshot and validates annual Medical usage and the Tech lock
  again inside the database transaction. No Claims data is stored in the
  browser and no Prisma schema migration is required for this form phase.
- New records use `CLAIM_SUBMITTED` / `IN_REVIEW` with no current assignee until
  the role-routing workflow is finalized.
- Claims dropdown follow-up: Expense Claim now uses the complete supplied Type
  of Account and Division option lists; Mileage uses the same complete Division
  dropdown. Claim types whose official forms do not contain these fields remain
  unchanged.
- Simplified Claims creation to one shared `/beta/payment-requests/claims/new`
  page for every role and removed redundant role-prefixed page wrappers. The
  Claims copy map now identifies exactly eight required files plus one sidebar
  link change.
- Corrected the full role sidebar after reviewing the user's pasted file:
  Claims now appears once in the Create Payment Request branch, while the
  Manager/Director approval and Finance processing Claims items continue to
  open `/beta/payment-records/claims`. Added a complete copy-ready
  `generated/src/app/beta/role-sidebar.tsx` replacement that preserves
  action-count bubbles.
- Redesigned the Claims creation UI to follow the supplied compact official
  expense-sheet prototype. Replaced external receipt URLs with required per-row
  PDF/JPG/PNG uploads (10 MB each). The multipart Claims API writes private file
  bytes to the same beta private-runtime pattern used by signatures, writes
  metadata to Prisma `Document`, links each receipt through
  `SubmissionEvidence`, and stores the resulting document IDs in the immutable
  claim snapshot. Added an active-membership-protected inline document endpoint
  for later Manager/Director/Finance preview screens.
- Aligned the Claims creation page width with the Invoice Payment and Travel
  Allowance form standard by changing its centered maximum width from 1120px to
  1240px.
- Increased Claims typography and control sizing toward the Travel Allowance
  form scale, changed Add expense/trip to the blue secondary action treatment,
  removed the official-form preview button and removed the green policy-check
  icon while retaining policy text and limit-error styling.

# 2026-09-23 — Claims confirmation and Staff-to-Manager review

- Replaced the basic Claims saved card with the same two-column confirmation
  pattern used by the other Payment Request features: success summary, four
  request facts, clear next-step guidance, My Claims/Create Another actions and
  a five-stage Claim progress tracker.
- Added a required Manager reviewer dropdown for Staff claimants. Staff
  submissions now persist as `PENDING_MANAGER_APPROVAL`, set the selected
  Manager as `current_assignee_id` and create an active Prisma `ApprovalStep`.
- Added a Manager Claims queue and Claim review page. Managers can inspect the
  claimant, type, itemized lines, account/division data, uploaded receipts and
  workflow progress.
- Added Prisma-backed Manager approve and return actions. Approval records an
  immutable `ApprovalDecision` and advances the Claim to
  `PENDING_DIRECTOR_APPROVAL`; return records the correction remarks and routes
  the request back to its claimant as `RETURNED_TO_CLAIMANT`.
- Updated the Manager sidebar Claims link to the new assigned-review queue and
  moved its action-count source from the old prototype endpoint to the dedicated
  Claims API. Expanded the Claims copy map with all confirmation, queue, detail
  and API files.
- Focused Claims TypeScript validation passes with the live project's compiler
  and generated Prisma client. Runtime/database testing still belongs in the
  live Next.js project after copying these files.

# 2026-09-23 — Complete role-based Claims routing (PDF deferred)

- Completed the remaining agreed Claims paths without implementing the PDF
  templates: Staff → Manager → Director → Finance; Manager → Director →
  Finance; Director → Finance; and Finance → Director → the submitting Finance
  user.
- The shared creation form now requires a Director selection for Staff,
  Manager and Finance claimants. Director claimants route directly to the
  active Finance user.
- Added Director and Finance Claims queues, detail screens, receipt preview and
  role-aware workflow trackers. Director records a required preview/forward
  decision; Finance records payment date/reference/notes and closes the Claim
  as `PAID`.
- Added Director and Finance return actions with correction remarks. Returned
  stage metadata keeps the tracker aligned with the stage that returned the
  Claim.
- Updated Prisma assignment/approval-step creation, role-specific list scopes,
  client APIs, route handlers, sidebar destinations and the complete Claims
  copy map.
- Migrated the dashboard Claims adapter and Claims Payment Records page from
  the prototype endpoint to the dedicated Prisma-backed Claims API, including
  role-specific detail links.
- `generated/tsconfig.claims.json` passes with no errors after including all
  Staff, Manager, Director and Finance Claims pages. PDF population, preview and
  download remain explicitly deferred.

# 2026-09-23 — Claims Drafts and Payment Records

- Added `Save as draft` beside Submit on the shared Claims form. Draft saving
  permits incomplete fields and optional receipts, writes directly through the
  Claims API to Prisma and creates a stable CL reference without entering any
  approval queue.
- Added a Draft editor that reloads the immutable saved snapshot and existing
  private receipt metadata. Saving updates the same record; submitting the
  Draft validates the complete policy/form and routes the same reference into
  the claimant-role workflow.
- Rebuilt Claims Payment Records to match Invoice/Travel/Cash Advance/Petty
  Cash patterns, with four summary cards, search, status/type/month/date
  filters, clear filters, Grid/List modes, pagination, status badges and a
  Payment Voucher-style table. Draft rows expose `Continue draft`.
- Added a role-aware read-only Claim record detail and activated Claims on the
  Payment Records landing page with live totals and attention counts.
- Draft records are excluded from Medical annual usage and Tech-lock policy
  usage until submitted.

# 2026-09-24 — Claims summary number colour

- Removed the red override from the Claims Payment Records `Require attention`
  and `Drafts` summary values. All Claims summary numbers now use the same navy
  `#1e3a5f` treatment as Invoice Payment.

# 2026-09-24 — Claims confirmation aligned with Payment Requests

- Rebuilt the Claims confirmation as the same centered, single-card receipt
  pattern used by Invoice Payment and Travel Allowance: success header,
  copyable reference, status badge, four-part summary, inline workflow and
  footer actions.
- Removed the separate right-side progress card. The workflow now adapts its
  visible stages to Staff, Manager, Director and Finance claimant routes while
  retaining Draft and returned-for-correction states.
- Added a dedicated `claim-confirmation.module.css` and included it in the
  Claims copy map so the confirmation styling can be copied independently.

# 2026-09-24 — Persist distinct Claim payment types

- Replaced the Claims repository's hard-coded `EXPENSE_CLAIM` write with a
  six-way mapping from the selected Claim form type to `PaymentType`.
- Updated all Claim reads, policy calculations and receipt authorization to
  include every Claim payment type. Draft edits also update `payment_type` if
  the user changes the Claim type before submission.
- Added the Prisma enum snippet and PostgreSQL migration. The migration adds
  the five new enum values and backfills existing rows from the Claim type in
  each submission's immutable transition snapshot. All subtypes continue to
  share the existing CL document-number sequence.

# 2026-09-24 — Claim database subtype migration deferred

- Reverted the distinct `PaymentType` implementation because the current
  database user cannot create Prisma's development shadow database and the
  schema change is being deferred for an authorized administrator.
- Claims continue to store `EXPENSE_CLAIM` in `Submission.payment_type` with
  no migration required. The precise form remains stored as `claimType` in the
  immutable transition snapshot and still drives form fields, policy limits,
  records, confirmation and approval screens.

# 2026-09-24 — Distinct Claim storage mapping restored

- Restored the six-way Claim-to-`PaymentType` repository mapping after the
  manager added the Prisma enum migration to the main Estuary repository.
- New Claims now write the selected subtype, Draft edits update the subtype,
  and all list/detail/policy/receipt queries recognize every Claim enum value.
- The Claim reference generator still uses `EXPENSE_CLAIM` only as the shared
  sequence key, ensuring all subtypes continue the same unique `CL` numbering.

# 2026-09-25 — Claims enum runtime failure diagnosed

- Confirmed the submitted Claims repository mapping is correct: writes map all
  six Claim types and reads filter across all six `PaymentType` members.
- PostgreSQL error `22P02 invalid input value for enum PaymentType` proves the
  connected database has not received the enum migration. The earlier `P3018`
  ownership failure blocked it even though the schema, migration and Prisma
  Client files were updated locally.
- The database enum must be updated on the exact database referenced by the
  app's `DATABASE_URL`, using the enum owner/admin account. Until then the only
  compatible application fallback is storing and querying all Claims as
  `EXPENSE_CLAIM`.

# 2026-09-27 — Claims approval workspaces aligned with Travel Allowance

- Rebuilt the Manager, Director and Finance Claims queues with the same page
  hierarchy used by Travel Allowance: signed-in identity card, three summary
  cards, action/history/all tabs, search, empty states and pagination.
- Restyled the queue results as the flat Payment Voucher table pattern with
  consistent headers, status badges, amounts and role-specific action links.
- Rebuilt the shared Claim review surface around the Travel Allowance detail
  layout: record header, request overview, itemized expenses, supporting
  receipt access, justification, role action rail and role-aware progress.
- Added a visual Claim Form (PDF) row with disabled Preview and Download
  controls. This is deliberately a design placeholder; PDF generation and
  download integration remain deferred.
- Added `claim-workflow.module.css` so approval screens no longer inherit the
  compact Claims creation-form typography and spacing.
- Verified the complete generated Claims scope with
  `tsc -p generated/tsconfig.claims.json --noEmit`; it passes with no errors.

# 2026-09-27 — Claims PDF generation

- Added one server-side `pdf-lib` generator for all six official Claim
  templates: Expense, Internet/Commute, Medical, Mileage, PD and Tech.
- The generator selects the template from `claimTypeDetails`, fills claimant
  and Claim metadata, maps the correct type-specific table columns, calculates
  line totals and writes the final Claim total. Overflow records copy the
  official template onto continuation pages with continuous row numbering.
- Added `/api/v1/payment-requests/claims/[id]/form` with inline preview and
  attachment download behavior, private no-store response headers and clear
  not-found/generation errors.
- Activated Preview and Download links in the shared Manager, Director and
  Finance Claim detail component.
- Visually rendered and checked representative Expense, Internet/Commute,
  Medical and Mileage outputs against the official templates. The focused
  Claims TypeScript check passes with no errors.

# 2026-09-27 — External recipient typed signature

- Replaced the external recipient's digital signature-image upload UI with a
  typed full-name field and live cursive signature preview.
- On submission, the browser renders the typed name to a transparent PNG and
  sends it through the existing recipient-signature endpoint. Existing Prisma
  document storage, Payment Voucher PDF embedding and Staff verification stay
  unchanged.
- Retained the alternative manual workflow for downloading, printing, signing
  and uploading the completed Payment Voucher PDF.
- Added a compact typed-signature CSS block designed to be appended to the
  existing `recipient-payment-voucher.module.css` supplied by the user, plus a
  copy map in `generated/EXTERNAL_RECIPIENT_TYPED_SIGNATURE_COPY_FILES.md`.
- Verified the generated component using
  `tsc -p generated/tsconfig.recipient-signature.json --noEmit`; it passes.

# 2026-09-27 — Payment Records sorting and reference formats

- Added one shared Payment Records sorter and the same simple `Sort by`
  control to Payment Voucher, Invoice Payment, Cash Advance, Travel Allowance,
  Claims and Petty Cash record screens. Options cover updated date, amount and
  reference number; clearing filters restores `Newest updated`.
- Reworked the Payment Voucher detail back control into the same blue inline
  arrow link used by the other Payment Records detail pages. It returns to the
  Payment Voucher records list and preserves the personal-only scope for a
  submitter viewing their own record.
- Updated new-request reference generators to `IVYY-MM-NN`, `CAYY-MM-NN`,
  `TAYY-MM-NN` and `CL-MM-NN`. Existing records remain unchanged, Payment
  Voucher numbering is unchanged, and Petty Cash numbering is deferred.
- Invoice, Cash Advance and Travel sequences now use the request year/month.
  Claim references use a non-resetting per-month-number sequence because the
  approved display format omits the year, avoiding future duplicate numbers.
- Added `generated/PAYMENT_RECORDS_SORT_AND_NUMBERING_COPY_FILES.md` with the
  complete live-project copy map.
- Verified the Invoice, Travel, Cash Advance, Claims and Petty Cash scopes plus
  the generated Payment Voucher page/detail scope with focused TypeScript
  checks; all six checks pass with no errors.
- Added `generated/COPY_PAYMENT_RECORDS_UPDATE.ps1`, which validates every
  generated source, backs up live files under `.codex-backups`, creates missing
  destination folders and copies the complete update into a supplied Estuary
  project path.
- Added seven `generated/COPY_CODE_*.md` documents grouped by payment type.
  Each document contains the exact destination path and the complete copyable
  code block for every updated TypeScript, TSX and CSS file in that group.
- Confirmed and implemented the Petty Cash reference format as `PC-YY-NN`
  (for example `PC-26-01`). It uses the request year and resets its sequence
  annually; existing Petty Cash references remain unchanged.

# 2026-09-27 — Payment table visual consistency

- Aligned Invoice Payment, Travel Allowance and Cash Advance Payment Records
  list tables with the Payment Voucher table: rounded bordered container,
  light uppercase header, consistent row spacing/dividers, blue references,
  hover feedback, aligned amounts and outlined action buttons.
- Applied the same table treatment to Manager, Director and Finance queues for
  Invoice Payment, Travel Allowance, Cash Advance and Claims using their shared
  workflow CSS modules; workflow behavior and routing are unchanged.
- Added explicit high-contrast foreground/background pairs for every Claims
  status badge, including a dark amber Manager-review label instead of an
  inherited blue foreground.
- Regenerated the Invoice, Cash Advance, Travel Allowance and Claims
  `COPY_CODE_*.md` documents so the full copyable code now includes every role
  queue CSS file. Focused TypeScript checks for all four scopes pass.

# 2026-09-27 — Travel Allowance Google Sheet partial-copy diagnosis

- Inspected the user's live `src/domain/payment-requests/travel-allowance/types.ts` after VS Code reported that `supportingDocumentLinks` was missing from `TravelAllowanceRecord`.
- Confirmed the live type still lacked `supportingDocumentLinks?: string[]` in `CreateTravelAllowanceInput`.
- Confirmed the live create and resubmit API routes also lacked `supportingDocumentLinks` in their Zod schemas.
- The generated copy-ready versions already contain all three changes. Added a common-error section to `generated/TRAVEL_ALLOWANCE_GOOGLE_SHEET_COPY_FILES.md` so partial copying is easier to diagnose.

# 2026-09-27 — Travel Allowance official-template reader correction

- Updated the Google Sheet reader to parse the existing official Travel Allowance template rather than requiring a new flat heading row.
- The reader now finds NAME, POSITION, DATE and CONTACT above the table; detects the actual table headings; ignores the `Eg` example row; reads employee/travel/division/reason/meals/special allowance; and recalculates totals in Estuary.
- Manager reviewer and Project Director are intentionally not read from the sheet. Both remain Estuary form selections after retrieval.
- Removed the earlier `supportingDocumentLinks` addition from the Travel Allowance type, form payload, API validators and review screens because the official template shown by the user has no supporting-document-link field. This also eliminates the reported `TravelAllowanceRecord` type error.
- Reduced the copy map to four files: the Google Sheet reader, Travel Allowance form, its CSS module and the generic Google Sheet API route.
- Verified the generated Travel Allowance set using the live project's TypeScript compiler with zero errors.

# 2026-09-27 — Cash Advance Google Sheet request and reconciliation

- Added a Manual form / Google Sheet link entry choice to the Cash Advance request form.
- Added an official Cash Advance Request Form reader for requester metadata, request breakdown rows and bank account details. Project, Manager and Director remain Estuary selections.
- Added an Appendix A Google Sheet reader to Cash Advance reconciliation. It imports expense date, supplier, description, account type, division, receipt link and amount, ignores the example/totals rows and lets Staff review the imported rows before submission.
- Replaced the Participant Allowance upload UI with a shared Google Sheet link. Existing uploaded participant proofs remain supported for historical records.
- Added optional `division` to reconciliation expenses and optional `participantProofLink` to reconciliation input. Both live in the existing reconciliation JSON snapshot, so no Prisma migration is needed.
- Updated Staff review and the shared Cash Advance detail to show Division and open the Participant Allowance sheet for Finance/other authorized viewers.
- Added copy instructions in `generated/CASH_ADVANCE_GOOGLE_SHEET_COPY_FILES.md`.
- Verified the generated Cash Advance set with the live project's TypeScript compiler; it passed with zero errors.

# 2026-09-27 — Six-type Claims Google Sheet retrieval

- Added a Manual form / Google Sheet link mode to Claims.
- Added a Claim Type dropdown inside Google Sheet mode and a single importer with three layout families: standard supplier/receipt Claims (Internet/Commute, Medical, PD, Tech), Expense Claim with account/division, and Mileage with route/distance.
- The importer reads NAME, POSITION, DATE and CONTACT; ignores `Eg` and totals rows; checks the form title against the selected Claim Type; validates required headings; and places retrieved rows into the existing dynamic Claim form.
- Added `receiptLink` to Claim lines. Submission and draft resubmission now accept either a stored/uploaded receipt or a valid link, with no Prisma migration because the link is retained in the existing Claim snapshot.
- Updated Manager/Director/Finance shared review to open linked receipts, and updated generated Claim PDFs to note linked Google Drive evidence.
- Documented the important limitation that receipt cells must display the raw HTTPS URL because public CSV export cannot recover a hidden hyperlink target behind `{link}`.
- Added `generated/CLAIMS_GOOGLE_SHEET_COPY_FILES.md` and verified the complete generated Claims TypeScript set with zero errors.

# 2026-09-27 — Petty Cash official Google Sheet retrieval

- Added a Manual form / Google Sheet Link tab choice to the Petty Cash request
  form, styled consistently with Travel Allowance.
- Added an official Petty Cash template reader for NAME, POSITION, DATE,
  CONTACT and the expense table fields: date, supplier, details, receipt link,
  account type, division and total.
- The reader ignores the `Eg` example row, validates each populated row,
  previews retrieved expenses and fills the existing manual form for final
  review. Location and Manager approver remain Estuary selections.
- Receipt cells must expose their full HTTP(S) URL because public CSV cannot
  recover a hidden hyperlink behind `{link}`. Official Sheet account/division
  values are preserved; known ledger codes are canonicalized and unmatched
  template labels remain visible as `from Sheet` options for review.
- No type, API payload, repository or Prisma changes were required because the
  existing Petty Cash line already stores all imported fields.
- Added `generated/PETTY_CASH_GOOGLE_SHEET_COPY_FILES.md` and verified the
  generated Petty Cash TypeScript scope with zero errors.

# 2026-09-27 — Finance bulk-processing typography

- Scoped a balanced 14px base type treatment to Finance bulk Payment Voucher
  processing without changing the shared Manager bulk presentation.
- Set voucher references/headings to 19px, Finance section headings to 23px,
  supporting notices to 13px and fields/values to 14px.
- Added a 19px top margin before each selected voucher's Payment Reference
  field and a 9px label/input gap so it no longer crowds the submitter metadata.
- Workflow behavior and validation are unchanged.

# 2026-09-27 — Petty Cash Sheet-tab spacing

- Added an 18px bottom margin to the Petty Cash entry-method tab container so
  the Manual/Google Sheet tabs no longer touch the form card below.

# 2026-09-27 — Payment Records bulk form ZIP downloads

- Added a reusable Payment Voucher-style `Download forms (N)` action to Invoice
  Payment, Travel Allowance, Cash Advance, Claims and Petty Cash records.
- The action follows active records filters and includes only eligible completed
  records visible to the signed-in role.
- Travel Allowance, Cash Advance, Claims and Petty Cash retrieve their existing
  generated PDF endpoints. Cash Advance uses the combined forms pack.
- Invoice Payment has no generated form, so its completed-record ZIP contains
  the uploaded invoice/supporting documents with collision-safe filenames.
- Added a browser ZIP writer with no third-party package, shared responsive
  button/status styling matching Payment Vouchers and a copy map at
  `generated/PAYMENT_RECORDS_BULK_FORM_ZIP_COPY_FILES.md`.
- Focused TypeScript checks for all five payment types pass with zero errors.
- Added `COPY_CODE_PAYMENT_RECORDS_BULK_ZIP.md` at the workspace root with the
  actual live `src/...` destinations and copy-paste code for all eight files.

# 2026-09-28 — Notifications for every payment type

- Extended the existing Payment Voucher/Invoice local notification pattern to
  Travel Allowance, Cash Advance, Claims and Petty Cash.
- Added 22 explicit notification event types plus four fail-safe notification
  builder modules. Notification errors are logged and never roll back a
  successful workflow action.
- Wired notifications into submission/resubmission, Manager approval/return,
  Director approval/forward/return, Finance return/completion and final payment.
- Cash Advance additionally notifies Staff when payment requires
  reconciliation, Finance when reconciliation is submitted, and Staff when
  reconciliation completes or is returned.
- Claims route notifications by requester role: Staff → Manager → Director →
  Finance; Finance → Director → submitting Finance user; Director → Finance.
- Petty Cash emits separate Finance-verified and final Paid notifications.
- Updated the shared notification bell so notifications display recognizable
  payment codes: PV, IV, TA, CA, CL and PC instead of a generic dot.
- Added `generated/ALL_PAYMENT_TYPES_NOTIFICATIONS_COPY_FILES.md` with all live
  `src/...` destinations. Focused TypeScript checks for all four payment modules
  and the shared notification bell pass with zero errors.

# 2026-09-28 — Claims entry-tab spacing and breadcrumb cleanup

- Added an 18px gap below the Claims Manual form / Google Sheet link tabs so
  the tabs no longer touch either entry panel.
- Removed the Payment Request › Claims › New Claim Request breadcrumb from the
  manual Claims form while retaining the page title.

# 2026-09-28 — Cash Advance Google Sheet sizing

- Matched the Cash Advance Manual/Google Sheet tabs to the compact Claims
  sizing, including 11px tab text and an 18px gap below the tab group.
- Normalized the Cash Advance Google Sheet panel description, labels, URL field
  and action buttons to the same moderate Claims scale.

# 2026-09-28 — All-role notification copy guide

- Added `COPY_CODE_ALL_ROLE_NOTIFICATIONS.md` with the exact Manager, Director,
  Finance and Cash Advance reconciliation imports/calls for Travel Allowance,
  Cash Advance, Claims, Petty Cash and the existing Invoice workflow.
- Clarified that notification calls run only after their related API action
  succeeds and that return actions always notify the original requester.

# 2026-09-28 — Bulk ZIP record-components-only copy guide

- Added `COPY_CODE_BULK_ZIP_RECORD_COMPONENTS_ONLY.md` containing complete,
  copy-ready Invoice Payment, Travel Allowance, Claims, Cash Advance and Petty
  Cash records components, excluding the already-delivered shared ZIP files.

# 2026-09-28 — Claims and Petty Cash reference numbers

- Changed new Claim references from `CL-MM-NN` to `CLYY-MM-NN`, for example
  `CL26-09-01`.
- Changed new Petty Cash references from `PC-YY-NN` to `PCYY-MM-NN`, for
  example `PC26-09-01`.
- Both now use separate `DocumentSequence` rows by organization, payment type,
  year and month, consistent with Invoice Payment, Cash Advance and Travel
  Allowance. Monthly and new-year sequences begin at `01`.
- Existing submissions retain their stored references; no Prisma migration is
  required.

# 2026-09-28 — Payment Voucher controlled dropdowns

- Replaced the single Payment Voucher form's legacy Division choices and free
  text Bank Name with the supplied controlled Division and Bank dropdowns.
- Limited Payment Method to Bank Transfer, Cash and Cheque.
- Applied the same three dropdown lists to the bulk Manual Entry panel so both
  creation paths store consistent values.
- No database or Prisma change is required.

# 2026-09-28 — My Requests for Manager, Director and Finance

- Added `My Requests` beside `Payment Records` in the Manager, Director and
  Finance sidebar record sections.
- Reused `/beta/payment-records?scope=mine` so the personal page shows only
  records created by the signed-in user across Payment Voucher, Invoice
  Payment, Travel Allowance, Cash Advance, Claims and Petty Cash.
- Preserved the personal query when opening each payment-type list and added
  personal headings/back links to the five Payment Request record pages.
- Corrected the Petty Cash personal overview fetch to request the full dataset
  before filtering by requester ID; this prevents a Manager's own request from
  disappearing when it is assigned to someone else.
- Added `generated/MY_REQUESTS_ALL_ROLES_COPY_FILES.md`. Focused TypeScript
  checks pass for the sidebar and all affected record modules.
- Added `COPY_CODE_MY_REQUESTS_ALL_ROLES.md` with the exact live `src/...`
  paths and copy-paste code sections requested for manual integration.
- Added `COPY_FULL_CODE_MY_REQUESTS_ALL_ROLES.md`, containing the complete
  current source of all seven affected files under their live `src/...` paths,
  so each file can be replaced directly without merging partial snippets.

# 2026-09-29 — Director and Finance expenditure analytics

- Added a responsive stacked monthly expenditure chart to the Director and
  Finance dashboards, positioned between Payment Portfolio and Latest Records.
- The chart uses all six payment categories separately and includes only paid
  or completed records visible to the signed-in role.
- Added Last 6 Months, This Year and All Time controls, horizontal overflow for
  long ranges, an accessible legend, empty state and period total.
- Used React and CSS only, with no new chart dependency and no database change.
- Added `generated/DIRECTOR_FINANCE_EXPENDITURE_CHART_COPY_FILES.md`.
- `generated/tsconfig.dashboard.json` passes with zero TypeScript errors.

# 2026-09-29 — Performance first phase

- Added a shared Beta route loading skeleton with responsive and reduced-motion
  support so navigation gives immediate visual feedback.
- Reworked Dashboard loading to publish each of its six payment datasets as
  soon as that API finishes instead of waiting for the slowest request.
- Reworked the Payment Records overview to render after the first Payment
  Request API settles and progressively fill the other category counts.
- Removed Payment Voucher loading as a blocker for the combined records page.
- Kept API contracts, workflows and the Prisma schema unchanged.
- Added `generated/PERFORMANCE_FIRST_PHASE_COPY_FILES.md`.
- Focused Dashboard and My Requests TypeScript checks pass with zero errors.

# 2026-09-29 — System-wide dashboard/sidebar payload optimization

- Confirmed the real live-development bottleneck with endpoint timings: the
  Staff Invoice Payment list returned about 6.2 MB in 2.6–2.8 seconds and Cash
  Advance returned about 1.3 MB in 0.7 seconds.
- Found that every page's persistent sidebar repeated all six full list APIs to
  calculate action badges, while the dashboard independently repeated the same
  six calls. Invoice list records each embedded about 1.25 million characters
  of uploaded document data.
- Added `/api/v1/dashboard/records`, backed by a minimal Prisma `select` that
  retrieves only summary and assignment fields and never reads form snapshots,
  evidence bodies or document data URLs.
- Switched both Dashboard and sidebar action counts to the lightweight summary
  API, replacing twelve heavy background requests with two small calls.
- Kept full data retrieval on dedicated record/detail pages because those pages
  still need documents and form contents.
- Updated `generated/PERFORMANCE_FIRST_PHASE_COPY_FILES.md` with all seven new
  or changed performance files. Dashboard and sidebar TypeScript checks pass.
- Added `COPY_FULL_CODE_PERFORMANCE_OPTIMIZATION.md` at the workspace root with
  the complete source of all ten required files under their exact live
  `src/...` paths, so manual integration does not require opening `generated`.

# 2026-09-29 — Payment Voucher submit button typography

- Set the right-side Submitter Action button text explicitly to `13px`, with
  `700` weight and `1.2` line height, so it remains balanced and is not enlarged
  by shared Payment Voucher button styles.
- Updated both the generated source and its complete copy-ready CSS file under
  `updated-files/src/features/payment-voucher/components`.

# 2026-09-29 — Returned remarks moved to payment detail rails

- Left Payment Voucher unchanged and updated Invoice Payment, Travel Allowance,
  Claims, Cash Advance and Petty Cash record detail interfaces.
- Returned/rejected remarks now appear as the first card in the right-hand rail,
  with the payment progress tracker immediately below; left-side request details
  remain unchanged.
- Added a dedicated returned-remarks card to Claim records, including reviewer,
  return date, remarks and a claimant correction link where applicable.
- Kept existing correction actions and workflows intact, and added compact,
  responsive card styling consistent with the Payment Voucher detail pattern.
- All five focused TypeScript configurations pass with zero errors. Complete
  copy-ready files are under `updated-files/src/...`.

# 2026-09-29 — Returned interface consolidated to two cards

- Replaced the three-card returned state with a two-card right rail for Invoice
  Payment, Travel Allowance, Claims, Cash Advance and Petty Cash.
- The first yellow Action Required card now contains the return metadata,
  reviewer remarks, correction guidance and Start Corrections button.
- The payment progress tracker sits directly beneath that combined card; the
  separate correction card was removed from returned record views.
- Payment Voucher remains unchanged. All five focused TypeScript checks pass,
  and the complete copy-ready files in `updated-files/src/...` were refreshed.

# 2026-09-30 — Unified Payment Voucher creation interface

- Constrained the Payment Voucher creation workspace to the same 1240px content
  width so the creation-method toolbar and active form cards align.
- Standardized the UI labels to `Single Payment Voucher` and
  `Multiple Payment Vouchers`, and changed the single-form title to
  `Create Payment Voucher`.
- Restyled Single Payment Voucher creation to follow the Invoice Payment layout:
  page title and Draft badge above one bordered form card with section dividers.
- Aligned the `Load Google Sheet` button with the Google Sheets URL input while
  retaining the stacked mobile layout.
- Replaced the Multiple Payment Voucher manual-entry Payment Breakdown fields
  with a responsive Voucher Lines table and a combined amount-in-words/totals
  summary matching the Single Payment Voucher pattern.
- Payment Voucher bulk, request-page and option-focused TypeScript checks pass.
  Complete copy-ready files were refreshed under `updated-files/src/...`.

# 2026-09-30 — Payment Voucher bank-name correction

- Corrected the Payment Voucher bank option from `Bank Mualamat` to
  `Bank Muamalat` in both Single and Multiple Payment Voucher forms.
- Updated the generated sources and their complete copy-ready files under
  `updated-files/src/...`.

# 2026-09-30 — Shared Payment Voucher dropdown options

- Added the copy-ready shared constants file
  `updated-files/src/shared/constants/payment-options.ts`.
- Centralized Division, Payment Method, Bank Name and Payment Voucher Account
  options so Single and Multiple Payment Voucher forms use the same values.
- Updated only the copy-ready `updated-files/src/...` sources as requested; no
  generated source was changed during this follow-up.

# 2026-09-30 — Payment Voucher SQL account options

- Replaced the three placeholder Payment Voucher account choices with the full
  supplied SQL account-code list in the shared copy-ready constants file.
- Updated Single Payment Voucher lines to render the shared account list and
  default new lines to `600-001`.
- Multiple Payment Vouchers continues to use the shared list and now normalizes
  the former placeholder defaults (`5100`, `5200`, `5300`) to `600-001`.
- No generated source was changed.

# 2026-10-02 — Payment Voucher create-menu entry

- Added Payment Voucher to the shared `Payment Request` submenu in the
  copy-ready counted role sidebar. Director and Finance users can now open the
  Payment Voucher creation page from the same submenu as the other payment
  request types.
- The focused sidebar TypeScript check passes.

# 2026-09-30 — Payment Request amount and account consistency

- Standardized monetary inputs in Invoice Payment, Travel Allowance, Claims,
  Cash Advance and Petty Cash to the Payment Voucher text-plus-decimal-keyboard
  pattern, removing browser number spinners while preserving calculations.
- Added `updated-files/src/shared/utils/payment-amount.ts` and reused the same
  amount parser in Payment Voucher and numeric Payment Request forms.
- Claims, Petty Cash and Cash Advance reconciliation account selectors now use
  the shared 33-item Payment Voucher SQL account list.
- Their Google Sheets parsers accept either the SQL code or the complete shared
  account label and normalize the saved value to the SQL code.
- Added complete copy-ready Invoice Payment and Cash Advance component files
  under `updated-files/src/...`; no generated source was modified.
- Focused TypeScript verification against a temporary mirror of the live source
  completed with zero errors; the verification mirror was removed afterward.

# 2026-09-30 — Shared Travel Allowance employee list

- Added `updated-files/src/shared/constants/employee-options.ts` with the 31
  unique employee names supplied by the user and no employee positions.
- Removed the four temporary Travel Allowance employees and updated its manual
  employee dropdown to show names only.
- Updated Manager Google Sheet matching to use the same shared employee list,
  so manual and Sheet-based Travel Allowance entry stay consistent.
- Removed duplicate entries for `Nuur Hafizah Bt Ramdan` and
  `Sharmanshah bin Shahren`; no generated source was modified.

# 2026-09-30 — Claim and Cash Advance routing-field alignment

- Changed the Claim form's Manager reviewer and Director preview controls from
  separate full-width rows to equal half-width fields on one desktop row.
- Changed the Cash Advance Director approver control to span the same full
  width as Purpose in both manual and Google Sheet completion layouts.
- Existing responsive grids still stack the fields on narrower screens.
- Updated only complete copy-ready files under `updated-files/src/...`; no
  generated source was modified.

# 2026-10-01 — Payment Voucher requester-owned recipient handoff

- Kept the Staff Payment Voucher workflow unchanged.
- Confirmed that Finance completion already assigns the recipient-signature
  stage to the original `submitted_by_id`.
- Replaced the Staff-only membership restriction on recipient-link issuance,
  manual signed-PV upload and signed-PV confirmation with an active organization
  membership check. A Manager or Finance requester can therefore perform the
  same post-Finance handoff on the Payment Voucher they originally submitted.
- Kept the existing `AWAITING_STAFF_CONFIRMATION` state code for database
  compatibility, but changed current interface copy and API payload naming to
  requester-oriented language.
- No runnable dependency manifest is available in this scaffold; verification
  was limited to source consistency checks.

# 2026-10-01 — Claims role-routing revision

- Changed Staff, Manager and Finance claimant submissions to enter Manager
  review first, then Director preview, then Finance processing and Completed.
- Kept Director claimant submissions on the shorter Director claimant →
  Finance processing → Completed route.
- Manager selection is now required and displayed for every non-Director
  claimant in both manual and Google Sheet completion interfaces.
- Standardized non-Director approval-step creation to Manager step 1 and
  Director step 2; Finance claimants still receive their own Finance-processing
  assignment after Director forwarding.
- Returned Claims can now be edited and resubmitted through the same revised
  role route.
- Focused Claims TypeScript verification passed using the live project's local
  TypeScript compiler and `generated/tsconfig.claims.json`.
- Clarified the Finance claimant path: the form labels the assigned reviewer as
  `Finance Manager reviewer`, routes the first action to that selected Manager,
  and rejects self-review. After Manager review and Director preview, the Claim
  returns to the original Finance claimant for Finance processing.

# 2026-10-01 — Cash Advance requester-owned reconciliation

- Kept the existing Cash Advance approval, Director and Finance-payment flow.
- Changed reconciliation submission from a Staff-only action to an
  original-requester action for Staff, Manager, Director or Finance users.
- Replaced the `staffId` reconciliation payload with `requesterId`; repository
  authorization now checks `submitted_by_id` plus active organization
  membership instead of requiring the Staff role.
- Updated record visibility, the Start/Continue Reconciliation action card,
  progress copy, list attention counts, dashboard links and sidebar counts so
  the original requester can find and complete their reconciliation.
- Retained the `RETURNED_TO_STAFF` state code for database compatibility while
  changing current display copy to `Returned to Requester`.
- Focused Cash Advance, dashboard and sidebar TypeScript checks all passed.

# 2026-10-01 — Petty Cash requester-role workflow

- Added four Petty Cash routes: Staff → Manager review → Director preview →
  Finance; Manager → Director preview → Finance; Director → Finance; Finance →
  another Finance user or Director review → Finance.
- Added `requesterRole`, independent reviewer fields and
  `PENDING_FINANCE_REVIEW`. Backend membership checks enforce the claimed role
  and reject Finance self-review.
- Added the Finance peer-review API/action, Director preview wording,
  role-sensitive form fields, notifications, confirmation, progress trackers,
  queues, Payment Records attention state, dashboard and sidebar ownership.
- No Prisma migration is required because routing metadata remains in the
  submission snapshot and the existing string state fields.
- Focused Petty Cash, dashboard and sidebar TypeScript checks pass. Runtime
  database verification remains required in the live project.

# 2026-10-01 — Static correction remarks card

- Removed sticky positioning from the shared `CorrectionEditLayout` remarks
  card. Invoice Payment, Travel Allowance, Claims, Cash Advance and Petty Cash
  correction remarks now remain in normal document flow and scroll away with
  their edit forms.
- Only `updated-files/src/shared/correction-edit-layout.module.css` needs to be
  copied for this adjustment.

# 2026-10-01 — External recipient signature 404 route fix

- Diagnosed the typed recipient-signature error as a missing App Router POST
  endpoint. The client correctly calls
  `/api/v1/recipient/payment-vouchers/[token]/signature`.
- Added copy-ready digital and manual recipient signature routes under their
  exact `generated/src/app/api/v1/recipient/payment-vouchers/[token]/...`
  destinations and updated the recipient copy list.
- The focused recipient/database TypeScript check passes. The live Next.js
  development server must be restarted after copying new route files.

# 2026-10-02 — Finance Payment Voucher sidebar entry

- Added `Payment Voucher` as a standalone item directly above the expandable
  `Payment Request` item in the Finance `Create payments` sidebar group,
  matching the Staff and Manager placement.
- Removed `Payment Voucher` from the shared Payment Request submenu definition
  so it remains a sibling and never appears under Payment Request.
- Updated both the copy-ready `generated/src/app/beta/role-sidebar.tsx` file and
  the older root-level sidebar reference copy.

# 2026-10-02 — Finance Payment Voucher requester access

- Expanded single and bulk Payment Voucher creation/submission access from
  Staff and Manager to Staff, Manager and Finance. Director remains excluded.
- Added server-side membership validation for create, rejected-request
  resubmission and draft submission. The accepted organization roles are
  `STAFF`, `MANAGER` and `FINANCE_ADMIN`.
- Preserved the workflow: Director approval, Finance processing, then assignment
  back to the original requester to issue the external recipient link. A Finance
  requester therefore receives the external-recipient action after processing.
- Updated fallback visibility so Finance requesters retain access to their own
  records before the Finance-processing stage, and Payment Records flags their
  requester-owned draft, correction and recipient-handoff actions.

# 2026-10-02 — Petty Cash monthly fund usage graph

- Added a responsive vertical grouped bar graph to the Director/Finance Petty
  Cash overview. Each location shows Allocation, Spent and Available bars on
  one shared scale.
- Presented it as a standalone analytics card between the three summary cards
  and the ledger list, matching the Finance dashboard hierarchy. Location and
  Month controls live in the graph card; Search remains in the ledger header.
- Each location compares the monthly allocation already spent with its
  available balance and includes text values plus accessible chart labels.
- No chart dependency was added; the graph uses the existing ledger summary
  response and CSS.

# 2026-10-02 — Petty Cash balance carry-forward

- Corrected the monthly float logic so a new monthly allocation no longer
  replaces the existing balance. The stored balance is recalculated from all
  top-up and disbursement entries after ensuring the monthly allocation.
- New floats start at zero because their first RM500 allocation is represented
  by a ledger top-up instead of an untracked starting balance.
- The selected month's opening balance is calculated from all earlier ledger
  entries and displayed as `Balance brought forward` before the new monthly
  allocation. The summary and graph include both amounts under Funds In.
- Focused Petty Cash TypeScript verification passes; existing live database
  records still require runtime verification after copying the repository.

# 2026-10-02 — Obsolete Payment Voucher local data files

- Audited the live Next.js project's `src` imports after the Prisma migration.
- The active client components import `payment-voucher-api.ts`, while all
  Payment Voucher API routes import `prisma-payment-voucher-repository.ts`.
- Nothing imports `dummy-payment-vouchers.ts`,
  `local-payment-voucher-store.ts`, or `payment-voucher-repository.ts`.
  The last file is only an unimplemented placeholder wrapper.
- Those three obsolete files can be removed from the live project. Keep the API
  client and Prisma repository. Do not copy the generated local-store fallback
  for future Prisma-based Payment Voucher changes.

# 2026-10-02 — My Requests requester-action count

- Added a `MY_REQUESTS` sidebar count for Manager, Director and Finance users.
  Staff behavior remains unchanged.
- Counts only records created by the signed-in user that currently require a
  requester action: Draft, rejected/returned correction, Payment Voucher link
  issuance or signed-PV confirmation, and Cash Advance reconciliation.
- Approval, preview and Finance-processing work remains in the existing role
  counts and is not duplicated under My Requests.
- Dashboard summaries now expose whether the latest Payment Voucher recipient
  link has been issued. A link-issued PV stops counting while waiting for the
  recipient; `RETURN_SIGNED_PV` makes it count again until a replacement link
  is issued.
- Focused dashboard and sidebar TypeScript verification passes.

# 2026-10-02 — Payment Voucher amount hints and tax codes

- Updated the single and bulk-manual Payment Voucher line editors so an empty
  unit amount displays `Enter amount` instead of a fixed zero.
- Replaced the plain Tax amount field with a Tax Code dropdown containing
  `No tax`, `SST 6%` and `Manual tax`.
- `SST 6%` calculates the tax from quantity times unit amount and recalculates
  when either value changes. `Manual tax` reveals an empty tax amount input.
- Preserved the existing API contract by continuing to submit the calculated
  numeric `taxAmount`; no Prisma or route change is required.
- Updated the copy-ready root and path-mirrored source files. The focused
  Payment Voucher form TypeScript check passes.

# 2026-10-02 — Invoice Payment amount table and tax codes

- Reworked the Invoice Payment amount section into a four-column table for
  Currency, Invoice Total, Tax Code and Amount Requested.
- Replaced visible zero defaults with instructional hint text for invoice,
  custom requested and manual tax amounts.
- Added No tax, SST 6% and Manual tax choices. Because Invoice Total already
  includes tax, SST 6% extracts the included SST using `total * 6 / 106` and
  recalculates whenever the invoice total changes.
- Manual tax reveals its own amount field; the existing numeric `taxAmount`
  API and Prisma contract remains unchanged.
- The table retains a readable minimum width and scrolls horizontally on small
  screens. Focused Invoice Payment TypeScript verification passes.
- Added a 10px gap between the Tax Code dropdown and the conditional Manual
  tax amount input.
- Corrected the bulk-manual voucher table so the Tax Code control no longer
  overlaps Total: the tax column is wider, its forced minimum width is removed,
  and table cells align from the top.

# 2026-10-02 — Petty Cash and Payment Voucher UI consistency

- Made the Petty Cash Director Previewer field span the complete form width in
  manual and Google Sheet entry modes.
- Restored the missing Petty Cash request-header presentation in the
  path-mirrored CSS: the request information now sits in a bordered card and
  Draft/Correction is rendered as a compact badge.
- Prevented Manager and Finance bulk Payment Voucher back buttons from wrapping
  by disabling flex shrinking and standardizing the text at 13px.
- Converted the Director `Set up signature` link into a full-width white button
  that changes to dark blue on hover or keyboard focus.
- Replaced both plain Signature Settings loading messages with the shared
  Invoice-style `PaymentPageState` presentation.
- Focused Petty Cash and Payment Voucher TypeScript checks pass.

# 2026-10-02 — Travel Allowance-aligned Petty Cash form

- Reorganized Petty Cash entry to match the Travel Allowance form hierarchy:
  page heading and Draft/Correction badge first, entry-mode tabs underneath,
  followed by one continuous form card.
- Added a blue-tinted Petty Cash guidance panel at the top of the form card and
  converted the former separate section cards into internally divided sections.
- Kept the full-width Director Previewer behavior and made the guidance layout
  collapse cleanly on smaller screens.
- Removed the duplicate inner Petty Cash hero from the path-mirrored source.
  Focused Petty Cash TypeScript verification passes.

# 2026-10-02 — Finance Payment Voucher grid and modal sizing

- Refined Finance Payment Voucher Grid view to retain the established PV card
  hierarchy with balanced padding, medium title/amount typography and a clean
  three-column information panel.
- Separated modal density from Grid density. The Finance processing popup is
  narrower and uses medium 13–22px typography, reduced inner spacing and more
  compact action panels while preserving all existing controls.
- Updated both root and path-mirrored Finance Payment Voucher CSS copies.
  Focused Payment Voucher TypeScript verification passes.

# 2026-10-02 — Payment queue pagination and Claims view controls

- Added the existing shared `ListPagination` component to Manager and Finance
  Payment Voucher queues and switched their Grid/List results to the current
  page. The Director approvals page now uses the existing paginated Payment
  Voucher record-list wrapper.
- Compact Travel Allowance workflow filter tabs now match the 36px controls
  used by the Invoice Payment queues, including smaller count badges.
- Added Grid/List controls and responsive Claim cards to the Manager, Director
  and Finance Claim queues. The general Claims records screen already provided
  both views, so all roles now have access to the feature.
- Payment Voucher, Travel Allowance and Claims focused TypeScript checks pass.

# 2026-10-03 — Continuous Finance Payment Voucher processing

- Removed the manual queue-navigation step after Finance starts an individual
  Payment Voucher. A successful start now selects `In processing` and opens or
  retains that voucher's processing detail immediately.
- Renamed the Finance queue tabs to clearer stage language: `Finance action`,
  `In processing` and `Signature in progress`.
- A completely successful bulk batch now returns to the Finance `In processing`
  queue, displays a batch confirmation and opens the first processed voucher.
- Partial bulk failures remain on the bulk screen, selected for retry, while
  successful records are not processed again.
- Focused Payment Voucher TypeScript verification passes.

## Follow-up — Finance panel callback copy dependency

- The Finance page requires the updated `generated/finance-payment-panel.tsx`
  because it introduces the optional `onProcessingStarted` callback.
- Added that panel to the bulk-workflow copy map and mapped it into the focused
  TypeScript configuration. This prevents the generated page from silently
  checking against an older panel in the separate live project.

# 2026-10-03 — Spacious Finance processing workspace

- Reworked the `FINANCE_PROCESSING` Payment Voucher detail into one wide,
  two-column workspace while preserving Estuary's existing colour system.
- The left reference column groups Pay To and Voucher Details. The larger right
  column contains payment date/reference, a full-width proof area, current-file
  summary, remarks, lock notice and the existing save/generate actions.
- Removed the duplicate summary grid only during Finance processing; all other
  Payment Voucher states retain their existing summary and action layouts.
- The workspace stacks into one column below 800px. The focused bulk/Finance
  TypeScript check passes and the stylesheet has balanced braces.
- Removed the duplicate “Choose a payment proof file” instruction above the
  browser file input. The native file-selection button now carries the action
  and uses the Estuary white-to-navy hover treatment.
- Replaced Finance Grid's inline full workflow panels with compact Petty
  Cash-style summary cards in a responsive two-column layout. Each card shows
  reference, status, recipient, purpose, submitter, amount, division and payment
  reference, with a single `View details` button.
- `FinancePaymentPanel` now renders only inside the existing modal for Grid and
  List selections, regardless of whether the voucher is processing, awaiting a
  signature, completed or inactive. Focused TypeScript verification passes and
  the Finance stylesheet has balanced braces.
- Kept `Bulk process Payment Vouchers` conditional: it appears only when at
  least one Director-approved voucher is ready and stays hidden at zero.

# 2026-10-03 — Organization-wide leadership expenditure analytics

- Added a separate `ORGANIZATION_COMPLETED` dashboard view for Director and
  Finance roles. It returns only paid/completed records across the organization.
- The dashboard now uses this shared dataset only for the monthly expenditure
  graph and period total, so every Director and Finance user sees identical
  financial results.
- Role-scoped records continue powering portfolio counts, assigned actions and
  recent activity; workflow access was not broadened.
- Updated the expenditure-chart copy map with the API, repository and route
  dependencies. The focused dashboard TypeScript check passes.

# 2026-10-03 — External recipient PV detail consistency

- Restyled the external recipient Payment Voucher details to match the internal
  PV detail hierarchy while retaining only recipient-appropriate information.
- Consolidated Payment Details, Recipient Details and Payment Breakdown into one
  clean bordered details card with section separators, consistent label/value
  typography and the standard itemized table treatment.
- Removed receipt-style shadows, grey section emphasis and nested recipient
  boxes. The confirmation/signature interface remains a separate action card.
- Updated the visible section titles for consistency and retained responsive
  two-column-to-single-column behavior. Recipient TypeScript verification passes
  and the stylesheet has balanced braces.
- Fixed two post-redesign CSS collisions: reset legacy grid-row assignments so
  details and signature columns start together, and merged all typed-signature
  input/preview styles into the full recipient stylesheet. All 25 signature CSS
  classes are present and the stylesheet remains balanced.

# 2026-10-04 — Staff requester badge and PV bulk table UX

- Enabled the Staff `My Requests` badge and connected it to the existing
  requester-owned action rules. It now aggregates actionable records across
  Payment Vouchers, Invoice Payments, Travel Allowances, Cash Advances, Petty
  Cash and Claims rather than disabling all Staff sidebar counts.
- Replaced the tall Manager, Director and Finance bulk Payment Voucher cards
  with compact selectable tables, including row checkboxes, Select all, review
  state, amount and `View details` actions. The existing review modal remains
  the only full-detail surface and is still required before batch submission.
- Matched the Manager preview confirmation hierarchy to the Director approval
  panel. Reworked Finance batch entry into a white Estuary-style form with
  shared payment details, one reference row per voucher, a follow-up notice and
  a final confirmation footer.
- Updated both copy maps. Focused sidebar and Payment Voucher bulk TypeScript
  checks pass with zero errors.
- Added panel-scoped fallback table rules after the first live copy rendered
  raw browser table spacing. The established `.panel` and `.approvalPanel`
  classes now enforce column padding, minimum widths, borders and wrapping even
  when the newer table class mapping is stale; both stylesheets remain balanced.
- Replaced the plain Manager, Director and Finance bulk-route loading strings
  with the shared `PaymentPageState` presentation used by the other payment
  interfaces. Added the previously missing Director bulk route to the generated
  copy set and focused TypeScript configuration; the check passes.

# 2026-10-05 — Payment Voucher required marker

- Added a red required-field marker beside the PV date label. The marker is
  nested inside the label text so the form grid cannot place it on a separate
  row, and its dedicated CSS class resets the default italic `em` styling.
- Added the same reusable `required` prop to the bulk manual-entry `InputField`.
  The bulk PV date now displays the red marker and passes the requirement to
  the native date input without duplicating label markup.

# 2026-10-05 — Shared Payment Voucher account options

- Removed the bulk form's local 5100/5200/5300 account list and sourced the
  account dropdown from `PAYMENT_VOUCHER_ACCOUNT_OPTIONS` in the shared payment
  constants. Existing legacy rows are normalized to the shared default account
  so old draft values do not leave the select without a matching option.
- Removed the remaining local Division, Bank Name and Payment Method lists from
  the same bulk form. They now reuse `DIVISION_SELECT_OPTIONS`,
  `BANK_NAME_SELECT_OPTIONS` and `PAYMENT_METHOD_SELECT_OPTIONS` from the shared
  payment constants as the single source of truth.
- Extended the reusable bulk field controls with required markers. Required
  fields from PV date through Purpose now show the red asterisk; bank details
  show it when Bank Transfer is selected. Bank account number spans the full
  two-column form width, while Project Manager and documents remain optional.

# 2026-10-05 — Payment progress descriptions

- Replaced terse actor names and generic `Completed` captions in Invoice
  Payment, Claims, Travel Allowance and Petty Cash progress timelines with
  concise action descriptions. Steps now explain submission, review/approval,
  Director preview, Finance processing and closure while retaining available
  actor names, dates and payment references.
- Focused TypeScript checks for all four payment workflows pass with zero
  errors.

# 2026-10-05 — Claims Google Sheet wrapped-heading fix

- Fixed Claim Google Sheet retrieval incorrectly treating the wrapped
  `Link to e-invoice/receipts (All documents to be uploaded in Project GDrive)`
  template heading as a claim date. Imported rows must now contain a real date
  and claim content, while wrapped or displaced column headings are ignored.
- The Google Sheet and receipt URL safety rules are unchanged: the worksheet
  must be shareable for CSV retrieval, and populated receipt cells must contain
  a full HTTPS link. Focused Claims TypeScript validation passes with zero
  errors using the repository TypeScript compiler.
- Follow-up testing exposed a second merged-cell path in the optional
  form-level `DATE:` metadata: when its value is blank, Google CSV can place the
  Project GDrive receipt heading where the metadata reader expects the date.
  Optional metadata dates now fail safely to blank so the user can complete the
  request date in Estuary; actual expense-row dates remain strictly validated.
  The generated source and current live-project copy were both updated, and the
  focused Claims TypeScript check still passes.
- Fixed the subsequent Google Sheet submission failure in the live project:
  its Claims route schema was missing `receiptLink`, so Zod stripped the
  already-validated URL before repository validation. Restored the optional URL
  field to the live route schema. Also hardened metadata extraction so table
  headings such as `#` and `Division` cannot become the claimant or Contact
  value when merged metadata cells are blank. The focused Claims check passes;
  the live full-project check reaches only an unrelated pre-existing missing
  `use-director-signature` hook error.
- Updated the Claims PDF renderer so the e-invoice/receipt column prints the
  saved Google Drive URL for Sheet-imported claims. Manual claims continue to
  show their uploaded receipt filename, and missing evidence still renders as
  a dash. The generated copy and live-project builder were both updated; the
  focused Claims TypeScript check passes.

# 2026-10-05 — Claims non-blocking previews and PV badge spacing

- Changed new Claim submissions to route directly to Finance in
  `PENDING_FINANCE_PROCESSING`. Manager and Director approval-step assignments
  remain as independent informational previews and no longer control the main
  Claim state or Finance assignee.
- Manager/Director preview actions now record their own transition and
  completion timestamp without advancing or rejecting the Claim. The queues,
  confirmation screen, detail tracker, notifications, dashboard attention
  state and sidebar counts use those timestamps, with an `Informational` state
  matching the Payment Voucher preview pattern.
- Finance can process or return both the new direct state and Claims stranded
  in the two legacy review states. Recording either legacy preview normalizes
  the main state to Finance processing; no schema migration is required.
- Increased the Manager Payment Voucher preview table's minimum width, enabled
  horizontal overflow and added explicit Status/Preview cell spacing so the
  status and `Required` badges no longer touch.
- Focused Claims, dashboard, sidebar and Manager UI TypeScript checks pass with
  zero errors. All three changed CSS modules have balanced braces.

## 2026-10-08 — Claims download button sizing and hover

- Updated the live Claims records stylesheet at `C:\Users\hp\OneDrive\Documents\Estuary-main\src\features\payment-records\components\claims\claim-records.module.css`.
- Scoped the styling to `.resultActions > button` so only the Download forms action is changed; nested Grid/List controls remain untouched.
- Standardized the button to a compact 40px minimum height, 14px horizontal padding, 0.9rem text, no shadow, white/navy default styling, and dark-navy/white hover styling.

## 2026-10-08 — Claims grid aligned with Invoice Payments

- Updated `C:\Users\hp\OneDrive\Documents\Estuary-main\src\features\payment-records\components\claims\claim-records.module.css`.
- Tightened Claims card spacing and typography, changed the four summary tiles into one two-column information panel, and standardized the View record action to the Invoice Payments proportions.
- Restyled the shared Download forms control on the Claims page to use a compact 40px height and 0.875rem font, with a white/navy default state, dark-navy/white hover state, no shadow, and an accessible focus outline.
- Added a single-column responsive summary layout below 680px.

## 2026-10-08 — Corrected Claims records layout

- Removed the earlier broad Claims card override after it produced an oversized layout.
- Reworked the Claims records stylesheet to mirror Invoice Payments more closely: four overview stats across on desktop, an Invoice-style bordered filter panel and control sizing, two compact record cards per row, and one shared two-column detail panel within each record card.
- Preserved the compact white/navy Download forms button with dark-navy hover behavior.
- Added responsive transitions: two stat columns and three filter columns below 1180px, then single-column stats, filters, cards, and detail panels below 760px.

## 2026-10-08 — Manager/Director bulk preview for Petty Cash and Claims

- Added a shared PV-aligned bulk-preview workspace at `C:\Users\hp\OneDrive\Documents\Estuary-main\src\features\payment-request\components\bulk\request-bulk-preview.tsx` with supporting modal/table styles.
- Added four routes: Manager and Director bulk preview pages for both Petty Cash and Claims.
- Added Bulk preview buttons to all four existing queue headers.
- Reused the existing single-record Manager/Director mutations and notification helpers so bulk preview remains informational and preserves current workflow behavior.
- The workspace includes record selection, select-all, explicit detail review, reviewed-state gating, batch totals, confirmation, partial-failure handling, and PV-style summary/table/confirmation layouts.
- Verification passed: `corepack pnpm typecheck` and targeted ESLint for the new component, routes, and modified queues, with no warnings.
- The live source directory is not a Git repository, so Git diff/status checks are unavailable there.

## 2026-10-08 — Bulk-preview button placement and faster loading

- Moved Manager/Director Petty Cash and Claims Bulk preview links from beside the signed-in card into the left header content block below the description, matching the existing Payment Voucher pattern.
- Bulk links now appear only when pending preview records exist and use the same 44px navy action styling as PV.
- Added two-minute role/query-scoped in-memory list caches to the Petty Cash and Claims API clients. A bulk page opened from an already-loaded queue reuses the resolved list immediately instead of making a duplicate request.
- Successful Petty Cash actions and relevant Claims preview mutations invalidate their caches so completed previews do not remain stale when navigating back.
- Verification passed: `corepack pnpm typecheck` and targeted ESLint, with no warnings.

## 2026-10-08 — Bulk approval for Travel, Invoice, and Cash Advance

- Added a shared PV-aligned `RequestBulkApproval` workspace for Manager and Director Travel Allowance, Invoice Payment, and Cash Advance workflows.
- Added six routes under the existing Manager/Director queue paths and placed conditional `Bulk review and approve` links below each queue description using the Payment Voucher header pattern.
- Every selected record must be opened and explicitly marked reviewed before batch confirmation is enabled.
- Successful records use the existing single-record approval mutation and notification helper, advancing to the next workflow stage. Partial failures remain selected for retry while successful records are removed.
- Cash Advance bulk approval requires the signed-in user's saved signature and uses its signature ID for every approved record; Travel and Invoice do not query the signature API.
- Added role/query-scoped two-minute list caches to all three API clients for instant queue-to-bulk reuse, with invalidation after mutations.
- Verification passed: full `corepack pnpm typecheck` and targeted ESLint across the shared component, six routes, six queues, and three API clients, with no warnings.

## 2026-10-08 — Full-detail bulk approval modal

- Expanded the shared Travel Allowance, Invoice Payment, and Cash Advance bulk approval modal in the live project so `View details` shows the complete approval data rather than only a brief summary.
- Invoice details now include vendor, transfer, payment-portion, amount, e-invoice, purpose, remarks, and supporting-document information. Travel details include every travel line, dates, employee, project, reasons, allowances, totals, remarks, documents, and external sheet links. Cash Advance details include purpose, bank information, advance lines, signature progress, remarks, and documents.
- Kept the overlay at a moderate responsive width with an independently scrollable body, structured detail sections, mobile single-column layout, and a fixed confirmation footer.
- Opening a record does not advance it. The reviewer must use `Mark reviewed and close`; only after every selected record is reviewed and the final confirmation is checked does the existing batch approval advance records to their next workflow stage.
- Verification passed: full `corepack pnpm typecheck`, targeted component ESLint, and full-project `corepack pnpm lint`, all with zero errors or warnings.

## 2026-10-08 — Receipt-style approval review overlay

- Restyled the shared Travel Allowance, Invoice Payment, and Cash Advance bulk approval review overlay to match the Payment Voucher receipt/document presentation.
- Removed the repeated card treatment and duplicate top summary. The modal now uses one continuous white document, flat section dividers, aligned three-column label/value details, one bordered item table, and compact document rows.
- Updated the header to show the request type and reference number while retaining the moderate responsive modal dimensions, scrolling body, and mobile two-/one-column transitions.
- Preserved the approval safeguards: viewing alone does not advance a record; `Mark reviewed and close` records review completion, and the final confirmed batch action advances it to the next workflow stage.
- Verification passed: `corepack pnpm typecheck`, targeted component ESLint, and full-project `corepack pnpm lint`, with zero errors or warnings.

## 2026-10-08 — Organized receipt card and faster role-specific bulk loading

- Adjusted the shared approval overlay again to match the requested Payment Voucher presentation: the scroll area now has a light canvas with one padded, bordered receipt card inside it, roomier three-column detail spacing, section dividers, and responsive padding.
- Added explicit `ManagerRequestBulkApproval` and `DirectorRequestBulkApproval` route components and updated all six Travel Allowance, Invoice Payment, and Cash Advance bulk pages to use the appropriate role entry point.
- Added an `approvalOnly` list scope through the three client APIs, API routes, and Prisma repositories. Direct bulk-page visits now query only records assigned to that reviewer at the exact pending Manager/Director stage instead of loading and mapping the broader history first.
- Preserved fast queue-to-bulk navigation by seeding each pending-only two-minute cache from the already-loaded role queue; opening bulk approval from a queue normally requires no duplicate list request.
- Changed the Travel Allowance, Invoice Payment Director, and Cash Advance bulk action styles from inline-flex to block-level flex with fit-content width, ensuring the action sits below the header description.
- Verification passed: full `corepack pnpm typecheck` and full-project `corepack pnpm lint`, with zero errors or warnings.

## 2026-10-10 — Clean Finance confirmation and faster bulk navigation

- Reworked the shared Finance bulk-processing confirmation for Invoice Payment, Travel Allowance, Claims, Cash Advance, and Petty Cash into the compact Finance Confirmation layout: a single bordered panel, batch total, shared payment fields, progress summary, filter pills, a contained record table, and a clear confirmation footer.
- Kept request-specific behavior isolated: Invoice Payment uses review-only processing; Travel Allowance and Claims require per-record payment references; Petty Cash retains proof upload and payment completion; Cash Advance retains its reconciliation handoff rather than being marked complete.
- Added All, To review, and Missing reference views plus review/reference progress bars so Finance can find incomplete rows without changing the selected batch.
- Added route preloading to each Finance `Bulk process` entry point on initial render and user intent, reducing the wait before the bulk page appears while preserving the existing bounded processing batches.
- Scoped all new styles to the Finance bulk-processing module, including responsive field, table, and footer layouts, so the five source queue pages retain their own interfaces.
- Verification passed: targeted ESLint, full-project `corepack pnpm lint`, `corepack pnpm typecheck`, and all 15 Vitest tests, with zero errors or warnings.

## 2026-10-08 — Bulk document alignment and non-scrolling PV table

- Corrected supporting-document rows in the shared request bulk-approval modal. Each row now has a fixed icon, a flexible filename/metadata column, and a compact Download/Open action with smaller typography and ellipsis handling.
- Removed the purpose subtitle beneath the Payment Voucher number in Manager preview, Director approval, and Finance bulk-processing tables.
- Added PV-specific fit-to-width table classes rather than changing the generic bulk table used by other request types. The nine PV columns now use fixed proportional widths, smaller cell/header spacing and type, and a compact full-cell View details button.
- Disabled horizontal overflow for the scoped PV table wrappers while preserving full table width; long values truncate inside their assigned columns instead of expanding the table.
- Verification passed: full `corepack pnpm typecheck` and full-project `corepack pnpm lint`, with zero errors or warnings.

## 2026-10-08 — Compact Director PV review typography

- Reduced the Director bulk Payment Voucher record counter from 14px to 12px.
- Scaled the Payment Voucher review overlay typography to a more compact hierarchy: 24px modal title, 16px section headings, 11px labels, 13px values/summary text, 10px table headings, and 12px table cells.
- Tightened modal body gaps, section padding, purpose-summary spacing, breakdown-cell padding, and footer controls while preserving the existing three-column information layout and review workflow.
- Verification passed: full `corepack pnpm typecheck` and full-project `corepack pnpm lint`, with zero errors or warnings.

## 2026-10-08 — Claims bulk preview receipt layout

- Rebuilt the shared Claims/Petty Cash bulk preview modal body using the same receipt-card structure as Invoice Payment instead of the broken unstyled overview list.
- The modal header now presents the request type and right-aligned reference, followed by a bordered inner document with a six-field request overview, optional notes, and a dedicated expense-breakdown section.
- Restored clear alignment for requester, position, date, type/location, entry count, and total. The shared treatment also keeps Petty Cash previews consistent.
- Reduced modal title to 22px, list values to 13px through the existing detail grid, expense rows to 12px, table headings to 10px, and cell padding to 12px.
- Verification passed: full `corepack pnpm typecheck` and full-project `corepack pnpm lint`, with zero errors or warnings.

## 2026-10-08 — Full Claims/Petty Cash preview evidence

- Moved the shared bulk-preview `Mark reviewed and close` action to the right side of the modal footer.
- Expanded the Claims expense table to include row number, supplier/route, account category, division, receipt action, and the policy-derived line amount (including correct Mileage calculations).
- Expanded the Petty Cash expense table with account category, division, proof action, and amount.
- Added a dedicated `Receipts and supporting documents` section whenever evidence exists. Uploaded Claim receipts use the authorized document-preview endpoint with the current reviewer ID; external Claim receipt links and Petty Cash proof links open in a new tab.
- Reused the compact aligned document-row presentation with filename/type/size metadata for uploads and clear Open actions for external evidence.
- Verification passed: full `corepack pnpm typecheck` and full-project `corepack pnpm lint`, with zero errors or warnings.

## 2026-10-08 — Claim Type filter in bulk preview

- Added a Claims-only Claim Type dropdown to the shared bulk-preview toolbar with All, Expense, Internet/commute, Medical, Mileage, PD, and Tech choices sourced from the canonical `CLAIM_TYPES` list.
- The table and visible count update immediately for the selected type and show `matching of total` record counts; Petty Cash remains unchanged.
- `Select all` now operates on the currently visible filtered Claims while preserving selections made under other filters, and is disabled when the active filter has no matches.
- Added an explicit empty state when pending Claims exist but none match the chosen type, plus compact responsive filter styling.
- Verification passed: full `corepack pnpm typecheck` and full-project `corepack pnpm lint`, with zero errors or warnings.

## 2026-10-10 — Finance label and Claims toolbar alignment

- Kept the Finance `Payment date *` and `Finance remarks (optional)` annotations inline with their labels instead of allowing the annotation to occupy a separate grid row.
- Grouped the Claims type filter and visible record count at the right side of the bulk-selection toolbar with a deliberate 24px gap and a responsive full-width treatment on smaller screens.
- Verification passed: targeted ESLint and `corepack pnpm typecheck`, with zero errors or warnings.

## 2026-10-10 — Finance amount-column alignment

- Right-aligned the Finance confirmation table's Amount heading to the same grid edge as every currency value and explicitly stretched the amount cell within its assigned column.
- Verification passed: targeted ESLint with zero errors or warnings.

## 2026-10-10 — Consistent Manager/Director bulk review and confirmation

- Updated the shared Travel Allowance, Invoice Payment, and Cash Advance approval-review modal plus the Claims/Petty Cash preview modal with the Payment Voucher footer pattern: Previous and Next on the left, Close and Mark as reviewed on the right.
- Navigation follows the selected batch when the opened record is selected, otherwise it browses the current eligible/visible queue. Marking a record reviewed keeps the modal open so reviewers can continue to the next item; Close is now an independent action.
- Rebuilt Manager/Director request approval and preview confirmations as compact cards with a small heading, selected total, reviewed progress count, confirmation checkbox, and right-aligned action.
- Applied the same compact confirmation structure to Manager Payment Voucher previews and Director Payment Voucher approvals, while retaining signature enforcement, notifications, workflow transitions, and individual-rejection requirements.
- Added responsive stacking for the compact confirmation cards and two-button modal footer groups.
- Verification passed: targeted ESLint, full-project `corepack pnpm lint`, `corepack pnpm typecheck`, and all 15 Vitest tests.

## 2026-10-10 — Navy bulk actions and compact detail buttons

- Changed non-Finance bulk approval/preview confirmation actions from green to the established dark navy, with a darker navy hover state while retaining the existing disabled treatment.
- Reduced Payment Voucher bulk-table `View details` controls from full-column width to a compact 110px maximum, preserving right alignment and responsive containment.
- Verification passed: targeted ESLint with zero errors or warnings.

## 2026-10-10 — Payment Voucher Finance wireframes and review navigation

- Tightened the shared Finance request confirmation table so the Record and Amount columns are proportioned more closely while retaining a larger payment-reference field.
- Rebuilt Payment Voucher Finance confirmation for the supplied one-voucher and multi-voucher wireframes: compact header/total, shared date and remarks, structured voucher/reference/review table, multi-voucher All/To review/Missing reference filters, reviewed/reference progress bars, scrollable rows, and numbered after-processing steps.
- Review badges in the confirmation table now open the existing full Payment Voucher review overlay; that overlay already provides Previous, Next, Close, and Mark as reviewed controls.
- Added the same Previous, Next, Close, and Mark as reviewed footer to all Finance request review overlays. Navigation stays within the selected batch when appropriate and marking reviewed no longer closes the overlay.
- Preserved existing payment-date, unique-reference, review, confirmation, processing, and redirect requirements.
- Verification passed: targeted ESLint, full-project `corepack pnpm lint`, `corepack pnpm typecheck`, and all 15 Vitest tests.

## 2026-10-10 — PV master Google Sheet entry point

- Added an Official template callout to the bulk Payment Voucher Google Sheets flow. Its `Open PV template sheet` link opens the configured master Google Sheet in a new tab rather than downloading a spreadsheet.
- Separated the master-template action from the import action: users open the master, make and complete their own copy, share that copy for link viewing, then paste only the completed-copy URL into Estuary.
- Added `NEXT_PUBLIC_PAYMENT_VOUCHER_TEMPLATE_SHEET_URL` as the documented public configuration value. When it is absent, the interface shows a clear `PV template link not configured` state rather than opening an invalid destination.
- Added compact responsive callout styling and updated the page instructions to distinguish the master sheet from the completed import sheet.
- Verification passed: targeted ESLint and `corepack pnpm typecheck`, with zero errors or warnings.

## 2026-10-11 — Grouped expenditure category bars

- Changed the Director/Finance monthly completed-expenditure chart from one stacked total bar per month to six side-by-side bars: Payment Vouchers, Invoice Payments, Travel Allowances, Cash Advances, Petty Cash, and Claims.
- Rescaled the chart against the highest individual category value instead of the highest monthly total, making category-to-category differences easier to compare.
- Preserved the monthly total above each group, the existing legend colors, range filters, hover values, period total, empty state, and horizontal responsive scrolling.
- Increased each month group's minimum width to keep all six category bars legible.
- Verification passed: targeted ESLint and `corepack pnpm typecheck`, with zero errors or warnings.

## 2026-10-11 — Hybrid expenditure summary and stacked chart

- Superseded the grouped-bar experiment with the agreed hybrid analytics layout: six category summary cards above one stacked expenditure bar per month.
- Each card shows the selected period's completed total, code, label, and established color for Payment Vouchers, Invoice Payments, Travel Allowances, Cash Advances, Petty Cash, and Claims.
- Added a rounded five-tick RM axis to the monthly chart while retaining the total above each month, colored stacked composition, hover breakdowns, date-range controls, overall period total, empty state, and horizontal scrolling.
- Category cards respond from six columns on desktop to three on tablet and two on mobile.
- Verification passed: targeted ESLint and `corepack pnpm typecheck`, with zero errors or warnings.

## 2026-10-11 — Staff bulk recipient-signature follow-up

- Added a Staff-only `Bulk recipient signature follow-up` action beneath the Payment Voucher records description whenever the signed-in requester has vouchers in `AWAITING_RECIPIENT_SIGNATURE`.
- Added a dedicated bulk workspace that limits records to the original Staff submitter, supports selection and full-detail modal review, verifies recipient names and email addresses, and prepares unique secure recipient links without signing or advancing vouchers on a recipient's behalf.
- Prepared links are processed in bounded concurrent groups of four for smoother API performance. The resulting personalized email drafts remain explicit one-click actions because the current beta uses the user's email application rather than an automatic mail service.
- Added route prefetching plus a short-lived shared Payment Voucher cache so the bulk page can open from already loaded records instead of immediately repeating the same request.
- Verification passed: full-project `corepack pnpm lint`, `corepack pnpm typecheck`, and all 15 Vitest tests.

## 2026-10-11 — Faster bulk Payment Voucher creation and submission

- Changed Manual Entry and Google Sheets bulk draft creation from one-request-at-a-time processing to bounded groups of four, retaining database confirmation before presenting success.
- Changed bulk draft submission to the same bounded concurrency model with live `completed of total` button progress. Successful vouchers remain submitted, while only failed vouchers remain selected for a safe retry.
- Added partial-creation recovery: successful drafts are retained and failed source rows can be retried without recreating the successful vouchers.
- Added a five-second timeout per Google export attempt and a 30-second in-process CSV cache keyed by the worksheet URL, making repeated loads of the same sheet faster while keeping the cache brief.
- Verification passed: full-project `corepack pnpm lint`, `corepack pnpm typecheck`, and all 15 Vitest tests.

## 2026-10-11 — Invoice Payment requester roles

- Removed the Staff-only validation from Invoice Payment creation. Any signed-in Staff, Manager, Director or Finance account can now create an Invoice Payment request and is stored as its original requester.
- Reworded the form and review interface from `Staff name/requester` to the role-neutral `Requester name/Requester`.
- Updated returned-request correction access so the original requester can edit their Invoice Payment regardless of role, while preserving the original-requester identity check.
- Updated the repository error wording to match the role-neutral ownership rule; the existing Manager → Director → Finance workflow remains unchanged.
- Verification passed: full-project `corepack pnpm lint`, `corepack pnpm typecheck`, and all 15 Vitest tests.

## 2026-10-11 — Finance bulk-action placement and Invoice badge

- Moved bulk-action links onto their own line beneath the workspace description across Invoice Payment, Travel Allowance, Cash Advance, Petty Cash, and Claims queues, while preserving compact button width and responsive containment.
- Corrected the Finance sidebar badge for `PENDING_FINANCE_REVIEW`: this is a shared Finance-role queue and is intentionally not assigned to one individual Finance account, so its pending Invoice Payment count is now visible to every Finance user.
- Kept Manager and Director sidebar counts assignment-specific; request creation ownership remains independent from the current approval or processing stage.
- Verification passed: full-project `corepack pnpm lint`, `corepack pnpm typecheck`, and all 15 Vitest tests.

## 2026-10-12 — Invoice Payment record-table spacing

- Reserved dedicated widths for the Invoice Payment list's Status and Action columns so long badges such as `Pending Finance Verification` cannot overlap the `View record` button.
- Increased the spacing between those two columns while retaining the table's horizontal-scroll fallback for narrower screens.
- Full-project ESLint and the Vitest suite passed. The TypeScript source check was blocked by malformed, actively regenerated `.estuary-next/dev/types` output from the running Next.js development server; the failure was confined to generated route files and was unrelated to the CSS-only change.

## 2026-10-12 — Travel Allowance approval Grid/List views

- Added accessible Grid/List view toggles to the Manager, Director, and Finance Travel Allowance pending queues while retaining List as the default.
- Added one shared Travel Allowance card presentation for all three roles, following the Invoice Payment card layout: reference and status header, employee title, entry count, two-column request details, and a role-appropriate action button.
- Preserved each queue's existing filters, search/month controls, pagination, status rules, and role-specific destinations.
- Added responsive behavior that changes the two-column grid to one column and stacks card metadata on smaller screens.
- Verification passed: full-project ESLint, a source-only TypeScript check excluding malformed live-dev generated route files, and all 15 Vitest tests.

## 2026-10-12 — Official Google Sheet templates for TA, CA, and Claims

- Added a shared responsive `Official template` panel matching the Payment Voucher design to the Travel Allowance, Cash Advance, and Claim Google Sheet entry flows.
- Travel Allowance and Cash Advance each expose one configured master-sheet link; missing links show a clear unavailable state instead of opening an invalid destination.
- Claims use one compact Claim-template selector for Expense, Internet/Commute, Medical, Mileage, PD, and Tech. The selected type controls both the master-sheet link and the existing sheet validation, avoiding six competing buttons and template/type mismatches.
- Added documented environment keys: `NEXT_PUBLIC_TRAVEL_ALLOWANCE_TEMPLATE_SHEET_URL`, `NEXT_PUBLIC_CASH_ADVANCE_TEMPLATE_SHEET_URL`, and one `NEXT_PUBLIC_*_CLAIM_TEMPLATE_SHEET_URL` key per Claim type.
- Verification passed: full-project ESLint, a source-only TypeScript check excluding malformed live-dev generated route files, and all 15 Vitest tests.

## 2026-10-14 — Payment Request template-button sizing

- Reduced the shared Official Template action used by Travel Allowance, Cash Advance, and Claims to match the Payment Voucher template button: 42px minimum height, 16px horizontal padding, 8px corners, and a 12px semibold label.
- Preserved the existing full-width mobile behavior and the unavailable-link state.
- Verification passed: full-project ESLint.

## 2026-10-14 — Cash Advance requester roles

- Removed the Staff-only restriction from Cash Advance creation and resubmission. Any signed-in active organization member using a Staff, Manager, Director, or Finance account can now create a request and sign it with their own active saved signature.
- The database now validates the requester as an active organization member while continuing to validate the selected Manager and Director against their required approval roles.
- Updated the creation, review, record, queue, return-action, reconciliation, and PDF-facing wording from `Staff` to the role-neutral `Requester` where the value represents the original submitter.
- Updated the personal Cash Advance queue to load and retain requests owned by the signed-in user regardless of their role.
- The Manager → Director → Finance → requester reconciliation workflow remains unchanged.
- Verification passed: full-project ESLint, source-only TypeScript checking excluding live-dev generated route files, and all 18 Vitest tests.

## 2026-10-14 — Director Cash Advance routing and unrestricted amounts

- Director-created Cash Advances now hide the Manager approver field and require selection of a different Director; the signed-in Director is excluded from the available approving-Director options.
- The server derives the requester role from the active database membership instead of trusting browser input. Director requests are created directly in `PENDING_DIRECTOR_APPROVAL` with one active Director approval step and no Manager step; other requester roles retain Manager → Director approval.
- Applied the same conditional routing to returned-request resubmission, notifications, confirmation, record progress tracking, and PDF form descriptions.
- Removed the former RM300 minimum from domain validation, the form header, and the request breakdown. Cash Advances now accept any positive amount and impose no application-level maximum.
- Added Cash Advance policy tests covering small positive amounts, large amounts, and rejection of zero/negative values.
- Verification passed: full-project ESLint, source-only TypeScript checking excluding live-dev generated route files, and all 21 Vitest tests.

## 2026-10-14 — Director Cash Advance project-field width

- Made the Cash Advance Project Name selector span the full form width for Director requesters, filling the space left by the intentionally hidden Manager approver field.
- Applied the same conditional width to the Google Sheet completion fields and the `Other Project Name` input, while preserving the existing two-column layout for Staff, Manager, and Finance requesters.
- Verification passed: full-project ESLint.

## 2026-10-14 — Currency cents input consistency

- Added shared currency-input behavior that preserves an in-progress decimal point while typing, accepts up to two cent digits, and normalizes completed values to two decimal places on blur.
- Applied it to Payment Voucher manual and bulk entry, Invoice Payment totals/tax/other requested amounts, Petty Cash, Cash Advance request and reconciliation lines, Travel Allowance special allowances, and Claims amounts.
- Kept non-currency decimal fields such as Payment Voucher quantity and Claim mileage distance independent from the currency component.
- Existing Google Sheet parsers and persisted numeric values already supported cents, so no workflow, API, or database-format change was required.
- Verification passed: full-project ESLint, source-only TypeScript checking excluding live-dev generated route files, and all 21 Vitest tests.

## 2026-10-14 — Simplified single Payment Voucher lines

- Removed the Tax Code control and `+ Add line` action from the single Payment Voucher entry form; bulk Payment Voucher entry remains unchanged.
- Reduced the single-entry line layout to Account, Description, Quantity, Unit Price, and Total, and updated its review screen to use the same tax-free five-column breakdown.
- Single-entry submissions now explicitly persist `taxAmount: 0`; subtotal, total, and amount-in-words calculations no longer include tax.
- Preserved previously stored line rows when opening an amendment so older records are not silently discarded, while new single entries start with one line and cannot add more.
- Verification passed: full-project ESLint, source-only TypeScript checking excluding live-dev generated route files, and all 21 Vitest tests.

## 2026-10-14 — Shared division selectors for Petty Cash and reconciliation

- Changed the Petty Cash expense-line division selector to import `DIVISION_SELECT_OPTIONS` from the shared payment-options module instead of using its separate domain-level division list.
- Changed Cash Advance reconciliation expense divisions from free-text inputs to dropdowns backed by the same shared division options.
- Existing or Google-Sheet-imported division values that are not in the current shared list remain selectable as labelled saved values, preventing older data from disappearing during an edit.
- Verification passed: full-project ESLint, source-only TypeScript checking excluding live-dev generated route files, and all 21 Vitest tests.

## 2026-10-14 — Optional Invoice Payment supporting documents

- Removed the required badge and client-side attachment requirement from the Invoice Payment form; supporting documents are now clearly described as optional.
- Updated both Invoice Payment creation and returned-request resubmission validation to accept zero through five supporting documents.
- Kept the e-invoice link required and unchanged, since it is separate from the optional uploaded files.
- Added explicit empty-document messaging to the requester review and Manager, Director, and Finance review pages so optional requests do not display a blank section.
- Verification passed: full-project ESLint, source-only TypeScript checking excluding live-dev generated route files, and all 21 Vitest tests.

## 2026-10-14 — Manager-only Travel Allowance creation

- Restricted new and returned Travel Allowance submissions to Manager accounts. The form now consistently presents the signed-in Manager as the submitter and creates requests on behalf of Staff.
- Updated create and resubmit API validation to accept only the Manager requester role and require the submitting Manager as the Manager approver identity.
- Added database-level verification that the requester has an active Manager membership in the organization; Manager-created requests bypass the Manager approval step and proceed directly to the selected Director.
- Removed the Travel Allowance creation link from Staff, Director, and Finance sidebars. The Manager sidebar links to the dedicated Manager creation page, while Director approval and Finance processing links remain available.
- Restricted returned-request corrections to the original Manager requester; legacy Staff-created requests are no longer eligible for resubmission under the new rule.
- Verification passed: full-project ESLint, source-only TypeScript checking excluding live-dev generated route files, and all 21 Vitest tests.

## 2026-10-14 — Cash Advance manual-entry accounts

- Added a required Account dropdown to every Cash Advance manual-entry expense row, backed by the shared `PAYMENT_VOUCHER_ACCOUNT_OPTIONS` list used by Payment Voucher.
- Carried the chosen account into the requester review, request detail, stored request snapshot, generated Cash Advance request PDF, and the database submission line's GL-account relation.
- Kept the new request-line account field optional at the API/data-contract level so existing records and the current Google Sheet import remain compatible; the manual-entry form enforces selection before review and submission.
- Preserved any older saved account value that is no longer in the shared list so returned requests can still be edited safely.
- Verification passed: full-project ESLint, source-only TypeScript checking excluding live-dev generated route files, and all 21 Vitest tests.

## 2026-10-14 — Travel Allowance Google Sheet employee and amount review

- Preserved each matched employee name exactly as supplied in the Travel Allowance Google Sheet when converting retrieved rows into review lines, instead of replacing it with the submitting Manager's profile name.
- Changed the Google Sheet retrieval summary to show the distinct sheet employees and added a calculated Amount column using the configured meal rates plus the row's special allowance.
- Changed the requester review hero to show the sheet employee or employee list; the signed-in Manager remains separately identified under `Submitted by` so request ownership and beneficiary names are not confused.
- Verification passed: full-project ESLint, source-only TypeScript checking excluding live-dev generated route files, and all 21 Vitest tests.

## 2026-10-14 — Lenient Travel Allowance Google Sheet cells

- Reduced required Google Sheet headings and row values to the three identity/routing fields needed for a usable travel line: employee, travel date, and division/project.
- Blank reason, meals, special allowance, and special-allowance reason cells are now accepted during retrieval. Optional columns may also be omitted from the sheet.
- Google Sheet entries may contain a zero-value row, but the complete request must still have a total above RM0.00 before submission; manual entry retains its existing reason and special-reason requirements.
- Updated requester, Manager, Director, and Finance review tables to render a dash for an omitted reason, and relaxed create/resubmit API validation so imported blank reasons persist safely.
- Verification passed: full-project ESLint, source-only TypeScript checking excluding live-dev generated route files, and all 21 Vitest tests.

## 2026-10-15 — Cash Advance sheet leniency, reconciliation templates, and drafts

- Made the Cash Advance request-sheet parser ignore untouched template rows whose amount is `0.00`, preserve partially completed rows, and accept blank breakdown/purpose cells or zero-value companion rows as long as the complete request total is positive.
- Kept manual Cash Advance entry strict: Account, description, purpose, and a positive amount are still required for every manually entered row. Relaxed the shared API/domain contract only enough to preserve valid Google Sheet imports.
- Added a parser regression test covering blank descriptive cells and zero-value template rows. Cash Advance request review/detail screens display omitted descriptive values as a dash.
- Added Official Template panels to reconciliation for Cash Spent Appendix A and Participant Allowance. Direct-tab environment keys are `NEXT_PUBLIC_CASH_ADVANCE_APPENDIX_A_TEMPLATE_SHEET_URL` and `NEXT_PUBLIC_CASH_ADVANCE_PARTICIPANT_ALLOWANCE_TEMPLATE_SHEET_URL`; both fall back to `NEXT_PUBLIC_CASH_ADVANCE_TEMPLATE_SHEET_URL` when not configured.
- Added browser-local drafts for manually entered reconciliation values. Drafts restore on reopening, auto-save while editing, can be explicitly saved, and are removed after submission. Uploaded proof files are intentionally not stored in browser storage and must be selected again after reopening.
- Appendix A Google Sheet imports are not stored as drafts; manually changing the imported expense rows switches the reconciliation back to manual-draft behavior.
- Corrected the shared currency input's prop/draft synchronization to satisfy React's current lint rules without changing its two-decimal behavior.
- Verification passed: full-project ESLint, source-only TypeScript checking excluding live-dev generated route files, targeted reconciliation ESLint after the final cleanup, and all 23 Vitest tests.

## 2026-10-15 — Compact reconciliation template buttons

- Replaced the large Official Template cards in Cash Advance reconciliation with compact, medium-size outlined buttons placed beside the `Summary of Cash Advance Spent` retrieval heading and the `Participant Allowance` heading.
- The buttons are 40px high with content-width sizing, 15px horizontal padding, and responsive wrapping so they remain balanced without filling the card.
- Each button now uses only its dedicated environment URL: `NEXT_PUBLIC_CASH_ADVANCE_APPENDIX_A_TEMPLATE_SHEET_URL` or `NEXT_PUBLIC_CASH_ADVANCE_PARTICIPANT_ALLOWANCE_TEMPLATE_SHEET_URL`. An unconfigured button remains visible but disabled with a configuration hint.
- Verification passed: targeted ESLint for the changed reconciliation components and source-only TypeScript checking excluding live-dev generated route files.

## 2026-10-15 — Lenient receipt links and Google Drive chip references

- Updated the Cash Advance `Summary of Cash Advance Spent` importer and the Expense, PD, Internet/Commute, Medical, and Tech Claim importers to accept either a normal web URL or the displayed text exported from a Google Drive smart chip, such as a PDF filename.
- Removed the Claims API's URL-only validation for imported receipt references so chip labels can be stored without being rejected during submission.
- Kept valid web references clickable. Non-URL smart-chip labels are rendered as plain document-reference text instead of being placed in an unsafe or broken link.
- Added regression coverage for all six requested import paths, including a normal Google Drive URL compatibility case.
- Verification passed: targeted ESLint, TypeScript checking with incremental output disabled, and all 7 targeted Vitest cases.

## 2026-10-15 — Google-style document reference chips

- Added a reusable rounded grey document-reference chip with a compact file icon and ellipsized filename, matching the Google Sheets file-chip presentation.
- Applied it to imported Claim document references in the sheet preview, editable Claim table, and shared review pages for Expense, PD, Internet/Commute, Medical, and Tech claims.
- Applied the same chip to Cash Advance reconciliation review and saved reconciliation detail tables, including uploaded receipt filenames.
- Valid HTTP/HTTPS document references remain clickable in a new tab; filename-only values exported from Google Drive smart chips remain non-clickable text to avoid unsafe or broken navigation.
- Verification passed: targeted ESLint, TypeScript checking with incremental output disabled, and all 7 targeted Google Sheet import tests.

## 2026-10-15 — Clickable Google Sheets file-chip receipts

- Extended the shared payment-request Google Sheet endpoint with optional Google Sheets API enrichment. When `GOOGLE_SHEETS_API_KEY` is configured, it reads `chipRuns.richLinkProperties.uri`, cell hyperlinks, and rich-text links from the selected worksheet tab.
- Claim imports now pair the file chip's visible filename with its underlying Drive URL. Expense, PD, Internet/Commute, Medical, and Tech Claim record pages display the filename in the grey chip and open the actual proof document when clicked.
- Normal URL cells remain clickable. Filename-only fallback imports remain safely non-clickable because CSV exports do not contain enough information to reconstruct the original Drive URL.
- Added the new server-only environment requirement to the live app README. The Google Sheets API must be enabled for the key's Cloud project, and imported sheets must remain viewable to anyone with the link.
- The API key is sent to Google from the server through the `x-goog-api-key` header and is never exposed through a `NEXT_PUBLIC_` variable or Google request URL.
- Verification passed: targeted ESLint, TypeScript checking with incremental output disabled, and all 7 Claim smart-chip parser tests.

## 2026-10-15 — Payment Voucher Finance route audit and automatic references

- Audited the five Payment Voucher Finance mutation endpoints: start processing, save payment information, complete, mark inactive, and return for a new signature. Live route probes reached every handler and returned each route's structured not-found response for a deliberately missing voucher, confirming registration.
- The generic 404 shown in the screenshot is consistent with a stale Next.js development route manifest rather than the current route source; restart the already-running dev server after adding or changing route folders.
- Payment references now default to the PV number in both the single Finance panel and Payment Voucher bulk processing. The fields are visible but read-only, including a one-voucher bulk selection.
- The payment-information API no longer requires a client-supplied reference. The database operation derives `paid_reference` from the stored `submission_number`, ensuring single, bulk, and older clients all persist the PV number consistently.
- Added shared reference logic and unit coverage for unsaved and existing vouchers.
- Verification passed: targeted ESLint with no warnings, TypeScript checking with incremental output disabled, 2 reference tests, and live registration probes for all five Finance routes.

## 2026-10-15 — PV-number recipient references

- Changed the Payment Voucher recipient reference to use the generated PV number, matching the automatic Finance payment reference.
- New vouchers store the PV number in their snapshot recipient reference, and returned-voucher resubmission reuses the existing PV number rather than accepting or generating a separate `REC-…` value.
- Record mapping derives the displayed recipient reference directly from `submission_number`, so existing vouchers immediately show `PV-…` instead of legacy `REC-…` values without a database migration.
- Verification passed: targeted ESLint, TypeScript checking with incremental output disabled, and all 3 Payment Voucher reference tests.

## 2026-10-15 — Cash Advance account fallback, bank selector, and compact review

- Removed the Cash Advance submission failure for shared account codes that have not yet been seeded into an organization's `GlAccount` rows. The selected account code remains preserved in the request snapshot, while the optional database relation is populated whenever a matching ledger account exists.
- Applied the same behavior to new requests and returned-request resubmissions; no database migration was required because `SubmissionLine.gl_account_id` is already nullable.
- Replaced both Cash Advance Bank Name text fields with dropdowns backed by the shared `BANK_NAME_SELECT_OPTIONS` list. Previously saved or sheet-imported bank values outside the current shared list remain visible during correction editing.
- Rebuilt the requester preview as a compact receipt-style card matching the supplied reference: embedded title and total, separate request and approval rows, payment-account summary, condensed expense table, and bottom total bar. Director requests now use Director-specific submit copy instead of referring to a Manager.
- Verification passed: targeted ESLint, TypeScript checking with incremental output disabled, and all 6 targeted Cash Advance tests.

## 2026-10-15 — Non-blocking Manager preview for Cash Advance

- Changed new and corrected Cash Advance requests to enter `PENDING_DIRECTOR_APPROVAL` immediately with the selected Director as the active assignee. Manager is no longer an approval or signature gate.
- Kept the assigned Manager on Staff and Manager requests as an informational viewer. The Manager can open the request and optionally record a preview without signing, approving, returning, or delaying Director action.
- Reworked the Manager Cash Advance queue and single/bulk interfaces around `Available to preview` and `Previewed` states. Bulk Manager preview no longer requires a saved signature.
- Added a `MANAGER_PREVIEW` transition and `managerPreviewedAt` record field. The existing Manager preview endpoint now records that informational event; legacy `APPROVE_BY_MANAGER` data remains readable as a completed preview.
- Added compatibility handling for older requests still stored in `PENDING_MANAGER_APPROVAL`: they are presented as Director-ready, the assigned Director can approve or return them directly, and a later Manager preview also releases the legacy database state.
- Updated confirmation, tracking, Director queue copy, and notifications. The workflow UI now shows `Manager Preview` with an `Informational` pill while Director Review is active immediately.
- Added routing regression tests confirming all submissions start with the Director and legacy Manager-blocked records are exposed as Director-ready. Verification passed: targeted ESLint, TypeScript checking with incremental output disabled, and all 8 targeted Cash Advance tests.

## 2026-10-15 — Invoice and Travel Finance processing routes and automatic references

- Audited the Invoice Payment and Travel Allowance Finance completion paths from both the single-record screens and shared bulk-processing screen through their `finance-complete` API routes and database operations.
- Standardized the clients so single and bulk processing send the same Finance identity and payment-date data to the same registered dynamic routes.
- Invoice Payment now records `paid_at` and `paid_reference` in `InvoicePaymentDetail`; those fields are exposed as `financePaymentDate` and `financePaymentReference` on the record and shown after completion.
- Both Invoice Payment and Travel Allowance payment references are now derived server-side from the stored request number. Invoice references use the `IV…` request number and Travel Allowance references use the `TA…` request number; client-supplied text cannot override them.
- Added read-only automatic reference fields to both single Finance screens and the bulk payment table. Invoice bulk processing now includes the same payment-date and reference review used by Travel Allowance.
- Bulk failures now include the first real API error message alongside the retry count instead of only reporting that a record needs attention.
- Added shared reference regression coverage for Invoice and Travel request numbers. Verification passed: targeted ESLint, TypeScript checking with incremental output disabled, and all 38 project tests.

## 2026-10-15 — Monthly Travel Allowance request numbers

- Standardized new Travel Allowance request numbers as `TAyy-MM-NN`; for example, the first September 2026 request is `TA26-09-01`.
- The sequence remains organization-specific and resets by calendar month through the existing `DocumentSequence` key. Sequence values use at least two digits.
- Finance payment references continue to copy the stored Travel Allowance request number, so new requests use the same `TAyy-MM-NN` value for both identifiers.
- Extracted the formatter into a shared domain helper and added regression examples for September and October.
- Verification passed: 4 targeted Vitest tests, targeted ESLint, and TypeScript checking with incremental output disabled.

## 2026-10-15 — Tech Claim amount tiers and required Manager approval

- Replaced the user-controlled extended Tech allowance choice with amount-driven policy logic shared by manual entry and Google Sheet submissions.
- Tech Claims up to RM500.00 use the standard allowance. Staff Tech Claims from RM500.01 through RM1,000.00 automatically use the extended allowance, require Manager approval before Finance, and retain the existing three-year lock.
- Tech Claims above RM1,000.00 remain blocked because RM1,000.00 is the documented policy ceiling; a higher exception path must be defined separately before amounts such as RM1,500.00 or RM2,500.00 can be accepted.
- Google Sheet review now displays the Manager-approval requirement or the over-limit error before submission. Manual entry shows the same dynamic policy result.
- Finance single and bulk processing exclude extended staff Tech Claims until Manager approval. The server also enforces the block independently of the interface.
- Updated Manager review, workflow, confirmation and notification copy to distinguish required approval from informational previews.
- Verification passed: all 16 Vitest files / 44 tests, targeted ESLint, and TypeScript checking with incremental output disabled.

## 2026-10-15 — Automatic Cash Advance and Petty Cash payment references

- Cash Advance and Petty Cash Finance payment references now automatically copy their stored request number, matching Payment Voucher, Invoice Payment, and Travel Allowance behavior.
- Single Finance screens show the automatic value as read-only. Bulk Finance processing does the same and no longer asks Finance to type separate references for these request types.
- Both database operations derive the reference server-side, so an older or modified client cannot override it.
- Existing paid/verified Cash Advance and Petty Cash records display the request number as their reference without a database migration.
- Petty Cash still requires its payment proof; only the reference entry was automated.
- Verification passed: all 16 Vitest files / 46 tests, targeted ESLint, and TypeScript checking with incremental output disabled.

## 2026-10-15 — Cash Advance bulk confirmation spacing

- Added matching bottom spacing to the Cash Advance workflow notice so it no longer touches the confirmation footer in Finance bulk processing.

## 2026-10-16 — Payment Records loading consistency

- Payment Records and My Requests now track loading per payment category, preventing Cash Advance and other cards from briefly showing false zero counts while their API calls are still pending.
- Loading record totals use the same subtle animated placeholder across Payment Voucher, Invoice, Claim, Cash Advance, Travel Allowance, and Petty Cash cards.
- The Cash Advance records loader now uses the shared payment-page state and returns to the correct Payment Records or My Requests scope.

## 2026-10-16 — Automatic Claim payment references

- Claim Finance processing now uses the stored Claim number as the payment reference for both single-record and bulk processing, matching Payment Voucher and Invoice Payment behavior.
- Finance sees the automatic Claim reference in a read-only field and no longer types a separate transaction reference.
- The database derives the reference from `submission_number` and ignores any client-supplied reference, ensuring the saved payment reference always matches the Claim number.
- The Claim Finance API now requires only the Finance user and payment date; the reference is generated internally.
- Verification passed: targeted ESLint and TypeScript checking with incremental output disabled.

## 2026-10-16 — Cash Advance Finance loading screen

- Replaced the plain blue `Loading Cash Advance…` notice on the Finance payment-processing detail page with the shared centered payment-page loading state used by the other payment workflows.
- Initial-load failures now use the same full-page state and include a direct return link to the Finance Cash Advance queue.
- Verification passed: targeted ESLint and TypeScript checking with incremental output disabled.

## 2026-10-16 — Finance Claim table sizing

- Increased the minimum width of the Finance/Director Claim list table and reserved practical widths for Claimant, Role, Claim Type, and Status columns.
- Role values such as Manager and Director no longer wrap into narrow letter stacks; smaller viewports retain horizontal scrolling instead of compressing the columns.
- Verification passed: targeted ESLint and TypeScript checking with incremental output disabled.

## 2026-10-16 — Consistent payment-record Grid/List control

- Added one shared compact segmented Grid/List control matching the approved design: View label, grid/list icons, rounded border, and dark navy active selection.
- Applied it consistently to Payment Voucher, Invoice Payment, Claim, Cash Advance, Travel Allowance, and Petty Cash record pages, including My Requests scope.
- The shared control includes pressed-state semantics and a visible keyboard focus treatment.
- Verification passed: targeted ESLint and TypeScript checking with incremental output disabled.

## 2026-10-16 — Consistent Approval and Processing Grid/List controls

- Extended the shared compact Grid/List segmented control beyond Payment Records into the approval and processing workspaces.
- Standardized Payment Voucher Approval/Finance/Manager queues plus Claim, Travel Allowance, Invoice Payment, Petty Cash, and Cash Advance Manager/Director/Finance queues.
- Removed the remaining unbordered two-button variants so these role-based screens now use the same View label, enclosing border, icons, and navy active state.
- Verification passed: targeted ESLint across all affected queues and TypeScript checking with incremental output disabled.

## 2026-10-16 — Compact Grid/List control sizing

- Reduced the shared Grid/List control height, internal padding, label spacing, font size, and button radius so it remains consistent but occupies less toolbar space across records, approvals, and processing pages.

## 2026-10-16 — Claim table amount width

- Claim approval and Finance/Director processing tables now give the amount column a 120px minimum width and prevent currency values from wrapping.
- Large MYR amounts remain on one line instead of splitting the decimal digits onto a second line.
- Verification passed: targeted ESLint and TypeScript checking with incremental output disabled.

## 2026-10-17 — Public Google Sheet receipt smart-chip links

- The shared Google Sheet endpoint now attempts to recover hyperlinks exposed by a publicly viewable sheet's HTML view, without requiring a Google API key; a configured Sheets API key remains the more reliable fallback for native chip metadata.
- Cash Advance Appendix A retrieval now consumes rich-link metadata instead of discarding it, stores the Drive URL plus the original PDF label, and renders the receipt as a clickable grey document chip in reconciliation review and records.
- Plain URLs continue to work unchanged. If Google exposes only a chip label and no hyperlink, Estuary preserves the label as a non-clickable document chip.
- Added parser regression coverage for resolving a smart-chip label to its Drive URL. Targeted ESLint and TypeScript checking passed; the targeted Vitest command could not load `vitest.config.ts` because the managed Windows sandbox denied traversal outside the live project directory.

## 2026-10-17 — Cash Advance Google Sheet request cleanup

- Tightened the Cash Advance Tab 1 parser so only positive expense rows containing Breakdown or Purpose are imported; TOTALS, signatures, bank metadata, and `For Finance Use Only / Verified by / Date` rows are excluded.
- Removed the cross-row metadata fallback that could incorrectly populate Contact or bank fields from unrelated cells. A blank sheet date is accepted because routing supplies the request date afterward.
- Simplified the retrieved preview to Breakdown request, Purpose, and Amount, with a separate calculated total below the table.
- Reworked routing into two columns: Manager and Director are side by side, Project occupies a full row, the duplicated Purpose field was removed, and extracted Account Holder, Bank Name, and Account Number remain available for confirmation.
- Added regression coverage for the problematic totals/Finance rows, blank date, and bank metadata. Targeted ESLint and TypeScript checking passed.

## 2026-10-17 — Claim purchase-date policy and Sheet total

- Applied one shared purchase-date policy to manual and Google Sheet claims, including server-side validation: Expense, Medical, PD, Tech, and Mileage claims accept submissions through day 30 and reject day 31 onward.
- Internet/Commute claims now require the purchase or bill date and claim date to be in the same calendar month.
- Google Sheet parsing now accepts day/month values without a year, such as `20/9`, using the current year rather than rejecting the row.
- Added a calculated `Total amount requested` summary below the retrieved Google Sheet claim table.
- Targeted ESLint and TypeScript checking passed. Focused Vitest coverage was added, but the managed Windows sandbox could not load `vitest.config.ts` because parent-directory traversal was denied.

## 2026-10-17 — Travel Allowance Sheet date and overall total

- Travel Allowance Google Sheet imports now explicitly accept day-month dates without a year, such as `19-Jan`.
- The parser uses the request date's year when available, so a 2026 request produces `2026-01-19`; otherwise it uses the current year.
- Added an `Overall total amount` summary below the retrieved Travel Allowance entries table.
- Added focused parser coverage for both request-year and current-year fallback behavior. Targeted ESLint and TypeScript checking passed; Vitest remained blocked by the managed Windows sandbox when loading `vitest.config.ts`.

## 2026-10-18 — ARUS payment-type dashboard colors

- Applied the requested ARUS payment-type palette throughout the dashboard action cards, portfolio code badges and action-drawer header: Payment Voucher `#07456b`, Invoice Payment `#0c6f50`, Travel Allowance `#f29221`, Cash Advance `#db224a`, Claims `#000000`, and Petty Cash `#ffffff`.
- Petty Cash uses a dark outline and text so its white marker remains visible on white cards. Action cards use compact colored markers; portfolio and drawer codes use solid branded badges.
- Full-project ESLint and TypeScript checking passed.

## 2026-10-18 — Dashboard action-drawer direct routing

- Corrected dashboard action-drawer record links so role-owned tasks open directly in the appropriate Manager/Director approval or Finance processing page instead of detouring through Payment Records.
- Payment Records remains the destination only for requester-owned work such as drafts, corrections, confirmations, signed-PV uploads and reconciliation. This also handles Finance/Manager/Director users who submitted their own request without overriding their separate role action routes.
- Full-project ESLint and TypeScript checking passed.

## 2026-10-18 — Dashboard drawer status colors and action-card sizing

- Changed dashboard action-drawer status badges from a single amber treatment to semantic colors shared with dashboard statuses: red for rejected/returned, amber for pending action, blue for active progress, green for completed, and grey for neutral states.
- Increased each payment-type action card to a 68px minimum height with more vertical spacing so the six-card action row is easier to scan and click.
- Full-project ESLint and TypeScript checking passed.

## 2026-10-18 — Role-accurate dashboard action panel and drawer

- Implemented the approved Option C dashboard hierarchy with a prominent `Need your action` panel, payment-type action buttons, compact role-specific KPIs, and the existing payment portfolio below.
- Added a right-side action drawer. It shows up to ten oldest pending records for the selected payment type, links each record to its correct action/detail page, supports backdrop and Escape dismissal, and includes a role-aware `View all` queue link. It becomes full-width on mobile.
- Staff wording focuses on personal submissions, progress, completion, corrections, confirmations and reconciliation. Manager wording focuses on assigned review/preview work; Director wording focuses on approvals and exceptions; Finance wording focuses on verification, payment processing and final reconciliation.
- Tightened dashboard action eligibility using requester ownership, current assignee, approval membership and recorded previews. `RECONCILED` now counts as completed, and requester-owned Petty Cash actions route to Payment Records even when the requester is a Manager, Director or Finance user.
- Full-project ESLint and TypeScript checking passed.

## 2026-10-18 — Cash Advance Manager and Director loading interface

- Replaced the full-width `Loading Cash Advance…` notice in Manager and Director detail pages with the shared centered `PaymentPageState` used by Invoice and Travel.
- Both roles now show `Loading request`, `Reading the Cash Advance details…`, and a role-correct `Back to Cash Advances` link. Initial-load errors use the same consistent presentation.
- Full-project ESLint and TypeScript checking passed.

## 2026-10-17 — Dashboard redesign reverted

- Restored the original dashboard interface with four summary cards: Visible records, Need your action, In progress, and Completed.
- Removed the temporary prominent action row and five role-specific KPI layout at the user's request. Payment portfolio, Director/Finance expenditure analytics, and recent activity remain in their original positions.
- This reversal is limited to the dashboard redesign; the earlier requester action-count, Petty Cash, receipt-preview, Director queue, and pagination fixes remain in place.

## 2026-10-17 — Requester action-count refresh

- Added requester-owned Petty Cash reconciliation to the Payment Records attention total and Petty Cash type-card badge. A paid request in `PENDING_RECONCILIATION` counts as one action for its original requester and stops counting after submission to Finance.
- Kept action counting record-based so overlapping requester and role conditions do not duplicate the My Requests badge.
- Made sidebar action counts refresh on navigation, window focus, a shared action-change event, and a 15-second fallback interval. Petty Cash reconciliation submission emits the event immediately.
- Full-project ESLint and TypeScript checking passed.

## 2026-10-17 — Petty Cash reconciliation preview and shared pagination repair

- Added spacing between Petty Cash action-success banners and the detail card.
- Replaced Finance reconciliation receipt URLs with document cards that open PDFs and images in an in-page preview modal without navigating or refreshing.
- Rebuilt the Director Petty Cash queue to match the Manager workspace with summary cards, search, pending/approved/all filters, Grid/List views, and shared pagination.
- Fixed the shared pagination hook so render-created filtered arrays no longer reset the current page immediately after Next is clicked. The default page size is now 10 records across Payment Voucher and payment-request queues using this shared control.
- Full-project ESLint and TypeScript checking passed.

## 2026-10-19 — ARUS payment-context detail indicator

- Added a compact route-aware payment-type indicator beneath the beta header on payment detail, correction and review routes.
- Indicators use the agreed ARUS palette for Payment Voucher, Invoice Payment, Travel Allowance, Cash Advance and Claims. Petty Cash remains white with a navy outline and marker for visibility.
- The indicator is intentionally isolated from semantic workflow statuses and does not recolor the rest of the page.
- Focused ESLint and full TypeScript checking passed.

## 2026-10-19 — Medical and PD annual entitlement enforcement

- Changed PD from a standalone RM500-per-claim ceiling to a cumulative RM500-per-employee calendar-year entitlement, parallel to Medical.
- Added employee joining-month proration for both Medical and PD; the joining month is included in the eligible-month calculation.
- Claim policy context now returns separate annual entitlements, used amounts and remaining balances. Draft, rejected and voided records are excluded by the repository query.
- Updated the Claim form policy bar to show used, prorated entitlement and remaining balance for both types.
- Submission is revalidated inside the database transaction using the same context, preventing form-only bypasses.
- Focused Claims policy tests passed (8/8); focused ESLint and full TypeScript checking passed.

## 2026-10-18 — Administration modal checkbox spacing

- Standardized checkbox sizing, alignment and label spacing across Programme, Accounting Code, Employee and Claim Entitlement modal overlays.

## 2026-10-18 — Administration typography and entitlement-table consistency

- Reduced typography and vertical spacing across the Administration header, tabs, notice, filters, directory headings, policy cards, tables and modal headings.
- Aligned the Claim entitlements employee table with the other Administration directories and added the same record-count footer treatment.
- Focused ESLint and full TypeScript checking passed.

## 2026-10-18 — Administration table and control refinement

- Removed the temporary New badges from the Employees and Claim entitlements tabs.
- Reduced the Administration directory primary-button and row-action sizing.
- Restyled Administration tables to match the Payment Voucher table system with an inset rounded wrapper, fixed layout, PV header typography, compact cell spacing, wrapping content and row hover feedback.
- Focused ESLint and full TypeScript checking passed.

## 2026-10-18 — Administration prototype alignment and claim entitlements

- Reworked Administration to match the approved directory prototype: full-width data tables, text-only search fields, status/role/manager filters, ten-row pagination and centered modal overlays for all Add/Edit actions.
- Added an Employees directory with role, programme, joining date and active status. Joining date supplies the source data required for employee-based claim proration.
- Added a Claim entitlements tab showing Medical and PD annual allowances (RM500 each by default), a proration setting, the proration rule, and each active employee's calculated annual entitlement.
- Administration data remains browser-local in the beta. Claim-policy storage and calculations are represented in the admin workspace; production enforcement still requires database-backed policy APIs and authenticated employee records.
- Focused ESLint and full TypeScript checking passed.

## 2026-10-18 — Director Administration workspace

- Added a restricted Administration workspace visible only in the Director sidebar for the current beta identity model. Direct navigation also checks the signed-in role and shows an access-required state to other users.
- Added programme CRUD with active/inactive state and Manager assignment, plus accounting-code CRUD with descriptions and active/inactive state.
- Connected active administrator-managed accounting codes to single and bulk Payment Vouchers, Claims, Cash Advance requests and Cash Advance reconciliation. Inactive codes are excluded from new selections while previously saved values remain intact.
- The beta implementation persists administration settings in browser storage. The access helper is intentionally isolated so the future Admin and IT roles can move to a dedicated `ADMIN_ACCESS` permission and database-backed API without redesigning the page.
- Focused ESLint and full TypeScript checking passed.

## 2026-10-18 — Expenditure graph ARUS colors

- Updated the dashboard expenditure legend and stacked monthly graph to use the same ARUS payment-type palette as the dashboard, Payment Records and My Requests.
- Petty Cash uses white with a dark inset outline so its legend marker and chart segments remain visible against light backgrounds.
- Dashboard ESLint and full TypeScript checking passed.

## 2026-10-18 — Payment Records ARUS category colors

- Extended the ARUS payment-type palette to the shared category cards used by both Payment Records and My Requests.
- Payment Voucher, Invoice Payment, Travel Allowance, Cash Advance and Claims use their assigned solid colors; Petty Cash remains white with a dark outline and text for contrast.
- Full-project ESLint passed; TypeScript checking completed without reporting an error.

## 2026-10-22 — Standardized Payment Records statuses

- Updated Payment Records for Invoice Payment, Travel Allowance, Cash Advance, Claims and Petty Cash to use the shared standardized customer-facing status wording.
- Updated both the Status filter options and visible list/grid badges. Invoice Payment and Travel Allowance detail badges also import the shared mapper; Cash Advance, Claims and Petty Cash details already reuse standardized shared workflow/badge components.
- Preserved all internal status enums, role routing, Cash Advance reconciliation behavior and existing rejection-reason fields. Payment Voucher remains unchanged.
- Added the seven Payment Records copy destinations to `generated/STANDARD_PAYMENT_STATUS_COPY_FILES.md`.
- Replaced payment-type-specific status-filter options with one shared eight-stage option list. Record filtering now compares each internal enum through `matchesStandardPaymentStatus`, so every Payment Records page offers Draft, Submitted, both approval stages, rejection, Finance verification, processed payment and transaction-proof upload consistently.
- Restored `Pending Reconciliation` as a separate shared display/filter status for Cash Advance and Petty Cash. Both requester and Finance reconciliation-pending enums map to it; only `RECONCILED`, `COMPLETED` and `PAID` map to `Payment is processed`.
- Google Sheet entry does not own a separate workflow status: Claims, Travel Allowance and Cash Advance sheet data is submitted through the same request APIs as manual entry, so the resulting records automatically use the shared status mapper. No status is read from or trusted from the external sheet.
- Right-aligned the Amount table header with its right-aligned currency values across Invoice Payment, Travel Allowance, Cash Advance, Claims and Petty Cash Payment Records.

## 2026-10-22 — Invoice form purpose placement

- Removed the visible Request title field from the Staff Invoice Payment form.
- Moved Purpose of payment into the Invoice Details section as its first full-width field.
- Preserved compatibility with the existing required `title` storage field by submitting the trimmed purpose as the internal title; no database or API migration is required.
- Removed the duplicate title/purpose presentation from the pre-submission review hero so the purpose is displayed once.
- Refined the placement after feedback: Purpose of payment now appears below the complete Transfer Type and Payment Portion choice area, with a 24px separation.
- Removed the Tax Code column and tax controls from Payment Amount, reduced the table to Currency, Invoice Total and Amount Requested, and removed the Tax/SST line from the Staff review. The existing API-compatible `taxAmount` is submitted as `0`.
- Made Supporting Documents optional end to end: replaced the Required badge with an Optional badge, removed the client-side non-empty validation, and removed `.min(1)` from both the Invoice Payment create and resubmit API schemas. The five-file maximum remains enforced.

## 2026-10-21 — Reusable action-queue filter implementation

- Added a copy-ready shared filter card and generic filtering hook for the Manager, Director and Finance Invoice Payment, Cash Advance, Travel Allowance, Claims and Petty Cash queues.
- The shared implementation supports search, workflow status, updated month, exact updated date, updated-date sorting, amount sorting and clearing all filters.
- Added `generated/ACTION_QUEUE_FILTER_IMPLEMENTATION.md` with the queue wiring pattern and payment-specific labels. This is a copy guide; the generated scaffold is not independently deployable and the fifteen live queues are not claimed as already wired.
- Added the shared TypeScript files to the focused verification project.
- Wired the shared card into all generated Manager, Director and Finance Invoice Payment and Travel Allowance queues, replacing their duplicate search/status controls and filtering before pagination. Cash Advance and Petty Cash retain their older queue controls pending their separate queue-structure conversion.
- Preserved the Invoice Payment Grid/List selector as a compact, right-aligned `View | Grid | List` control with a navy active state after the filter-card conversion.
- Moved that selector inside the Invoice Payment records header for Manager, Director and Finance so it cannot fall into a separate left-aligned toolbar row; the header now keeps the prototype's title-left/control-right layout.
- Added final high-specificity Invoice queue styles that join `View`, `Grid` and `List` inside one outlined capsule and force the selected view to navy/white, preventing legacy toolbar rules from visually separating the controls.
- Removed the separate rounded border/background around the Invoice Payment records heading for Manager, Director and Finance while preserving the joined `View | Grid | List` control unchanged.
- Rebuilt the generated Manager, Director and Finance Travel Allowance queues from the user's current Grid/List-enabled source files. Added the shared action filter card while preserving `PaymentViewToggle`, `TravelAllowanceQueueCard`, bulk-action links and role-specific loading behavior; removed only the duplicate inline search/status tabs. Focused TypeScript and ESLint checks passed.
- Positioned the existing Travel Allowance `PaymentViewToggle` inside each records header so it stays right-aligned and visually unchanged, and removed the records heading's separate rounded border to match the Invoice queue treatment.
- Styled the Travel Allowance Manager/Director bulk review link and Finance bulk-process link as accessible navy action buttons, including hover, keyboard-focus and responsive full-width states.
- Rebuilt the generated Manager, Director and Finance Petty Cash queues from the user's current Grid/List-enabled files. Added the shared action filter card, preserved `PaymentViewToggle`, bulk actions and pagination, moved the view selector into each records header, added spacing above the records panel and removed the heading's nested rounded border.
- Rebuilt the generated Manager, Director and Finance Cash Advance queues from the user's current Grid/List-enabled files. Added the shared action filter card and removed only the duplicate search/status controls. Preserved the existing `PaymentViewToggle`, bulk links, cards, tables, pagination and workflow logic. Replaced the generated Cash Advance CSS with the user's current CSS verbatim and appended only a 24px records-panel top margin; existing bulk-button rules were not modified.
- Removed the obsolete `requiresAction` and `actionCount` variables from the Cash Advance Finance queue after the status tabs were replaced by the shared filter card, resolving its unused-variable ESLint warnings.
- Reworked Manager, Director and Finance Cash Advance grid cards to follow the Petty Cash interface: reference/status header, requester and entry summary, shaded two-column details panel, and bottom-right action. Added only scoped `.queueReceipt .queueCard*` CSS so existing bulk buttons and unrelated Cash Advance styles remain untouched.
- Rebuilt the shared Director/Finance Claims queue from the user's current source and CSS. Replaced only the old search/status filter area with the shared action filter card, extending that card with an optional extra-field slot so Claim Type remains available. Preserved both bulk-action buttons, Grid/List, Claims cards/tables, pagination and workflow logic. The supplied Claims CSS was copied unchanged.
- Clarified the shared filter CSS root selector as `.card` in a multiline block after a copied live file produced the CSS Modules `Selector "card" is not pure` error. All selectors in the generated stylesheet remain locally scoped.
- Rebuilt the Manager Claims queue from the user's current source after it was omitted from the earlier Director/Finance Claims update. Added the same shared filter card with Claim Type, while preserving the Manager bulk-review button, Grid/List, Claims cards/table, pagination and Manager-specific preview logic. No Claims CSS rules were changed.

## 2026-10-17 — Petty Cash advance and reconciliation workflow

- Changed Petty Cash below RM300 from reimbursement to an advance workflow. Initial requests no longer require receipt or invoice links in the form, API schema, shared validation, review screens, or Finance bulk processing.
- Made Director approval mandatory before Finance payment for Staff, Manager, Director, and Finance requesters. Staff and Finance may select an optional Manager reviewer; a Director requester must select another Director. Added the previously missing Director approval API route.
- Finance fund release now creates the Money Out transaction and moves the request to `PENDING_RECONCILIATION` instead of closing it.
- The original requester now owns reconciliation after payment, regardless of whether they are Staff, Manager, Director, or Finance. They submit mandatory purchase receipts, actual spending, an optional returned balance, proof when a balance is returned, or a required remark when no balance is returned. Actual spending plus returned balance must equal the released amount.
- Requester submission moves the request to `PENDING_FINANCE_RECONCILIATION`. Finance verifies the submitted evidence; final completion records any returned balance as Money In, updates the float balance, and closes the request as `RECONCILED`.
- Reconciliation amount controls are text inputs with decimal keyboard hints and `0.00` placeholders. The confirmation workflow stays on one desktop track, the secondary create-another button is white, and the Director detail includes the same action-plus-tracker rail used by the other request types.
- Updated confirmations, queues, status badges, Payment Records, and single/bulk Finance interfaces to reflect Director approval and two-stage reconciliation.
- Full-project ESLint and TypeScript checking passed. Focused policy coverage was added for receipt-free requests and mandatory Director routing.
- Updated the Petty Cash form wording placement: the page subtitle now explains purchasing before reconciliation, while the guidance-card heading reads “Request funds for planned work expenses below RM 300.” Removed the outdated reimbursement wording.
- Removed the duplicated reconciliation sentence from the Petty Cash page header, leaving it only in the guidance card. Added reusable `.requiredMark` CSS and red asterisks to the required request date, contact, location and role-dependent reviewer fields.

## 2026-10-22 — Unified Manager Pending Approvals

- Replaced the Manager sidebar's six payment-type approval links with one `Pending Approvals` destination and one combined action count.
- Added a unified Manager queue for Payment Voucher, Petty Cash, Invoice Payment, Travel Allowance, Cash Advance and Claims. Payment Voucher remains preview-only; the other five types support single or multiple selection.
- Added payment-type tabs and counts, search, programme, month and sorting controls, plus an adaptive detail filter: Claim Type for Claims, Location for Petty Cash, Vendor for Invoice, Division for Payment Voucher and Project for Travel Allowance/Cash Advance.
- Added a selection bar, bulk confirmation overlay, reviewed/not-reviewed progress, per-request Open action, Previous/Next detail review, Close and Mark as reviewed. Final approval remains disabled until every selected request is reviewed and the confirmation checkbox is selected.
- Kept the original payment-specific approval APIs and next-stage workflow behavior. Existing individual pages remain available by direct URL even though they are no longer listed separately in the Manager sidebar.
- Added copy destinations to `generated/MANAGER_PENDING_APPROVALS_COPY_FILES.md`. Focused TypeScript verification passed; this scaffold still has no independent ESLint runtime.
- Removed the synchronous `setLoading(false)` call from the Manager queue effect's non-Manager guard. The guard now returns without updating state because the access-required render already takes precedence. The corrected component passes the live ESLint configuration with no lint findings and passes focused TypeScript verification.
- Corrected the unified total to match the established Manager queue semantics: Cash Advance counts unpreviewed assignments, Claims and Petty Cash count assigned records not yet reviewed/previewed rather than only one workflow status, and Payment Voucher is displayed as a separate `Preview` tab without being added to `Waiting for you`. The All count and hero count now use the same non-PV collection.
- Replaced the overflowing unlabeled control strip with a dedicated, responsive filter card containing a title, description, top-right Clear filters button and labelled Search, Programme, adaptive request-detail, Submitted month and Sort fields. Added `manager-pending-approvals-filter.module.css` to the copy guide. Focused TypeScript and ESLint both pass.
- Revised the Manager queue after usability feedback: removed the All payment-type tab, made Payment Voucher the initial tab, removed the filter outline, and reduced the filters to Search, Status, Submitted month and Sort. Each payment-type tab retains its own count.
- Review and Payment Voucher Preview now open the in-page details overlay instead of navigating to an individual or bulk page. Single non-PV review is promoted into the one-item confirmation flow after Mark as reviewed; checkbox selections retain the Open, Previous, Next and Mark as reviewed sequence.
- Expanded the Payment Voucher overlay with payment details, recipient information, amount in words and the complete line breakdown. Mark as reviewed calls the Payment Voucher Manager-view API and refreshes the queue.
- Changed the selected-items action bar from sticky to viewport-fixed so it remains visible during long-list scrolling. `Waiting for you` now includes Payment Voucher actions, matching the combined sidebar count. Focused TypeScript and ESLint pass after these amendments.
- Removed the obsolete `ALL` member from the Manager queue's `PaymentType` union after the All payment-type tab was removed. `ALL` remains only as the intentional Status-filter sentinel. Focused TypeScript and ESLint continue to pass.
- Synchronized the Manager sidebar badge with the unified queue. Cash Advance now uses its unpreviewed Manager-assignment rule in `sidebar-action-counts.ts`, and assigned/unviewed approved Payment Vouchers are counted directly from the Payment Voucher API because the generic dashboard summary does not reliably carry the snapshot-only Project Manager assignment. Existing dashboard-derived PV counts are replaced rather than added twice. The sidebar `ALL_PENDING` total now follows the same six-category semantics as `Waiting for you`. Focused TypeScript and ESLint pass.
- Refined the fixed Manager selection bar with a larger sidebar/page inset, 24px bottom clearance and 118px reserved page padding so it does not cover the last queue row. Separated the total with a divider and increased its size, weight and contrast using an explicit `Total` label. Mobile keeps a compact edge inset and removes the divider when wrapping. Focused TypeScript and ESLint pass.
- Added a Claims-only Claim type filter to the unified Manager queue. Its options are derived from the assigned Claim records, it participates in filtering and Clear filters, and it resets when switching payment-type tabs. The Claims layout expands to five columns on wide screens while retaining the existing two-column/tablet and one-column/mobile behavior.
- Hardened the focused TypeScript project against a concurrently written malformed Next.js development route cache by removing its dependency on live `next-env.d.ts` and adding a local CSS Modules declaration. Focused TypeScript and ESLint pass.
- Replaced the unified queue's generic status filter with payment-specific Manager filters backed by all assigned records: Cash Advance Preview/Viewed; Petty Cash Needs preview/Previewed/All; Invoice Pending Manager Review/Pending Director Review/All; Travel Pending Manager Review/Forwarded/All; and Claims Manager/Director/Finance/Returned/Completed plus All. Claims retains its independent Claim type filter.
- Added raw workflow status, reviewed and actionable metadata to normalized queue rows. Tab badges and `Waiting for you` count only actionable rows, matching the sidebar rules, while forwarded/viewed/completed records remain accessible through their filters. Non-actionable rows cannot be selected or marked reviewed again.
- Removed the fixed bottom selection bar. Checkbox selection now exposes `Review selected (n)` in the queue header; the confirmation modal owns the selected total. After Mark as reviewed, that row's Open button is omitted from confirmation. Focused TypeScript and ESLint pass.
- Moved `Review selected (n)` from the queue title row into a normal footer below the records table, alongside a Clear action and selected-count label. The footer is part of the document flow and does not float over records.
- Made the `Waiting for you` hero consume `ALL_PENDING` from the same `fetchSidebarActionCounts` function used by the sidebar, with the locally derived actionable total only as a fetch-failure fallback. This prevents the hero and sidebar badge from showing different totals. Focused TypeScript and ESLint pass.
- Moved the approval-confirmation total out of the header subtitle and into a high-contrast summary row below the selected-request list. The row uses an explicit `Total selected amount` label and an 18px bold currency value. Reduced the remaining Open buttons to a compact 9px control. Focused TypeScript and ESLint pass.
- Set the confirmation footer buttons to a consistent medium 12px/700-weight label size. Active payment-type tabs now use their ARUS category color for the underline instead of the shared navy underline. Added Payment Voucher `Preview required` and `Viewed` filters, defaulting the PV tab to Preview required and filtering through the existing Manager-view timestamp. Focused TypeScript and ESLint pass.

## 2026-10-23 — Unified Director Pending Approvals

- Collapsed the Director approval submenu into one `/beta/director/pending-approvals` sidebar destination with the shared `ALL_PENDING` badge.
- Added a pending-only Director queue for Payment Voucher, Petty Cash, Invoice Payment, Travel Allowance, Cash Advance and Claims. Completed and forwarded records remain in Payment Records, so the queue intentionally has no redundant Status filter.
- Reused the Manager interaction pattern: ARUS-colored payment tabs, counts, search/month/sort filters, Claims-only Claim type filter, single detail overlay, multi-selection review sequence, total summary and final confirmation.
- Director approval uses the existing payment-specific APIs. Payment Voucher and Cash Advance approvals require the Director's saved signature; confirmation is disabled and explains the requirement when no signature exists.
- Added `generated/DIRECTOR_PENDING_APPROVALS_COPY_FILES.md`. Focused TypeScript and ESLint pass.
- Brought the Director Payment Voucher detail overlay to parity with Manager: full payment metadata, purpose and amount in words, recipient/banking information, itemized amounts, tax and grand total.
- Replaced the standalone Director `Mark as reviewed` action with real `Reject` and `Approve and forward` actions. Reject opens a required remarks field and calls the payment-type return/rejection API so the requester can amend; approval continues through each payment type's existing Director API. Payment Voucher and Cash Advance approvals still enforce a saved signature. The multi-select review/confirmation flow remains unchanged.
- Direct actions remove completed items from the pending queue, refresh Payment Vouchers when needed and refresh the shared sidebar/hero pending count. Focused TypeScript and ESLint pass.
- Styled the Director rejection-panel actions consistently with the approval UI: the Cancel control now has the standard bordered button treatment, while Reject and return is a solid red destructive action. Added matching hover, keyboard-focus and disabled states.
- Changed the destructive Reject button hover treatment to an inverted white background with red text and border.
- Refined Director multi-selection after workflow clarification: there is no bulk Reject action on the confirmation screen. Opening each selected request now requires an explicit Approve or Reject decision; Reject captures mandatory per-request remarks. The confirmation list displays Not reviewed, Approved or Rejected badges and submits the mixed decisions together through the correct payment-specific APIs. Successfully processed records leave the queue and failures remain selected for retry.
- Changed the Director detail overlay's Approve action from navy to green, with darker-green hover and accessible green focus-ring states, so it is visually distinct from the red Reject action.
- Inverted the Director Reject action styling: its default state is white with a red border/text, and hover changes to a solid red background with white text.
- Made `.rejectButton` explicitly medium-sized with a 14px label, 40px minimum height and 9px/16px padding using `!important` declarations so the shared modal footer button rules cannot override it.

## 2026-10-23 — Unified Finance Pending Processing

- Collapsed the Finance sidebar's six payment-type processing links into one `Pending Processing` destination using the shared `ALL_PENDING` action count.
- Added a unified Finance queue for Payment Voucher, Petty Cash, Invoice Payment, Travel Allowance, Cash Advance and Claims. Only Finance-actionable records are included; completed records remain in Payment Records.
- Added ARUS-coloured payment-type tabs, search, month and sorting controls, plus Finance-stage filters for Processing, Verification, Reconciliation and Transaction proof needed.
- Added Payment reference and Transaction proof columns. A proof action appears after a payment reference exists, while already attached proof is shown as Uploaded. Row processing continues through the existing payment-specific Finance screens so their current validation and workflows are preserved.
- Added `generated/FINANCE_PENDING_PROCESSING_COPY_FILES.md`. Focused TypeScript passed and ESLint passed after removing the unused date helper; only the existing environment warnings remain.
- Corrected the Petty Cash advance lifecycle end to end. Initial requests now capture planned expenses without requiring purchase receipts. Finance payment release creates the Money Out entry and moves the request to `PENDING_RECONCILIATION` instead of closing it.
- Added requester reconciliation UI and APIs. Purchase receipts are always mandatory. The balance is calculated as released minus actual spending; spending above the released amount is rejected. A positive balance requires return date, reference and transaction proof, while a zero balance requires a no-balance declaration.
- Added Finance reconciliation review with full receipt/evidence visibility, Verify and complete, and Return reconciliation with mandatory correction remarks. Verification creates an idempotent Money In entry for returned balances and closes the request as `RECONCILED`; returned reconciliation goes back to `PENDING_RECONCILIATION`.
- Updated the Petty Cash progress tracker to end at Reconciliation and updated the implementation copy map. Focused TypeScript and ESLint pass.
- Fixed the Petty Cash reconciliation multi-file handler so `Promise.all` resolves before the synchronous React state updater runs. This removes TypeScript TS1308 (`await` inside a non-async state callback).
- Added a Claims-only Claim type filter to the unified Finance Pending Processing queue. The filter uses the canonical Claim type options, resets when switching payment tabs or clearing filters, and Claim type labels are searchable.
- Added Finance queue multi-selection with a sticky selection summary and a Previous/Next modal review flow. The overlay presents request information on the left and the payment-specific Finance action entry point on the right, preserving each workflow's existing approval, return, reference, receipt and accounting validation.
- Restyled and repositioned the Finance multi-selection controls to match Manager/Director: the selection footer now sits inside the queue card with a light background, compact Clear control and navy Review selected action; the floating navy total bar was removed.
- Reworked unified Finance modal processing: PV now shows its full payment, recipient, bank and breakdown details with an inline Finance panel, auto-uses the PV number as the payment reference, accepts a payment receipt and remarks, and generates without forcing a download. Invoice, Travel Allowance, Cash Advance, Petty Cash and Claims now render their existing detail-and-action Finance reviews inside the overlay instead of navigating to legacy bulk pages.
- Confirmed the Petty Cash Finance review uses the new reconciliation API: `verifyPettyCashReconciliation` calls `/finance-reconcile`. The live-project error was caused by an older copied Finance review that still imported the removed `completePettyCashReconciliation`; copying the latest generated review resolves the module export error.
- Audited legacy queue cleanup after the unified Manager/Director/Finance navigation. Payment-specific `*-queue.tsx` components and their list `page.tsx` routes are removal candidates only after all sidebar, back-link and bulk-link references are removed. Payment-specific `*-review.tsx` components must remain because the unified Finance overlay currently embeds them. Legacy bulk pages/components can be removed once the new shared batch confirmation overlay fully replaces their processing behavior.
- Optimized the unified Finance Pending Processing bundle by replacing eager imports of Invoice, Travel Allowance, Cash Advance, Petty Cash and Claims review components with Next.js dynamic imports. Each payment-specific review chunk now loads only when its overlay is opened, with an accessible loading state; PV remains inline because it is the default Finance tab.
- Simplified Finance overlays by replacing payment-progress timelines with a compact Current next process card across payment types. Reworked the PV detail column into Payment details, Recipient information and Payment breakdown cards with a clear grand total, while retaining Finance processing controls on the right.
- Moved Current next process into the right rail below each Finance action rather than above the request details. Added embedded-mode props to payment-specific Finance reviews to suppress legacy back links and timelines only inside the unified overlay. Consolidated the PV left column into one continuous bordered details panel.
- Refined the PV Finance modal to match the supplied reference: one rounded two-column body, compact unboxed detail rows on the left, a proper four-column payment-breakdown header, a pale Finance rail on the right, and a navy Generate PV action.
- Extracted the PV-specific Finance workflow and prototype layout from the unified queue into `payment-voucher/components/finance/finance-processing-panel.tsx` with its own CSS module. `finance-pending-processing.tsx` now only selects the voucher and imports the reusable panel, while the component owns payment date/reference, receipt, remarks, Generate PV, notification, signed-PV download and the next-process card. Removed the obsolete PV-only state, API calls and CSS from the queue component and updated the Finance copy guide.

## 2026-10-29 — Three-file TypeScript/ESLint cleanup

- Corrected the Payment Voucher Finance-information contract so the repository derives the payment reference from the stored PV submission number. The API no longer accepts an optional client-provided reference and therefore no longer conflicts with the repository input type.
- Documented the legacy Finance bulk Invoice fix: use `processInvoicePaymentByFinance(id, financeId, paymentDate, paymentReference)` instead of calling the two-argument completion API with three arguments. The completion notification must not fire at the processing stage.
- Exported the Cash Advance `parseSummary` helper and added support for Google Drive smart-chip labels, resolved URLs and normalized dash variants. Added the corresponding three-case unit test copy.
- Verification: `tsconfig.cash-advance.json` TypeScript check passed; `tsconfig.pv-database.json` TypeScript check passed. The live project's full ESLint command passed before preparing these copy-ready fixes. The generated workspace has no standalone ESLint command, so full-project TypeScript must be rerun after copying the files into the live project.

## 2026-10-29 — Payment Voucher amendment review and resubmission repair

- Rebuilt the Payment Voucher review presentation into the supplied compact prototype hierarchy: corrected details remain in a structured left column, while voucher total, amount in words, assigned Director, amendment notice and resubmission controls sit in a dedicated right rail.
- Preserved responsive behavior by collapsing the two-column review into one column on narrower screens.
- Fixed returned-PV resubmission for legacy GL codes such as `917-000`. Initial creation already permits a line whose database GL relation is unavailable while preserving its account code in the Payment Voucher snapshot; resubmission now follows the same rule instead of failing with `GL account ... was not found for this organization.`
- The existing PV number remains unchanged, the original requester and organization checks remain enforced, and resubmission still returns the request to the assigned Director.
- Verification: focused `tsconfig.pv-database.json` TypeScript check passed. ESLint passed for the review component, Prisma repository, resubmit route and create-flow component.

## 2026-11-01 — Combined queue performance diagnosis

- Diagnosed the Finance, Director and Manager combined queues. Each page blocks its first render on a `Promise.all` covering every payment type, requests most payment APIs with `includeAll: true`, receives full records, and then performs actionable-status and assignment filtering in the browser.
- Finance also loads Payment Vouchers through a separate hook, so the full-screen loading state remains until the voucher request and all five other payment-type requests finish. Manager and Director repeat the same broad-loading pattern and separately refresh shared sidebar action counts.
- Recommended optimization order: server-side actionable filtering and pagination; a lightweight grouped count endpoint shared by the page and sidebar; initial loading of only the active tab; lazy loading and caching of other tabs; summary-only queue payloads with full details/documents fetched only when Review/Open is selected; and suitable Prisma composite indexes for organization, state, assignee and update time.
- No runtime benchmark was possible in this manual generated workspace because it has no dependency manifest, database or runnable application.
- Implemented the first copy-ready performance pass. `sidebar-action-counts.ts` now derives all role counts from the existing lightweight dashboard `Submission` summary instead of downloading six complete payment datasets; the redundant Manager Payment Voucher reload was also removed. Finance proof-uploaded records remain included in its pending count.
- Finance, Director and Manager combined queues no longer send `includeAll: true` to Invoice, Travel Allowance, Cash Advance and Petty Cash list APIs. Existing role scopes now reduce the response before the browser maps and filters it. This preserves the current UI/workflows while substantially reducing duplicated payloads.
- Full active-tab-only pagination and on-demand detail loading remain the next performance phase. They require queue-summary endpoints or equivalent per-type summary queries so inactive-tab counts remain correct without fetching complete records.

## 2026-11-14 — Reusable completed-file download panel

- Replaced the My Requests CSV download action with a prototype-aligned completed-file panel in `features/payment-records/components/shared` for reuse by Payment Records.
- Added ARUS-coloured multi-select payment-type chips, This month/Last month/Month/Date range controls, Signed forms/Receipts/Both selection, available-file and skipped-request summaries, and ZIP download through the existing shared `downloadPaymentRecordFormsZip` helper.
- My Requests now normalizes uploaded supporting documents and line-level receipt/proof links. Completed Travel Allowance, Cash Advance and Claims records use their existing form endpoints; signed Payment Vouchers use their stored signed-PV data URL. Drafts are never offered for download.
- Updated `generated/MY_REQUESTS_UNIFIED_TABLE_COPY_FILES.md` with the two new shared feature files. Focused TypeScript and ESLint pass.
- Hardened the shared panel against older callers that omit `forms` or `receipts`; missing arrays are treated as empty, preventing the runtime `is not iterable` failure.
- Aligned payment-type counts with their chip labels, reset the document selector to Both when payment types change so available completed forms are not hidden by a previous Receipts-only choice, and replaced the static filename template with the exact dynamic ZIP filename derived from payment types, period, document selection and download date.
- Applied the supplied Download Files typography scale and interactive button states: 11px section headings, 13px intro/period controls, 14px document/month controls and summaries, and the specified 14.5px/13.5px primary/tertiary actions with navy hover shadows and pressed fills.
- Expanded shared ZIP entries to support either a URL or browser-generated bytes. Completed Payment Vouchers can now generate their signed PDF from stored signatures when no saved signed-PDF data URL exists. ZIP preparation skips an individually unavailable file while still downloading valid files and reports the skipped count.
- Cash Advance form generation now tolerates missing legacy local signature images by producing the approved form without the unavailable image instead of returning a server error that cancels the ZIP. Updated the panel label from Signed forms to Forms because Travel Allowance and Claims provide approved forms without a signing stage.
- Made the payment-type chip counts period-aware. Counts now use the same completed-status and This month/Last month/specific month/date-range rules as the ZIP selection, so historical totals no longer remain visible when the chosen period has no matching records.
- Replaced My Requests non-draft navigation links with a modal overlay that embeds each payment type's existing detail and workflow-progress component. The first version used dynamic imports, but Next.js 16 Turbopack produced stale missing CSS chunks for those detail modules, so the overlay now uses stable static imports.
- Added maintainable draft actions in the same shared component: Continue draft keeps the existing `draftId` form route and therefore restores the saved snapshot, while Delete draft opens a bin-icon confirmation modal, calls the existing manual-draft DELETE API and removes the row only after success.
- Corrected Continue draft restoration: all manual-form links now include the `draft=1` flag required by `useManualFormDraft`; Payment Voucher also receives `mode=single`, and Claims uses its dedicated `/claims/draft` page. Centered both draft buttons and stopped the action cell's nowrap rule from leaking into the delete overlay; the confirmation modal is wider and wraps long copy safely.
- Refined draft-action interactions: Continue Draft uses the navy secondary palette with a pale-blue lifted hover and no underline; Delete Draft uses the red danger palette, fills red and lifts on hover, and uses the darker-red pressed state.
- Hardened Continue Draft against the parent table's higher-specificity anchor styles: its text and border now share `#1457d9`, and hover/focus/visited states explicitly suppress underlining.
- Expanded the request-detail overlay to nearly the full viewport, removed inherited detail-page max-width constraints and reserved stable scrollbar space for a cleaner layout. Embedded Payment Records and Payment Voucher back links (and their simple wrappers) are hidden because the modal close control is now the sole return action.
- Rebalanced the detail overlay after review: the outer dialog is now medium-sized at up to 1320px by 820px/86vh rather than nearly full-screen, while desktop embedded content keeps an 1100px minimum so detail and progress columns remain readable instead of collapsing.
- Added a 22px/24px/28px inner gutter between the modal shell and embedded payment page, with a light-blue canvas and a rounded bordered inner surface. Mobile uses a compact 12px gutter.

## 2026-11-15 — Unified Payment Records history

- Replaced the payment-type card landing view with one combined historical table for Payment Voucher, Invoice Payment, Travel Allowance, Cash Advance, Petty Cash and Claims.
- Classified terminal records into clickable Completed, Reconciled and Rejected/Inactive stat tiles with public icons, category colors, active badges and color-matched hover glows.
- Added payment-colored type tabs, terminal-status/search/month/exact-date/sort filters and the existing shared list pagination.
- Reused the shared Download Files panel and the existing request-detail modal overlay, so History opens payment-specific details and workflow tracking without navigating away.
- The `/beta/payment-records` route now renders the unified history component; `/beta/payment-records?scope=mine` continues to render My Requests.
- Made the three historical stat cards toggleable: clicking the selected card again clears the category filter, removes its Showing badge and displays all historical records; selecting another card applies that category normally.
- Increased shared My Requests/Payment Records table typography to medium sizing (11px headers, 13px body, 10px type/status badges). Historical inactive badges are grey, rejected/payment-rejected/voided badges are red, completed badges remain green, and My Requests `AWAITING_RECIPIENT_SIGNATURE` is yellow.

## 2026-11-15 — Dashboard KPI colors and filtered destinations

- Applied the specified KPI colors: blue `#2563eb`, orange `#c05b06`, green `#0e8750`, pink-red `#db224a`, and pale completion-rate `#eef2f8` with `#d3deec` border and navy/slate typography.
- Updated Action Required to the supplied pale-yellow 20px-radius panel, dual soft shadow and 24px/28px padding. Action items use white, amber borders/shadows and 24px amber values.
- Staff KPI links now open My Requests with URL-driven filters: In Progress selects Progress, Completed and Completion Rate select Completed, and Cash Advance reconciliation selects Action + Cash Advance + Pending Reconciliation. My Requests now initializes summary/type/status state from those URL parameters.
- Replaced Recent Activity `Open` navigation with the shared payment detail/progress modal, including Claims type mapping. `View all records` remains a list navigation: Staff opens combined My Requests and Manager/Director/Finance open unified Payment Records. Dashboard Awaiting Recipient Signature badges now use the same yellow treatment as My Requests.
- Aligned the second Manager/Director/Finance KPI with the role queue: Pending manager approvals, Pending director approvals and Pending finance processing now link to their unified queue pages. Their value comes from the shared `ALL_PENDING` count used by the sidebar and subscribes to the queue's published count event, eliminating the previous `inProgress - attention` mismatch.
- Aligned the dashboard with the sidebar's Project Manager account detection. An Operations Manager whose stored beta role is `staff` now receives the Manager dashboard copy, `Pending manager approvals` KPI and shared pending count; the orange KPI and follow-up action open `/beta/project-manager/pending-approvals` instead of My Requests.
- Reset the shared request-detail backdrop to left-to-right, left-aligned content. This prevents Dashboard Recent Activity's right-aligned action table cell from cascading its alignment into the nested fixed modal and making Payment Voucher detail/tracker text appear mirrored.
- Added the shared payment-progress timeline foundation under Payment Records shared components. It provides reusable stage/state types, business-hour duration calculations with configurable weekdays/holidays, separate waiting/action measures when an explicit action-start event exists, SLA targets, return/rejection presentation and reconciliation/correction stage kinds. No payment-specific tracker has been migrated yet; PV through Petty Cash should map their existing workflow data into this component incrementally.
- Migrated the Payment Voucher tracker to the shared payment-progress timeline. The mapper preserves all eight PV stages and uses stored Director, Manager preview, Finance review/PDF, recipient link/signature, Staff confirmation and final Finance verification timestamps. Finance and recipient stages show separate waiting/action durations where action-start evidence exists; total elapsed/processing time starts after submission. Because the current PV contract lacks `submittedAt`, non-draft legacy records temporarily fall back to `createdAt`; a dedicated immutable submission timestamp remains a data-model follow-up.
- Migrated the Invoice Payment record tracker to the shared timeline. Its six core stages now use stored Manager, Director and Finance timestamps, show elapsed/total business processing time and paid date, and insert a separate active requester-correction stage after the responsible Manager/Director/Finance return event. The current Invoice contract has no action-start, resubmission or transaction-proof-upload timestamp, so the UI does not invent those action durations and only displays dates supported by stored evidence.
- Migrated Cash Advance to the shared timeline with the complete advance lifecycle: submission, Manager/Director approval, Finance payment release, transaction proof, requester reconciliation, Finance reconciliation review and reconciled completion. Request and reconciliation returns identify the responsible stage and insert a separate active correction/resubmission step. Summary cards distinguish total lifecycle time from the post-payment reconciliation period. The record has no dedicated proof-upload or action-start timestamps, so later states establish proof completion without inventing an upload time or action duration.
- Fixed the Cash Advance Manager Approver dropdown to use the same `isProjectManagerAccount` detection as the sidebar/dashboard. Project Managers stored with the beta `staff` role (such as the Operations Manager account) now appear alongside literal `manager` accounts instead of leaving the dropdown empty.
- Fixed the blank Cash Advance detail modal in My Requests. The shared modal CSS previously hid any parent `div:has()` a Payment Records back link; Cash Advance places that link directly inside its root detail container, so the entire page disappeared. The modal now hides only the redundant back-link anchor and leaves the detail/progress content visible.
- Migrated the Travel Allowance record tracker to the shared timeline. Staff submissions retain Manager → Director → Finance, while Manager-on-behalf submissions correctly skip Manager review and start at Director. The timeline includes Finance verification/payment, transaction proof, completion, elapsed business processing time, paid date and a separate correction/resubmission step after Manager, Director or Finance returns. Unsupported action-start/proof-upload times are not fabricated.
- Fixed the Travel Allowance detail table inside request modals. A records-table override had forced every `.tableWrapper` to fixed layout with no horizontal scrolling, making employee names, dates, projects and reasons wrap character-by-character. Detail-scoped rules now restore an auto-layout 1080px table, sensible per-column minimum widths, normal word wrapping and horizontal scrolling without changing the unified records table.
- Migrated the Petty Cash requester/detail tracker to the shared timeline. The mapper preserves role-dependent paths (mandatory Staff Manager/Director approvals, Manager Director preview, Director direct-to-Finance and Finance independent preview), separates Finance verification/payment from proof upload, and includes requester reconciliation, Finance reconciliation, returned correction/resubmission, total lifecycle time and post-payment reconciliation time. Existing Finance timestamps provide a real waiting/action split where available.
- Migrated the shared Claims review tracker to the reusable timeline, updating every Claim detail/review that consumes `ClaimWorkflow`. It now covers submission, informational Manager review where assigned, Finance verification, Director decision, Finance payment, transaction proof and completion; Manager/Director/Finance returns insert a claimant correction step, while rejected Claims remain explicitly rejected rather than completed. Elapsed/total business processing time and paid date use stored timestamps only.
- Fixed Invoice Payment project-manager resolution. The form still prioritizes the selected project's Administration mapping, but when an older/saved programme list has no matching code it falls back to the first active Project Manager account instead of leaving the required Project Manager field empty. Existing amendment records retain their saved Manager assignment.
- Fixed Petty Cash reviewer options to recognize Administration-assigned Project Managers whose stored beta role is `staff`. They now appear in the Staff requester’s Manager Reviewer list and in Finance’s Independent Previewer list; the latter serializes their effective reviewer role as `manager` so validation and workflow routing remain correct.
- Diagnosed the post-copy `No link element found for chunk ...css` overlay as stale Next.js 16 Turbopack output rather than a TypeScript/modal failure. The live project config uses `distDir: '.estuary-next'`; stop the dev server and clear `.estuary-next` (plus any stale `.next`) before restarting after cross-page CSS/import changes.

## 2026-11-17 — Multiple Payment Voucher manual-entry redesign

- Redesigned the copy-ready Multiple Payment Voucher manual-entry screen around the supplied prototype while preserving its existing draft restoration, row duplication/removal, validation, preview and Google Sheet workflows.
- Voucher entries remain expandable cards and now use a clearer compact header with voucher number, recipient, amount and Ready/Needs attention state. The bulk total, voucher counts and full-width Continue/Add/Save/Discard actions form a responsive right-side summary on desktop and stack above/below the entries on smaller screens.
- Required field markers are explicitly red across recipient/payment fields and the Account, Description, Quantity and Unit Price voucher-line columns. Those voucher-line controls now also carry native required semantics.
- Replaced the oversized native supporting-document input with a compact dashed Choose files control that reports the selected-file count while retaining the existing filename list.
- Corrected the first redesign's layout leak: the manual two-column grid is now scoped to `BulkManualEntryPanel` instead of every `bulkFlow`, so the creation header, entry tabs and form no longer collapse into competing grid columns. The duplicate inner introduction is hidden on entry screens, the tabs are compact, and the desktop voucher editor now receives the wide left column with a unified summary/action card on the right.
- Updated the selected Multiple Payment Voucher toolbar to serve as the prototype header (`Create multiple Payment Vouchers`) with concise guidance and a compact Change method action. Manual form fields use three columns at wide desktop sizes, two at medium widths and one on mobile.
- Fixed the Multiple Payment Voucher summary rail so it is structurally independent of voucher expansion height. Bulk totals, next-step guidance and all four full-width actions now live inside one right-side card; expanding or collapsing a voucher can no longer push the action buttons to the bottom of the left form.
- Reordered the expanded Multiple Payment Voucher fields to match the prototype instead of relying on CSS placement alone. Recipient is a balanced 3×2 grid (PV date, name, email, identity, Malaysian and division); Payment Details is a balanced 2×2 grid (Director, method, bank and account) with Purpose and Supporting Documents spanning the full width. Added the prototype guidance placeholders and removed the optional Project Manager control from this bulk-entry surface.
- Corrected the Petty Cash requester/reviewer grid: the three requester fields retain equal thirds, while Director Previewer and Manager Reviewer now occupy two equal half-width columns across the entire card. Manager-only Director Previewer uses the full row, and mobile collapses all fields to one column.
- Tightened the Claims composer’s vertical rhythm between its header card and the two-card form layout. The desktop header bottom margin is now 10px and the form top padding is 8px, reducing the combined separation from 40px to 18px without changing the 20px gap between the main form and summary card.
- Kept the Claims section-level dynamic `+ Add [claim type] expense` action on one line with a non-shrinking, no-wrap rule scoped only to the Itemized Expenses heading button. Other secondary buttons retain their existing wrapping behavior.

## 2026-11-23 — Unified borderless role sidebar

- Flattened the shared Staff, Project Manager, Director and Finance sidebar navigation. Named navigation groups no longer render as individually outlined/background-filled cards; they now use the same transparent navigation surface with only subtle horizontal separators.
- Added the white Estuary icon from `public/assets/icons/estuary-icon-white.png` beside the brand and retained the existing public icon mappings for Overview, Payment Request, Pending Approvals, Pending Processing, SQL Entry Tracker, Petty Cash, My Requests, Payment Records and Settings.
- Renamed the shared Dashboard navigation label to Overview while preserving `/beta/dashboard`, added explicit open/closed chevrons to expandable Payment Request navigation, and retained the existing active-row treatment and action badges.
- Converted the Director/Finance standalone Petty Cash navigation from a Petty Cash → Overview branch into one direct Petty Cash link to `/beta/petty-cash`.
- Removed the bordered card treatment from the signed-in profile footer so it follows the same flat sidebar visual language.
- Moved Programme Staff Petty Cash out of the Payment Request submenu. It now appears as its own icon-bearing main navigation row and links directly to `/beta/payment-requests/petty-cash/new`; Manager creation navigation remains unchanged.
- Renamed the Manager, Director, Finance and Project Manager sidebar destination from Payment Records to Team Records without changing its `/beta/payment-records` route. The row now uses `/assets/icons/team-records-white.png` from the public icon set.
- Removed Petty Cash from the Manager, Project Manager, Director and Finance Payment Request submenus. Manager/Project Manager keeps one standalone Petty Cash row linking to its assigned-request queue; Director and Finance keep their direct `/beta/petty-cash` rows. Project Manager navigation suppresses the Programme Staff create-new Petty Cash row to avoid duplicate entries.

## 2026-11-23 — Programme Staff dashboard workspace redesign

- Redesigned only the plain Programme Staff dashboard to match the supplied workspace prototype; Project Manager, Manager, Director and Finance dashboard layouts and routing remain unchanged.
- Replaced the five large Staff KPI cards with three compact linked summaries: Needs your action, In progress and Completed. Each opens unified My Requests with the corresponding URL-driven summary filter.
- Replaced the six-type action tile strip with a grouped action queue that renders only payment types that currently need requester follow-up. Each row includes its live count and a direct filtered My Requests action.
- Removed the redundant Payment Portfolio block from the plain Staff dashboard while retaining it for all other roles.
- Added Staff Recent Activity filters for All requests, In progress, Completed and payment type. Filters work together against the live combined records, and the table now displays the 10 most recently updated matching records instead of 8, with a visible filtered-result count.
- Changed the Staff hero CTA copy to `Request a payment` while preserving the existing payment-type menu and modal-based recent-record actions.
- Verification: the copy-ready dashboard TypeScript passes the live project ESLint configuration through stdin; Prettier was run on both the TSX and CSS files. No independent scaffold runtime is available.

## 2026-11-23 — Role-separated dashboard foundation (Staff first)

- Started the role-based dashboard split under `src/app/beta/dashboard/`. Plain Programme Staff now renders from `staff/staff-dashboard.tsx`; the existing root dashboard remains the temporary Manager/Director/Finance implementation until each role is migrated from its own approved prototype.
- Added `src/data/dashboard/staff-dashboard-api.ts` as the Staff-specific dashboard data adapter. Role data stays in the data layer rather than inside the route component folder. It owns Staff record normalization, payment labels/codes, requester-action classification, completion/return grouping and unified My Requests URL generation while continuing to call the shared dashboard transport.
- The root dashboard no longer fetches its legacy record set for plain Staff. It dispatches Staff accounts to `StaffDashboard`; Project Manager accounts stored as Staff continue through the Manager-compatible legacy view.
- The extracted Staff screen preserves the redesigned hero, payment menu, three summary cards, grouped action queue, combined filters, modal record action and 10-record recent activity limit.
- Added a fully standalone `staff/staff-dashboard.module.css`. It no longer composes or imports the legacy shared dashboard module and independently owns the Staff page shell, hero/payment menu, three KPI cards, action queue, filters, records table, status badges, hover states and responsive behavior. Staff KPI visuals now use the HD assets under `public/assets/icons` through `next/image`.
- Matched the Staff Request a Payment popover to the supplied prototype: the most recently updated payment type is shown in a dedicated Recent section with a Last Used badge, and all payment choices show their color marker and explanatory subtitle. Updated the action queue to warm bordered rows with count pills, detailed follow-up context, outlined review buttons and a solid navy Review correction action for returned requests.
- Added accessible column sorting to the Staff Recent Activity table. Reference, Requester, Amount, Submitted and Status are sortable; Action is intentionally excluded. Submitted defaults to newest first, inactive headings show a neutral bidirectional icon, and the active heading shows its current ascending or descending direction with `aria-sort` state.
- Refined Staff Recent Activity badge tones: every `PENDING_*` and `AWAITING_*` status is amber, completed statuses remain green, and returned/rejected statuses are red instead of being grouped with general requester-action amber.
- Tightened the Staff payment-menu proportions to the supplied prototype. The Request a payment and follow-up controls use a 265px rail and 52px height, the popover is 400px wide with compact internal spacing, and opening it temporarily hides the follow-up control so the menu begins immediately below the request button instead of being pushed down by the second action.

## 2026-11-23 — Shared My Requests summary and table sorting

- Confirmed that Staff, Manager, Director and Finance use the same combined `MyRequests` UI and shared request-action/download components, so the redesign applies consistently across requester roles.
- Expanded the My Requests summary from four solid tiles to five compact prototype-style white cards: Drafts, In progress, Requires action, Completed and Rejected. Each remains a toggleable list filter and uses the matching HD public icon in a colored icon well.
- Separated rejected/returned/inactive records from Requires action for summary counts and filtering. The new Rejected card selects those records explicitly while correction actions remain available in their table rows.
- Added sortable table headings for Request no., Type, Purpose, Submitted, Status and Amount. Action remains unsortable. The heading arrows and existing Sort by selector share one sort state, including the new alphabetical options.
- Retained the shared `PaymentRecordDownloadPanel` and `MyRequestAction` draft-delete modal, which already provide the prototype download filters and modal-overlay deletion flow rather than duplicating those features in the page.
- Replaced the always-visible My Requests payment-type tabs and six-control filter grid with the compact prototype filter bar: a wide rounded search field, rounded All payment types selector and slider-icon Filters button. Opening Filters reveals Status, Month, Exact date, Sort by and Clear filters in a secondary panel. Search now also matches payment-type labels and the signed-in requester name in addition to reference, purpose and status.
- Removed the redundant standalone Type column from My Requests. Each reference now includes the full payment-type label as a secondary line, while payment-type filtering remains available in the compact filter bar.
- Prevented My Requests references such as `PV-2026-0005` from wrapping across lines by reserving a stable first-column width and applying no-wrap only to the reference value. Standardized all `PENDING_*` and `AWAITING_*` table badges to amber; completed/reconciled badges remain green and returned/rejected badges remain red.

## 2026-11-23 — Role-separated Manager dashboard

- Added a dedicated Manager dashboard under `src/app/beta/dashboard/manager/` with `manager-dashboard.tsx`, `manager-dashboard-team-records.tsx`, `manager-dashboard-my-request.tsx` and a standalone Manager CSS module. The root dashboard now dispatches both literal Manager accounts and Project Manager accounts stored as Staff to this view.
- Added Team approvals and My requests tabs. Team approvals owns Manager queue metrics, the pending-approval callout and latest team records; My requests uses the Staff workspace pattern for Manager-submitted requests, including personal action cards, recent-status tabs, payment-type filtering and modal record actions.
- Added `src/data/dashboard/manager-dashboard-api.ts` for Manager-specific record mapping, approval/requester-action classification, detail URLs and active project options loaded through the existing shared Administration settings reader.
- Extended the shared dashboard summary contract/repository with the first submission-line Project code and name. The Manager Team payment activity selector is populated from active shared programmes and filters records by their stored Project code rather than a hard-coded list.
- Fixed live-project compatibility in the Manager extraction: the shared Administration reader is now invoked with its zero-argument public API and normalized through `Promise.resolve` so both synchronous and asynchronous implementations work. Removed unnecessary explicit `useMemo` calls from both Manager tab lists to satisfy React Compiler's preserve-manual-memoization rule.
- Replaced the Manager project-option builder with the existing `DIVISION_SELECT_OPTIONS` export from `shared/constants/payment-options`, eliminating duplicated labels such as `N-AOC-UNDP — N-AOC-UNDP`. Added the new public clipboard/users icons to Team metrics, grouped Manager personal action rows by payment type with the same colored PV/INV/TA/CA/PC/CL code blocks as Staff, and added a dynamic Manager Request a payment menu with Recent/Last used behavior.
- Verification: all three updated dashboard TS/TSX files pass the live project ESLint configuration through stdin and were formatted with Prettier. The focused dashboard TypeScript config reaches only the existing scaffold baseline error that `isProjectManagerAccount` is absent from the scaffolded Administration export; no new Staff extraction error was reported.

## 2026-11-24 — Workflow-health reminder notifications and card contrast

- Strengthened the shared Manager/Director/Finance Workflow Health stage cards with orange, blue and red icon wells, matching active `Showing` badges, and tone-specific hover/selected glow states.
- Added a reusable `features/team-records/notifications/workflow-reminder.ts` adapter. Workflow reminder actions now create a `GENERAL` notification through the existing local/shared notification store, which refreshes the recipient's notification bell and posts to `/api/v1/notifications`.
- Made reminder labels role-aware: `Remind Manager`, `Remind Director`, `Remind Finance`, `Remind requester`, or the generic approver fallback. A user who currently owns the workflow action continues to receive `Review` or `Process` instead of a self-reminder button.
- Added inline success/error feedback after a reminder attempt and documented the new copy destination in `TEAM_RECORDS_COPY_FILES.md`.
- Switched the reconciliation artwork to `reconciliation-sync-white.png`. Records summary cards now keep their own orange, blue, green, teal or red border/glow on hover and selection, and each active `Showing` badge uses the same tone instead of always appearing amber.

## 2026-11-24 — Role-separated Director dashboard foundation

- Added a dedicated Director dashboard module with three views: Org overview, Team approvals and My requests. Team approvals and My requests reuse the established Manager/Staff interaction modules, while Director approval classification uses `PENDING_DIRECTOR_APPROVAL` and `PENDING_DIRECTOR_REVIEW`.
- Added `director-dashboard-api.ts` so Director records and shared project options remain in the data layer. The root dashboard now dispatches Director accounts to the dedicated Director workspace instead of the legacy combined dashboard.
- Added the initial organisation overview with organisation/in-progress/completed metrics, oversight highlights and a recent activity table linked to Team Records.
- Generalised the Manager team-approval component with injectable approval classification and queue URL so Director can reuse the same tested table, filters, sorting and cards without duplicating it.
- Added a Director/Admin workspace switcher for any Director account with `isAdministrator`. It changes between `/beta/dashboard` and `/beta/settings` without altering or recreating the signed-in session; the full Admin workspace remains future work.
- Kept the Director dashboard dispatch as a runtime role-list check rather than a direct role equality branch. This prevents TypeScript from incorrectly narrowing all subsequent legacy dashboard code to “not Director,” which had produced three TS2367 comparisons in the existing shared implementation.
- Removed the legacy System/Settings group from administrator-enabled Director navigation; Director administrators now reach Settings only through the Director/Admin workspace switcher. Other administrator roles retain their existing System group.
- Added a dashboard API empty-state fallback for Prisma connection failures (`P1001`, `ECONNREFUSED`, or “Can't reach database server”). A disconnected local database now returns an empty dashboard payload with a warning instead of a 500 response; real query/programming errors remain 500 errors.
- Rebuilt the Director Org overview to match the supplied prototype: three contrasting KPI cards, four linked oversight highlights, a compact six-type organisation summary and a six-row recent activity table. Delayed approvals use a 7-day threshold, Finance pending-too-long uses a 5-day threshold and the supplied `sandglass-blue.png` asset, while pending/completed/returned statuses use amber/green/red badges.
- Removed the inherited tinted/padded Manager dashboard wrapper from the Director page through a Director-specific shell override, allowing the cards to use the full available content width. Strengthened the In progress icon tile to a saturated orange with a subtle glow so the white clock remains clearly visible.
- Replaced the Director hero's direct Payment Voucher link with the same dynamic Request a payment menu used by Manager: Recent/Last used plus all six payment types. Opening the menu hides the follow-up control and each choice closes the menu before navigation.
- Made the Director/Admin sidebar workspace-aware. Admin mode now shows only Overview (`/beta/administration/overview`) and Settings (`/beta/administration`), uses the Admin workspace tile and an Admin-access profile label, while Director mode retains its payment navigation. The lightweight Admin Overview lives under the existing `administration` route family so Administration remains a single maintainable module.
- Replaced the Admin Overview placeholder with the supplied dashboard design: organisation setup stats, yearly project budget tracker, project utilisation table, claim-entitlement usage, needs-attention list and a Set budgets modal. Project codes/names come from the existing Prisma-backed Administration settings. Because the current Prisma `Project` model has no budget field, the year-scoped budget values explicitly remain Beta browser storage, matching the prototype badge and avoiding a schema-breaking single-column shortcut.
- Corrected the Overview integration to use the live existing Administration module unchanged: `readAdminSettings()` is called with zero arguments, its complete live `AdminSettings` type supplies all claim-policy fields, and no unavailable `BETA_ORGANIZATION_ID` export is imported. Settings remains the existing `/beta/administration` implementation rather than duplicated code.
- Fixed the budget modal project rows: Project code, Project name and Budget now have distinct labelled columns; known Beta prototype codes receive their intended friendly names when the existing Administration default still stores code-as-name. Opening the modal now loads only projects with saved budget rows instead of preloading every active project, so `Add project` can append the next unused project field visibly.
- Made the budget modal Project name field editable. Custom names such as `V-KARISMA-YH` → `Guru Karisma` are saved both with that year's budget row and back through the existing `saveAdminSettings()` implementation, while the immutable project code remains the selector value.
- Refined the Admin Overview to the latest prototype visual system. The four organisation setup cards now use the supplied Employees, Programmes, Accounting codes and Custom entitlements image assets with blue, orange, teal and purple accents and direct links to their existing Settings sections.
- Expanded the Budget tracker presentation with labelled total/spent/committed/remaining cards, navy/light-blue allocation segments and legend, plus per-programme usage bars and green, amber or red utilisation badges for normal, near-limit and over-budget states.
- Completed the two lower Overview cards. Claim entitlements now show Medical, Professional development, Tech and Internet/Commute policy rows with distinct prototype colors and link to the existing claim settings. Needs attention now has actionable Set budget, Assign, Review and View controls routed to the appropriate existing settings sections; over-budget actions reopen the current budget modal.
- Verification: the updated Admin Overview TSX passes the live project ESLint configuration through stdin, and both TSX and CSS were formatted with the live project's Prettier installation.
- Fixed the Admin Overview Custom entitlements count for the live `claimOverrides` shape. It is a keyed record rather than an array, so the card now renders `Object.keys(claimOverrides).length` as a number and no longer produces the `number | Partial<AdminClaimPolicy>` ReactNode TypeScript error.
- Matched the Admin budget summary typography to the prototype: muted navy uppercase labels, navy total/spent values, blue committed and green remaining values. Restored vertical spacing between summary cards, allocation bar, legend and programme table; moved the legend below the graph; and increased table rows, headers and values to a medium readable size.
- Increased Admin Overview typography across setup cards, budget descriptions/totals, legend, programme table and the two lower cards for improved readability. The Needs attention card remains integrated with saved budgets, active programme-manager assignments, employee status and accounting-code status; when no issue qualifies, it now renders a green “Everything looks up to date” state instead of an empty card.
- Added `PROJECT_BUDGET_PRISMA_GUIDELINES.md` as the copy-ready handoff for Afiq. It specifies that yearly budgets reference the canonical `Project` model rather than `ProjectManagerAssignment` or legacy `beta_programmes`, and documents the Prisma model, compound key, API payloads, upsert behavior, authorization, calculations and migration checklist needed to replace browser `localStorage`.
- Shortened the Afiq Project Budget handoff to exactly five Prisma-focused steps. It now contains only the `Project` reverse relation, `ProjectBudget` model, indirect relationship through `Project`, the `add_project_budgets` migration name, and post-migration verification; CLI commands and example migration file paths were removed.

## 2026-11-25 — Role-separated Finance dashboard

- Added a dedicated Finance dashboard with two tabs: Finance queue and Org overview. Finance queue contains four contrasting KPI cards, a payment-type processing queue, six-month released-payments chart and linked SQL/reconciliation cards matching the supplied prototype.
- Reused the Director organisation overview for the Finance Org overview tab so organisation KPIs, oversight highlights, payment-type activity and recent activity keep the same iconography, status tones and interaction pattern.
- Added a Finance-only Programme budget position card below Org overview. It currently reads the shared year-scoped Admin budget browser data and calculates spent/committed usage from Finance-visible payment records; it is explicitly ready to swap to the Project Budget API after Prisma support lands.
- Added `finance-dashboard-api.ts` for Finance-specific record mapping, processing classification and Finance detail URLs.
- Added a Finance/Staff workspace switcher that preserves the signed-in Finance account while rendering the existing Staff dashboard and Staff navigation for personal requests. Finance workspace navigation no longer duplicates Create payments or My Requests because those are available in Staff workspace.
- Added `FINANCE_DASHBOARD_COPY_FILES.md` with all new and updated live-project destinations.
- Verification: the Finance dashboard, budget component, root dashboard, sidebar and Finance API pass the live project ESLint configuration through stdin; all updated TSX/CSS files were formatted with the live Prettier installation.
- Fixed the Finance dashboard validation follow-up: removed the unused `managerTypeLabels` import and converted the remaining legacy Director/Finance analytics comparison to a non-narrowing typed role-list check. This prevents TS2367 after the dedicated role dashboards return early while retaining the legacy block for compatible copies.
- Corrected Director and Finance organisation data retrieval by adding an authorised `ORGANIZATION` dashboard view. Director keeps role-scoped records for Team approvals/My requests but now uses organisation-wide records for Org overview; Finance loads organisation-wide records for its queue and overview.
- Restored the complete payment-type-specific Finance status matrix from the earlier combined dashboard, including approved-for-payment, processed, transaction-proof, verification, payment and reconciliation states, so valid Finance queue records are no longer filtered out.
- Replaced the Finance KPI artwork with the supplied titled tile assets, increased processing-table typography and row height, and reduced the released-payment chart height so its x-axis sits closer to the plotted bars.
- Finance Payments released now includes final completed/paid/reconciled records plus `PAYMENT_PROCESSED`, `FINANCE_VERIFIED` and `TRANSACTION_PROOF_UPLOADED`, so already released money appears in the monthly chart even while a record still requires proof or accounting follow-up.
- Replaced the Finance Accounting and reconciliation symbol placeholders with the supplied `sql-entry-tracker-tile.png` and `unreconciled-advances-tile.png` assets. Reduced the Finance hero action typography to 13px so Open processing queue and the process count retain their prototype button dimensions without oversized text.
- Refined the Finance Payments released chart to the supplied clean prototype: added This month so far and Monthly average summaries, an RM y-axis, a current-month “so far” label, tighter plot proportions and a deliberate gap between each amount label and its bar.
- Made the Finance Unreconciled advances KPI keyboard/click interactive and added the supplied modal-overlay pattern. The modal derives its rows from live Finance-visible unreconciled cash advances, calculates 14-day due/overdue states, totals outstanding value, links non-overdue rows to reconciliation, and sends overdue reminders to each requester through the shared Estuary notification store.
- Added Director-specific compatibility exports to `director-dashboard-api.ts`: record/type aliases plus completed statuses, returned statuses, type codes and type labels. This supports the live Director Org overview's newer import contract while preserving the shared Manager-backed implementation.
- Completed the Director API compatibility surface with `DirectorProjectOption` and `directorRequesterAction`, both backed by the established Manager project-option type and requester-action classifier expected by the live Director dashboard.

## 2026-11-25 — Project Budget API foundation

- Added the copy-ready Project Budget API foundation against the confirmed Prisma `ProjectBudget` model: shared contracts, Prisma repository, browser client and `/api/v1/project-budgets` GET/PUT route.
- Reused the existing Administration Settings authorization rule: only an active organization membership with Owner or Director role may read or replace budgets.
- Defined PUT as a full replacement for one organization/year. Omitted project rows are deleted and become `Not configured`, matching the confirmed product behavior; all supplied project IDs must be active and belong to the same organization.
- Preserved financial precision by accepting at most two decimal places and serializing Prisma Decimal amounts as fixed two-decimal strings.
- Added `PROJECT_BUDGET_API_COPY_FILES.md` with the four live-project copy destinations and endpoint contract. UI integration and request commitment/spend calculations remain the next phase.

## 2026-11-25 — Project Manager Team Records sidebar recovery

- Restored Team Records for project-manager accounts after the pulled sidebar/data state classified Nadia as ordinary Programme Staff.
- The sidebar now recognises the project-manager workspace from the explicit Manager role or the established Project Manager/Operations Manager account position. This avoids hiding Team Records and Pending Approvals merely because shared programme assignments are still loading or were replaced during a pull.
- Ordinary Programme Staff remain on the staff-only navigation. The Team Records route and its existing server-side record scoping remain unchanged.

## 2026-11-25 — Admin Project Budget API integration

- Replaced the Admin Overview's `estuary:project-budgets:*` localStorage reader/writer with the Project Budget GET/PUT client. The selected year's rows now load from Prisma and a successful modal save replaces that organization's configured rows for the year.
- Kept programme-name edits on the existing Administration Settings save path, while monetary budget values are persisted only through `ProjectBudget`.
- Added modal saving state, disabled actions during persistence and inline API error feedback. Failed saves keep the modal open; the Overview no longer claims budgets are saved in the browser.
- Updated `PROJECT_BUDGET_API_COPY_FILES.md` to include the Admin Overview TSX/CSS integration files. Budget spent/committed calculations still use current dashboard summaries and remain the next shared-domain phase.

## 2026-11-25 — Shared Project Budget position service

- Added a shared Project Budget position policy, Prisma repository, client method and `/api/v1/project-budgets/position` GET route. It returns every readable active project with configured/not-configured status plus budget, spent, committed, available and over-budget values.
- Calculations aggregate `SubmissionLine.amount` by `project_id`, preserving multi-project request allocations and excluding untagged lines and Petty Cash.
- Implemented the confirmed Cash Advance rule: pre-payment advances do not consume budget; paid advances are committed/on hold even when reconciliation is returned; reconciled advances move to spent without being counted twice.
- Normal returned/rejected/cancelled/voided/draft requests are excluded, final Finance-stage approvals are committed and payment-processed/completed requests are spent.
- Position visibility is organization-wide for active Owner, Director and Finance memberships. Project managers receive only projects from their active `ProjectManagerAssignment` records.
- Added focused Vitest policy coverage. Because `ProjectBudget` currently stores only `year`, calculations temporarily use the selected year and submission/creation year; true project-duration windows require future schema dates.

## 2026-11-25 — Programme manager assignment transaction fix

- Rebuilt the copy-ready Administration Programmes PUT route to avoid the Prisma `P2028` interactive-transaction timeout seen while assigning a project manager.
- The former route rewrote every submitted programme sequentially and deactivated/reactivated every project's assignments, even for a single modal edit. The new route loads and validates the directory before opening the transaction, bulk-creates missing projects, updates only changed project fields, and changes only manager assignments whose manager selection differs.
- Assignment deactivation is now one bulk `updateMany` and records `effective_until`; selected assignments are reactivated with a fresh `effective_from`. The browser cache remains downstream of a successful API response, while Prisma `Project` and `ProjectManagerAssignment` stay authoritative.
- Follow-up: VS Code initially reported three `Project.is_archived` type errors because its Prisma client/types were stale. The schema already contained the field. Direct `prisma generate` refreshed the TypeScript client before Windows blocked replacement of the dev-server-locked query-engine DLL; the refreshed client now exposes `is_archived`, and the complete live project passes `tsc --noEmit --incremental false`. Restarting the TypeScript language service/dev server clears the remaining cached editor diagnostics.

## 2026-11-25 — Project Budget position UI integration

- Connected Admin Overview, Team Records Analysis and Finance Programme budgets to the shared `/api/v1/project-budgets/position` endpoint.
- Admin budget totals and programme rows now use the same Prisma-backed spent, committed, available and over-budget calculations as the domain service. The budget modal still saves through the administrator-only replacement endpoint and refreshes positions after a successful save.
- Team Records now loads budget positions beside its scoped records, removes the invented RM 100,000 fallback and displays **Not configured** for projects without a saved budget. Spend by project uses the canonical project position values.
- Finance Programme budgets no longer read `estuary:project-budgets:*` browser storage or recalculate statuses locally. It lists Finance-visible project positions with configured/not-configured handling and shared utilization values.
- Verification: the five updated TSX files pass the live ESLint configuration through stdin. A focused strict TypeScript configuration covering the generated Admin, Team Records and Finance integration also passes; the temporary verification config was removed afterward.
- Remaining product phase: add non-blocking insufficient-budget warnings to request entry/submission flows, using each request line's selected project and the shared position endpoint. Petty Cash remains excluded by the confirmed policy.

## 2026-11-26 — Non-blocking request budget warnings

- Added `POST /api/v1/project-budgets/check`, a narrow active-membership endpoint for request forms. It receives only project references and amounts and returns relevant `NOT_CONFIGURED` or `INSUFFICIENT` warnings without exposing the organisation-wide budget-position list to ordinary Staff.
- Added a shared debounced `ProjectBudgetWarning` component with amber not-configured and red insufficient-budget notices. It explicitly states that submission remains allowed, matching the confirmed policy.
- Connected the warning to Payment Voucher, Invoice Payment, Travel Allowance, Cash Advance and Claims. Multi-project Travel Allowance and Claim lines are grouped by project by the repository before comparison.
- Petty Cash remains excluded from Project Budget warnings because its confirmed rule is available-fund tracking against actual spend.
- The warning compares the requested amount with the current available position. Requests are not themselves committed at submission; the existing position policy commits normal payment types only after final Finance-stage approval/processing and holds paid Cash Advances until reconciliation.
- Verification: all ten changed TypeScript/TSX files pass the live ESLint configuration through stdin. The strict focused TypeScript check for the new contracts, repository, client, route and shared component passes; its temporary config was removed.
- Corrected the Payment Voucher accounting-options hook import after the live Administration module split it into `use-admin-accounting-options.ts`. This also restores the option callback's inferred type and removes the secondary implicit-`any` diagnostic.
- Fixed the completed-PV budget attribution gap found with `PV-2026-0006`. The live PV repository saves `division` in CREATE/RESUBMIT metadata but leaves `SubmissionLine.project_id` null, so the position service previously skipped the RM15.50 and Team Records rendered project `—`.
- Added a backward-compatible resolver in the budget-position repository that maps an unlinked Payment Voucher's latest snapshot `division` to canonical Project ID/code/name and classifies its lines as committed or spent. This immediately covers existing completed vouchers and new PVs written by the current repository.
- Added the same snapshot fallback to the dashboard repository, so Team Records and role dashboards extract the Project from the saved PV Division when no line relation exists.
- Updated Team Records currency formatting to retain two decimal places, so a test amount such as RM15.50 is no longer rounded visually to RM16.
- Renamed the user-facing Payment Voucher field from **Division** to **Project Name** in both the single PV form and bulk manual-entry panel. The internal `division` field remains unchanged for API/database backward compatibility and continues to resolve to the canonical Project for Project Budget consumption.
- Corrected Team Records projection: the Project column and CSV now show the canonical project code, while Purpose comes from `Submission.description` rather than incorrectly repeating the project name. The shared dashboard contract/repository now carries purpose, and Manager/Director/Finance dashboard adapters use it consistently.
- Connected the PV Google Sheet wording to Project Budget attribution. The importer now maps `Project Name` and `Project Code` headers to the backward-compatible internal `division` field, retains support for legacy `Division` headers, reports a missing `Project Name` instead of the internal field name and shows Project in the import preview. Imported vouchers continue through the standard PV API, so the snapshot resolver commits/spends them against the matched canonical project.
- Added accessible clickable sorting to the Team Records table for Reference, Requester, Project, Amount, Submitted and Purpose. The active header shows ascending/descending state, Submitted defaults newest-first and Action remains intentionally unsortable.
- Verification: both updated repositories pass the live ESLint configuration and a focused strict TypeScript check.

## 2026-11-27 — Shared field validation, Payment Voucher first pass

- Added reusable validation primitives in `generated/src/domain/validation/common-validation.ts` and an accessible shared `FieldError` component in `generated/src/features/validation`.
- Added a pure Payment Voucher validator covering voucher date, recipient details, project, assigned director, conditional bank-transfer fields, purpose and every accounting line.
- Updated the Staff single Payment Voucher form to render each validation message below its corresponding input. Invalid controls receive `aria-invalid`, are linked to their message through `aria-describedby` and receive the shared red invalid-state styling.
- The form now uses `noValidate`, focuses the first invalid control after Review is clicked and clears an individual error as that field is corrected. Authorization, server and unexpected failures remain in the form-level banner.
- Added focused validator tests and `generated/SHARED_VALIDATION_COPY_FILES.md` for copying the shared layer and first integration into the live Next.js project.
- Verification: all five changed TypeScript/TSX source files pass the live ESLint configuration. A focused strict TypeScript configuration covering the new shared modules and updated PV form passes. The generated scaffold still has no independent dependency manifest, so its focused Vitest configuration could not be launched from this workspace; run the included test after copying the files into the live project.

## 2026-11-27 — Shared field validation extended to Bulk PV

- Added `bulk-validation.ts` as a thin adapter over the shared single-PV validator. It maps each bulk row into the common PV shape and adds only bulk-specific checks: Director/optional Manager account matching, nationality and non-negative tax.
- Updated Bulk manual entry so every editable voucher and line field receives its own accessible error below the input. The previous card-level list of ordinary field errors was removed; the batch notice now serves only as a summary identifying how many vouchers require attention.
- After Continue is clicked, the first invalid voucher opens, scrolls into view and focuses its first invalid field. Manual-entry controls use the same `FieldError`, `aria-invalid`, `aria-describedby` and red invalid-state styling as single PV.
- Updated Google Sheet validation to use the same bulk adapter, keeping imported and manually entered rows consistent while preserving sheet/file fetch failures at panel level.
- Added focused Bulk PV validator tests and expanded `generated/SHARED_VALIDATION_COPY_FILES.md` with the additional copy destinations.
- Verification: the four changed Bulk/shared TypeScript files pass ESLint; only environment warnings about React detection and the absent Pages directory were reported. A focused strict TypeScript check covering both bulk interfaces and the shared validation modules passes.
- Strengthened the shared `FieldError` colour declaration so existing Payment Voucher `.field small` helper-text rules cannot override validation messages. Single and Bulk PV field errors now consistently render in dark red (`#b42318`) while ordinary helper text retains its muted colour.
- Restored the Bulk PV validation summary styling. The later prototype-layout block previously reduced `.validationNotice` to only `grid-area`, leaving its text visually uncontained; it now has an explicit red alert border, pale-red background, icon, spacing and readable typography. Individual field messages remain directly below their inputs.

## 2026-11-27 — Invoice Payment field validation

- Added a pure Invoice Payment validator under `generated/src/domain/payment-requests/invoice-payment/validation.ts`, reusing shared required-text, positive-number, date and HTTP URL rules.
- Covered request date, project and conditional Other project, purpose, vendor, e-invoice URL, transfer type, payment portion and its conditional description, Manager/Director reviewers, invoice total and conditional custom requested amount.
- Replaced the Invoice form's single generic validation banner with accessible messages beneath the corresponding input, select, radio group or amount cell. Invalid controls receive a red outline and the first invalid control receives focus when Continue is clicked.
- Sign-in, file type/count/size/read failures and API save failures intentionally remain form-level errors because they do not belong to a single ordinary data-entry field.
- Added focused validator tests and expanded `generated/SHARED_VALIDATION_COPY_FILES.md` with the Invoice copy destinations.
- Verification: the four changed TypeScript/TSX files pass ESLint; only the scaffold's React-detection and absent Pages-directory environment warnings were emitted. A focused strict TypeScript check for the shared rules, Invoice validator and updated form passes.

## 2026-11-27 — Cash Advance request field validation

- Added a pure Cash Advance request validator under `generated/src/domain/payment-requests/cash-advance/validation.ts`, reusing shared date, required-text and positive-number rules plus the existing bank-specific account-number validation.
- Covered request date, contact, selected/Other project, Manager and Director approvers, request purpose, Staff payment account details, every expense description/purpose/amount and the RM300 request minimum.
- Updated the Staff Cash Advance form and repeatable request-lines component so every ordinary input error renders directly beneath its field. Expense errors are keyed by stable line ID, and the total-level minimum error is linked to the total panel.
- Continue now focuses the first invalid control. Correcting a field clears only its error; changing an expense amount also clears the total error so the minimum can be reevaluated.
- Sign-in, file-reading, signature/declaration and API failures intentionally remain banner or review-level workflow errors.
- Added focused validator tests and expanded both the shared-validation and Cash Advance copy maps.
- Verification: the four changed TypeScript/TSX files pass ESLint; only scaffold environment warnings were emitted. A focused strict TypeScript check covering the validator, form, request-lines component and shared UI passes.
- Compatibility fix: removed the validator's import of `CASH_ADVANCE_MINIMUM` because the live project's older `policy.ts` does not export it. The validator now owns the same RM300 threshold locally while continuing to reuse `cashAdvanceRequestedTotal`, eliminating TS2305 without requiring the policy module to be replaced.
- Corrected the Cash Advance total presentation: an older `.cashEntryList + .total` rule made every total red even when it exceeded RM300. The normal total is now neutral, while only totals below the minimum or explicitly carrying `aria-invalid=true` use the red state. Expense amount entry now uses the shared `PaymentAmountInput`, which renders a decimal-friendly text input instead of the browser's number spinner.

## 2026-11-27 — Petty Cash request field validation

- Added a pure Petty Cash request validator under `generated/src/domain/payment-requests/petty-cash/validation.ts`, reusing the shared date, required-text and positive-number rules.
- Covered request date, contact, Staff Manager reviewer, Staff/Manager Director previewer, Finance independent previewer, every planned-expense details/account/division/amount field, the strict below-RM300 limit and requester confirmation.
- Updated the Petty Cash form so ordinary validation messages render directly beneath their fields, invalid controls receive accessible red states and Continue focuses the first invalid control.
- Correcting a field clears only its own error; changing an amount also clears the request-total error for reevaluation. The Continue action is no longer disabled before confirmation, allowing the checkbox's inline error to explain what is missing.
- Sign-in and API failures remain in the form-level banner. Petty Cash intentionally has no Project Budget validation because its confirmed policy is available-fund tracking against actual spend.
- Added focused validator tests and expanded both Petty Cash and shared-validation copy maps.
- Verification: the validator, test and updated form pass the live ESLint configuration. `generated/tsconfig.petty-cash.json` passes with zero TypeScript errors using the live project's installed dependencies.
- Renamed the Petty Cash planned-expense **Division** label, empty option and review-table heading to **Project Name** / **Choose project**. The internal `division` property and stored project code remain unchanged for backward API/database compatibility, matching the existing Payment Voucher transition pattern.

## 2026-11-27 — Travel Allowance validation and duplicate-entry behavior

- Added a pure Travel Allowance validator under `generated/src/domain/payment-requests/travel-allowance/validation.ts`, reusing shared required-text, date and non-negative-number primitives.
- Covered request date, contact, role-aware Manager/Director routing, every entry's employee, travel date, requester-available project, meal reason, meal-or-special allowance requirement, special amount and conditional special-allowance reason.
- Replaced the Travel form's generic ordinary-data banner with accessible errors beneath the related request or entry field. Invalid fields use the shared red state, Continue focuses the first invalid control and editing a field clears its corresponding error.
- Corrected project editing from request-wide mutation to per-entry mutation. **Duplicate** retains the original project, employees, reason, meals and special allowance by default, creates new stable IDs and deliberately resets the travel date to blank. Users can independently change the duplicated employee selection, project and date.
- Updated the entry guidance to explain the duplicate defaults. **Add entry** continues to default to the first project's value while starting with a blank employee and date.
- Synced the validator, test and form into the live Next.js project without overwriting its separately evolved Travel Allowance CSS; only the required invalid-state CSS block was added there.
- Verification: generated and live TypeScript/TSX files pass ESLint; the live project passes `tsc --noEmit --incremental false`; the focused Vitest file passes all 3 tests.

## 2026-11-27 — Petty Cash restored inside Payment Request navigation

- Restored **Petty Cash** inside the expanded **Payment Request** submenu for Staff, Manager, Director and project-manager profiles in the shared role sidebar.
- Finance users receive the same restored entry whenever they switch to their Staff workspace, because that workspace reuses the Staff navigation definition.
- Preserved the separate role-specific Petty Cash navigation item because it opens the Petty Cash workspace/approval area, while the submenu entry opens the new-request form.
- Corrected the visual distinction between those destinations: nested **Payment Request → Petty Cash** is a plain text submenu item with no icon, while the standalone Petty Cash ledger/workspace keeps the wallet icon.
- Corrected their routes as well: the nested creation link remains `/beta/payment-requests/petty-cash/new`, while every standalone wallet-icon entry now uses the shared ledger/workspace route `/beta/petty-cash`. Approval queues remain accessible through each role's Pending Approvals/Processing workflow rather than overloading the ledger link.
- Expanded the shared `/beta/petty-cash` ledger page from Director/Finance-only rendering to all four supported roles. Staff, Manager, Director and Finance receive the same Petty Cash overview and ledger access; only the displayed workspace role label differs. This prevents the corrected standalone links from landing Staff or Manager on an access-unavailable screen.
- Synced the corrected access guard into the live Next.js route after confirming that its page still contained the older `Only Director and Finance` condition. The route now rejects only an absent session; all four authenticated roles reach the shared ledger. The exact live page and ledger component pass ESLint.

## 2026-11-27 — Claims field validation and Project Name standardisation

- Added a pure Claims validator that covers claim date, contact, Director routing, declaration, policy total and type-specific entry fields for Expense, Mileage, Internet/Commute, Medical, PD and Tech claims.
- Updated the shared Claims form to render accessible red errors beneath the related main-form or entry-modal field. Review and modal Save focus the first invalid control, and correcting a field clears only its own error.
- Standardised the visible Claims wording from **Division** to **Project Name** in manual entry, list/review tables and Google Sheet errors. The internal `division` property remains unchanged so saved records and APIs stay compatible; imports accept Project Name, Project Code and legacy Division headers.
- Preserved the live Claims approval compatibility options in `validateClaimInput` while changing its user-facing project guidance. This keeps existing repository calls and legacy approvals working.
- Synced the Claims validator, form, CSS, policy, review and Google Sheet files into the live Next.js project.
- Verification: the focused generated Claims TypeScript configuration passes; live ESLint passes after the policy cleanup; all 3 focused Claims validation tests pass. The full live TypeScript check is still blocked by pre-existing dashboard test fixture errors unrelated to Claims; the Claims-specific policy signature error observed during the first check was corrected.

## 2026-11-27 — Landing page left-panel redesign

- Added copy-ready `generated/src/app/beta/page.tsx` and `login-page.module.css` based on the existing live Beta landing page.
- Redesigned only the left introduction panel to match the supplied prototype: existing Estuary navy icon, Estuary/Arus Academy lockup, stronger payment-workflow headline, three-step Request/Approve/Pay flow and decorative stream lines.
- Preserved the right-side demo account form, authentication behavior and sign-in panel styling unchanged.
- Added `generated/LANDING_PAGE_COPY_FILES.md` with the two manual copy destinations.
- Verification: the landing page passes a focused TypeScript check and the live ESLint configuration through stdin.
- Refined the Request/Approve/Pay connector from a straight dotted texture to alternating curved SVG paths with round dots, matching the supplied wave prototype at responsive widths.

## 2026-11-30 — Petty Cash overview redesign

- Rebuilt the shared Petty Cash overview around the supplied ledger prototype while retaining the existing Prisma-backed `fetchPettyCashLedger` API and the shared route used by Staff, Manager, Director and Finance.
- Replaced the former monthly bar-chart layout with a compact hero, brought-forward/money-in/money-out/available-balance cards and separate Penang/KL office balance cards with sufficient/low-balance states.
- Added functional Office and Month filters that reload the ledger API, plus a transaction-direction filter for all, money-in or money-out entries.
- Added a responsive recent-transactions table with derived Recorded/Pending review/Completed tones, money-in/out colouring, receipt links, closing balance and ten-row client pagination. Filter changes reset pagination to page one.
- Added `generated/PETTY_CASH_OVERVIEW_REDESIGN_COPY_FILES.md` with the two manual copy destinations.
- Verification: the redesigned overview passes the live ESLint configuration through stdin and a focused strict TypeScript configuration. The broader Petty Cash configuration remains blocked by pre-existing unrelated `vitest` resolution and Administration export diagnostics.
- Refined the office cards with the existing `office-building-tile.png` asset and prototype-matched indicator tones: sufficient uses green `#1ead59`, while low balance uses amber `#e58500`, with matching badge treatments. Changed Office filtering to affect only ledger rows and counts; the overview totals and both office cards now remain visible and organisation-wide.
- Increased the Petty Cash overview's supporting typography to a balanced medium scale: office-card labels, filters, table headers/rows, status badges and pagination/footer text are now readable at desktop width without competing with headings or monetary totals.

## 2026-11-30 — Payment timeline summary refinement

- Updated the shared Payment Progress timeline to display at most two summary cards. When a completed workflow supplies Current update, Total processing time and Paid on, the interface now keeps the second and last cards: processing time and paid date.
- In-progress timelines that supply only Current update and Elapsed processing time remain unchanged. Summary cards use a balanced two-column desktop layout and stack on narrow screens.
- Clarified the intended latest timeline design: workflows that provide deadline data now keep the two SLA banners (payment/proof and completion) instead of showing the summary-stat cards above them. The shared component accepts `deadlines`, formats due dates in MYT and displays pending/overdue/on-time/late states. Timelines without deadlines still use the two-card summary fallback.
- Simplified completed workflows to one final completion banner. Both proof and completion deadlines remain visible while processing; after the final deadline receives `achievedAt`, the proof banner is collapsed and the remaining banner shows the actual completion timestamp plus on-time/late outcome.

## 2026-11-30 — Manager Pending Approvals redesign

- Redesigned the Manager Pending Approvals queue to match the supplied prototype while preserving the existing Prisma/API loaders, record preview/review modals and approval actions.
- Replaced the separate payment-type tabs with one unified queue and a compact payment-type dropdown, search field and functional expandable **More filters** panel for status, claim type, submitted month and ordering.
- Added the orange pending-count/total summary card, purpose column, selected-row treatment and a page-level select-all checkbox that selects only bulk-eligible requests. Payment Voucher preview-only records remain deliberately excluded from bulk approval.
- Preserved the existing sequential bulk-review confirmation workflow and added the selected amount total to its queue footer.
- Added client pagination with configurable rows per page and first/previous/next/last controls.
- Added `generated/MANAGER_PENDING_APPROVALS_REDESIGN_COPY_FILES.md` for manual live-project copying.
- Verification: the updated TSX and both CSS modules were formatted with the live project's Prettier installation; the TSX passes the live ESLint configuration through stdin with no diagnostics.
- Corrected the access guard for Prisma-assigned project managers whose base Beta account remains `staff` (for example Nadia Hassan). The queue now recognises the explicit `manager` role, an active programme-manager assignment, or the established Project/Operations Manager profile wording; its API requests continue to use Manager scope and assigned-manager IDs.
- Split the Manager queue into two prominent clickable stat filters: **Pending approval** for requests requiring the Manager's decision and **Notifications** for preview/information-only payments. Each card shows its own record count and total, uses a distinct colour/icon treatment, clears incompatible bulk selections when switched and filters the same unified table.
- Refined the split to the supplied compact prototype: both stat filters now sit inside the hero; the selected card controls the queue eyebrow, title and guidance; each reference shows whether the Manager approves it and its next destination or is only notified; and row actions adapt between **Review**, **View** and **Mark as seen**.
- Fixed the Manager sidebar badge for project managers whose persisted Beta account role is `staff`. The combined queue now publishes its authoritative assigned-record count under the signed-in account's actual session role key, matching the sidebar listener and its session-storage fallback instead of publishing to an unused `manager` key.

## 2026-12-01 — Director Pending Approvals redesign

- Redesigned the Director Pending Approvals page to reuse the Manager queue's compact prototype-aligned layout while preserving the existing Director loaders, review details, signature requirements, rejection handling and submission actions.
- Added clickable **Needs your approval** and **For your information** cards inside the hero. PV, Petty Cash, Travel Allowance and Cash Advance are presented as Director decisions; Invoice and Claims are presented as Manager-approved information records.
- Replaced payment-type tabs with a unified queue, search, payment-type dropdown and functional expandable filters for Claim type, submitted month and ordering.
- Added dynamic approval/information queue headings, reference-level workflow context, adaptive **Review** / **Mark as seen** actions, selected-row totals, page-level select-all and configurable pagination.
- Added `generated/DIRECTOR_PENDING_APPROVALS_REDESIGN_COPY_FILES.md` with the manual copy destinations, including the already-shared Manager queue CSS dependencies.
- Verification: the updated Director TSX was formatted with the live project's Prettier installation and passes the live ESLint configuration through stdin with no diagnostics.
- Replaced the Manager and Director queues' inline **More filters** expansion with the supplied focused overlay design. Both roles now receive draft Submitted month, Sort by and Project Name controls, an **Any month** option derived from available records, a draft-only **Clear filters** action and an explicit **Show results** action that applies the filters and resets pagination.
- Refined **More filters** after UI review: it is no longer a full-screen overlay. The same filter controls now open in a smaller, right-aligned panel immediately below the filter row, without dimming or blocking the queue behind it.
- Finalised the More filters interaction as an anchored floating popover: the card is rendered inside the filter container, sits immediately beneath the trigger with almost no gap, overlays the table without changing page height and can be closed by clicking the More filters trigger again.
- Revised the interaction again after visual testing: **More filters** is now a true hidden/expandable section in normal queue flow rather than a floating popover. When opened it pushes the table down slightly and presents Submitted month, Sort by and Project Name in one straight desktop row, stacking only on narrow screens.
- Matched the expanded section to Team Records' compact extra-filter strip: smaller 40px controls, three fields in one row, actions aligned at the row end and no oversized modal heading. Project options now import the complete shared `DIVISION_SELECT_OPTIONS` list and merge it with any project names present in the loaded queue, preventing the dropdown from showing only the current record's project.

## 2026-12-01 — Payment Voucher Manager/Director review modal redesign

- Added one reusable Payment Voucher review modal shared by the Manager and Director Pending Approvals queues. Clicking a PV **Review**, **View** or notification action continues to open an in-page modal overlay; it no longer relies on a separate details route.
- Matched the supplied prototype structure with a voucher header, queue navigation, role-aware action/information banner, Payment details, Recipient, line-item breakdown, supporting documents and a fixed-width workflow rail.
- Reused the newly pulled `PaymentVoucherTracker` component inside the rail, preserving the current status, elapsed-processing and full Payment Voucher timeline calculations instead of maintaining a second timeline implementation.
- Kept the role behavior distinct while sharing the interface: Managers see the blue notification state, Director owner and **Mark as seen** action; Directors see their saved signature, **Approve & sign**, and a remarks-required return/reject flow.
- Used the existing `in-progress-clock-white.png` and `requires-action-bell-white.png` assets for the role banners. Missing signatures link to Settings and disable approval; absent supporting documents render an explicit empty state.
- Added `generated/PAYMENT_VOUCHER_REVIEW_MODAL_COPY_FILES.md` with the four manual copy destinations.
- Verification: the shared modal and both queue integrations were formatted with the live project's Prettier installation and all three TSX files pass the live ESLint configuration through stdin with no diagnostics.
- Architecture follow-up: relocated the Manager/Director modal from the generic Payment Request area to `features/payment-voucher/components/shared`. The existing Staff `payment-voucher-review.tsx` deliberately remains Staff-specific because it reviews unsaved `CreatePaymentVoucherInput` and exposes edit/submit actions; the shared modal handles persisted records, role actions and workflow progress.
- Removed the superseded inline Payment Voucher details branches from both pending-approval components. Those files now contain only the PV queue state/callback wiring and render the imported shared `PaymentVoucherReviewModal`; all PV detail markup lives in the Payment Voucher feature.
- Refined the modal after browser review: it now has a narrower 1220px maximum width, responsive outer gaps, a fixed-height shell and one internal content scroller so the page/sidebar does not scroll behind it. Supporting labels and table/detail text use a medium readable scale.
- Extended the existing `PaymentVoucherTracker` and shared `PaymentProgressTimeline` instead of adding another tracker. The modal requests the `approval` presentation for its compact styling and deadline information, while retaining the complete existing eight-stage PV workflow, including Manager preview, external recipient verification/signature, Staff confirmation and final Finance archive verification.
- Added an approval-specific timeline treatment with prototype-aligned amber step badge, neutral summary tiles, larger stage titles/body text and more comfortable vertical spacing.
- Added the prototype's **Payment due** card to the approval tracker while retaining the two Waiting with/Waiting for summaries. Its due timestamp is derived from submission plus 24 hours and rolls weekend dates forward to the next business day; an existing payment date completes the deadline state.
- Refined that deadline card to match the supplied interface: existing clock image asset in a contrasting tile, prominent due/completed timestamp, On track/Overdue/Completed badge, green/red proportional progress bar, business time used and remaining, and a submitter-specific clock-start message.
- Changed the deadline clock tile from pale blue to soft orange/cream (`#fff1df`) so the existing orange clock icon has the requested matching contrast.
- Standardised the Payment Voucher modal typography at a compact medium scale: primary values, descriptions, table rows and document names use 13px; labels, metadata, status badges, table headings and helper text use 11px; section/page headings retain their larger hierarchy.
- Compacted the content, Director action and approval-progress cards after UI review: reduced section/rail gaps and padding, shortened the signature preview and action buttons, reduced timeline padding/summary tiles, and tightened each workflow stage without changing its content or actions.
- Made the Director action card stateful. Selecting **Return / reject** now hides the signature and approval controls, changes the action heading/guidance, and displays a remarks-first correction form with a red confirmation action and **Back to approval**. Cancelling restores the original signature/approval state without submitting a decision.

## 2026-12-01 — Petty Cash shared review modal and corrected approval routing

- Added a shared Petty Cash review modal for the Manager and Director unified Pending Approvals pages, reusing the established PV modal CSS so headers, role banners, detail cards, action rail, scrolling and typography remain standardised.
- Added Request overview and Expenses paid by staff sections with office fund, project(s), requester/contact/routing information, reimbursement explanation, expense dates, suppliers, accounts, amounts and receipt links.
- Added a Petty Cash tracker on the existing shared `PaymentProgressTimeline`: submitted, Manager notified for information, Director approval, Finance payment, Staff cash acknowledgement and completion. It reuses the compact approval summaries and Payment due progress card.
- Manager Petty Cash records now always appear under **For your information**. The shared modal offers **Mark as seen**, which records the existing Manager preview transition without approving, reassigning or blocking the request.
- Corrected Prisma routing for new Staff Petty Cash submissions from Manager-first approval to direct `PENDING_DIRECTOR_APPROVAL`; the Director remains the current assignee and approval sends the request directly to `PENDING_FINANCE_PAYMENT`.
- Preserved legacy compatibility: an older `PENDING_MANAGER_APPROVAL` record moves to Director when its Manager preview is recorded. New Director-stage records remain in their current state when the Manager marks them seen.
- Updated Petty Cash notifications so Staff submission informs the Manager that no action is required and simultaneously tells the Director approval is required. Manager preview no longer emits an approval/forwarding message.
- Director Petty Cash uses the same dynamic Approve versus Return/reject action state as PV, without a signature requirement. Return remarks remain mandatory and visible to the requester.
- Added `generated/PETTY_CASH_REVIEW_MODAL_COPY_FILES.md` with the seven manual copy destinations.
- Verification: all modified TypeScript/TSX files were formatted with the live Prettier installation and pass the live ESLint configuration through stdin.
- Simplified the Petty Cash Request overview to one full-width **Purpose** field by removing the redundant **How this was paid** explanation. The Petty Cash details card now follows the established My Requests typography tokens: 16px section headings, 10px/750 uppercase labels and 12px/650 values and table content.
- Applied the same My Requests typography modifier to the shared Payment Voucher details card, keeping PV and Petty Cash review modals consistent without altering their role banners, action rails or workflow trackers.
- Compacted the shared PV/Petty Cash modal header and role banner: the reference title is now 20px, banner title 14px and supporting copy 12px, with proportionally smaller tiles, icons, padding and gaps. Both payment types inherit the same medium hierarchy from the shared CSS.

## 2026-12-01 — Invoice Payment shared review modal and Manager-to-Finance routing

- Added one shared Invoice Payment review modal for the Manager and Director unified Pending Approvals queues, reusing the PV/Petty Cash modal shell, scrolling, medium typography and detail-card hierarchy.
- Added Request overview, Invoice and payment, Purpose, total-to-vendor, breakdown and supporting-document sections. The Manager receives the dynamic Approve versus Return/reject action card; the Director receives an information-only Manager status card and Mark as seen action.
- Added an Invoice-specific tracker using the existing shared `PaymentProgressTimeline`: submission, Manager approval, Director notification, Finance payment and completion, including the shared 24-business-hour payment-due card.
- Corrected the Prisma workflow so Manager approval sends an Invoice directly from `PENDING_MANAGER_REVIEW` to `PENDING_FINANCE_REVIEW`. The Director step becomes informational and does not block Finance.
- Updated Manager approval notifications to inform the Director and notify all Finance users. Manager and Director queues now retain only their actionable/unseen Invoice records.
- Added `generated/INVOICE_PAYMENT_REVIEW_MODAL_COPY_FILES.md` with the seven manual copy destinations.
- Verification: the new tracker/modal and both queue integrations pass the live ESLint configuration through stdin. The broader Invoice TypeScript configuration reaches unrelated pre-existing Travel Allowance model mismatches (`PAYMENT_PROCESSED`, `managerReviewRequired`, transaction-proof and completion fields), so it is not currently a clean whole-project verification signal for this change.
- Removed an unsupported `hint` property from the Invoice tracker summary. `PaymentProgressSummary` accepts only its established summary fields; the Manager name remains available in the Manager approval timeline stage.

## 2026-12-01 — Pending Approvals action-only requirement

- Removed the **For your information** card and notification-only queue mode from both Manager and Director Pending Approvals after the updated user requirement.
- Both pages now contain only records that require the signed-in role's approval. Their sidebar counts, hero total, filters, table rows and bulk selections are derived from this action-only set.
- Simplified both hero descriptions, queue headings and row actions to approval language only. Notification-only **View** / **Mark as seen** rows are no longer reachable from Pending Approvals.
- Kept Manager/Director informational stages inside PV, Petty Cash and Invoice timelines as workflow/audit history. Non-approvers refer to Team Records / Activity for request details instead of receiving a second Pending Approvals inbox.
- Reduced the shared hero stat layout from two columns to one compact approval card.

## 2026-12-02 — Review modal banner removal

- Removed the wide action/information banner below the header from the shared Payment Voucher, Petty Cash and Invoice Payment review modals.
- The modal now moves directly from its compact reference header into the standardised details/action/timeline layout. The role-specific action card remains in the right rail, so no approval or rejection capability was removed.

## 2026-12-02 — Cash Advance Manager/Director review modal redesign

- Added one shared Cash Advance review modal for Manager and Director Pending Approvals, using the same compact header, scrolling shell, medium typography and two-column detail/action layout as PV, Invoice and Petty Cash.
- The modal intentionally has no wide action banner. It moves directly from the reference header into Request overview, Payment account, Planned expenses and Cash Advance signature sections.
- Added role-aware signature actions: Manager signs and forwards to Director; Director approves, signs and forwards to Finance. Both roles can switch into the standard remarks-required Return/reject state.
- Added signature-state cards for requester, project manager and Director, plus the signed-count summary and the active reviewer's saved-signature preview.
- Added a focused six-stage Cash Advance approval tracker using the existing shared `PaymentProgressTimeline`: submission, Manager signature, Director signature, Finance payment, receipt reconciliation and completion. It includes the shared 24-business-hour payment-due card.
- Manager and Director queue rows now retain the underlying `CashAdvanceRecord` and open this shared modal instead of the older generic details markup. Manager records are limited to `PENDING_MANAGER_APPROVAL`; Director records remain limited to `PENDING_DIRECTOR_APPROVAL`.
- Added `generated/CASH_ADVANCE_REVIEW_MODAL_COPY_FILES.md` with the five manual copy destinations.
- Verification: the new modal/tracker and both queue integrations were formatted with the live Prettier installation and pass the live ESLint configuration through stdin.
- Cash Advance signature cards now resolve the immutable signature image stored at each signing stage. The requester card displays the Staff signature associated with `staffSignatureKey`; completed Manager and Director cards likewise display their historical signed images. The text-only **Signed** state remains only as a graceful fallback if an older signature image cannot be retrieved.
- The signature loader does not synchronously clear React state inside its effect. Loaded images are tagged with their Cash Advance record ID and rendered only for that matching record, satisfying `react-hooks/set-state-in-effect` while preventing stale signatures during previous/next navigation.

## 2026-12-02 — Travel Allowance Director approval modal redesign

- Extended the existing Travel Allowance Director review and grouped-table files into the unified Pending Approvals modal; no parallel TA modal source file was introduced.
- TA is treated as a Director-action modal in the unified queue. It uses the same compact header, scrolling shell, medium My Requests typography, dynamic Approve versus Return/reject action card and shared approval timeline as PV, CA, Invoice and Petty Cash.
- Removed the wide action banner. The modal moves directly from the reference header into Request overview, Travel dates and staff, the Director action rail and Approval progress.
- Added flexible handling for same-project duplicate dates and multi-date/multi-project requests. Multi-project records expose **By project** and **By date** grouping; project-first mode renders project subtotal headers with their dates, while date-first mode renders each date with its charged project.
- The overview derives travel-date, project and unique-staff counts from the request lines and shows per-project dates and totals when more than one project is charged.
- Added a five-stage TA tracker covering submission, Manager history/information, Director approval, Finance payment and completion. The stored payment target drives the shared deadline card.
- Added `generated/TRAVEL_ALLOWANCE_REVIEW_MODAL_COPY_FILES.md` with the five manual copy destinations.
- Verification: the modified TA Director review, grouped table and unified Director Pending Approvals files pass the live ESLint configuration through stdin.
- Removed the obsolete inline TA branch from the Director queue's generic fallback. The redesigned TA modal is now the sole TA detail renderer, avoiding an impossible `travelAllowance` branch and the resulting TypeScript `Property 'lines' does not exist on type 'never'` errors.
- Refined the TA-specific modal styling to match the prototype: orange TA tile with a subtle orange shadow, bordered segmented grouping controls, structured multi-project summary rows with blue/purple project badges, and styled project badges inside date-group table headers. These rules live in the shared review-modal CSS and TA grouped-table CSS and must both be copied with the TSX files.
- Removed the TA tile glow at the user's request; the tile now uses a clean, flat orange background.
- Expanded the Staff Travel Allowance review-step action footer to the full width of its action column. Both **Submit Travel Allowance** and **Back to edit** now stretch consistently instead of collapsing to their content width.
- Preserved the Staff TA review's original two-column content/action layout. The right-panel action footer now explicitly stretches its one-column grid and removes button maximum-width constraints, so both buttons fill the right panel without relocating the summary.

## 2026-12-02 — Claims Manager approval modal and workflow

- Added a shared Claims review modal using the same compact reference header, medium typography, scrolling shell, detail card, action rail and approval timeline established for PV, Invoice, Petty Cash, Cash Advance and Travel Allowance.
- Removed the wide action banner. Manager review now opens directly into Request overview, purpose and justification, expense details, the generated claim form, Manager action and Approval progress.
- The Manager action supports Approve plus the standard remarks-required Return/reject state. Director mode is informational only because Directors now refer to Team Records/activity rather than maintaining a notification queue.
- Updated the Claims workflow to `Staff submission → Manager approval → Finance verification/payment → completion`. Director notification remains represented only as workflow history.
- New Claims are assigned to their Manager with `PENDING_MANAGER_APPROVAL`; Manager approval sends them directly to Finance and issues the informational Director notification.
- Integrated Claims into the Manager Pending Approvals queue, including bulk approval and the shared review modal.
- Added the claim payment-run deadline card for the 15th/30th schedule, with weekend adjustment and safe handling for requests dated on the 31st.
- Added `generated/CLAIMS_REVIEW_MODAL_COPY_FILES.md` with the eight manual copy destinations.
- Updated the Claims creation/amendment form for the Manager-first workflow. The old **Final approving Director** selector is now **Assigned Manager**, draft state and field validation use `managerId`, submission writes `managerApproverId`, and the Director is retained automatically only for informational notification/history.
- Removed the remaining Director-required policy and repository checks from Claim submission/resubmission. Both layers now require a different active Manager before routing the Claim to `PENDING_MANAGER_APPROVAL`.
- Expanded `generated/CLAIMS_REVIEW_MODAL_COPY_FILES.md` to include the Claim form, validation and policy files required by this correction.
- The Claim **Assigned Manager** selector accepts both accounts whose demo role is `manager` and project/operations accounts whose position contains `Manager`. This is necessary because Nadia Hassan has a real database `MANAGER` membership but the demo `betaAccounts` fixture currently exposes her session role as `staff`. Server-side membership validation remains authoritative.
- Updated the Claim submission confirmation to the current six-stage history: Claim submitted, Manager approval, Director notified for information, Finance verification and payment, transaction proof uploaded, and completed. Removed the obsolete Finance-first and Director-decision copy from the tracker, next-reviewer summary, header message and footer note.
- Added `claim-confirmation.tsx` to the Claims manual copy manifest.

## 2026-12-02 — Invoice review inline e-invoice preview

- Added an **E-invoice** section to the shared Manager/Director Invoice Payment review modal. It displays the linked e-invoice directly inside the existing modal rather than requiring reviewers to navigate to another page.
- Image e-invoices render as contained images; PDF and other supported HTTP sources render in a lazy iframe. A compact **Open original** fallback remains for sources that prohibit embedding.
- Added shared responsive styling for the e-invoice document row and preview viewport in `payment-voucher-review-modal.module.css`, including a shorter mobile preview.

## 2026-12-02 — Manager and Director approval result banners

- Added a reusable, dismissible `ApprovalResultBanner` with success, warning and error states to both Manager and Director Pending Approvals queues.
- Single approvals and returns/rejections now show a confirmation containing the request reference and what happened next. Informational mark-as-seen/reviewed actions also confirm that the action was recorded.
- Manager bulk approval reports full success, mixed success/failure, or complete failure. Successful rows are removed; failed rows remain selected for retry.
- Director bulk decisions report separate approved, returned/rejected and failed counts, including mixed outcomes such as `1 approved; 2 returned/rejected` or partial processing failures.
- Added `generated/APPROVAL_RESULT_BANNER_COPY_FILES.md` with the four manual copy destinations.

## 2026-12-02 — Staff Overview action workspace redesign

- Redesigned the Staff Overview's three summary cards as read-only statistics. They no longer navigate or behave like clickable filters.
- Replaced the payment-type-grouped follow-up cards with the prototype's row-level **Needs your action** table: Reference, Purpose, Amount, What's needed and Action.
- Added status-aware action labels and guidance: **Fix now** for drafts/returned requests, **Reconcile** for reconciliation stages, **View reason** for rejected requests and **View** for other requester actions.
- Reused the existing `MyRequestAction` request viewer, so action buttons open request details and their existing action controls in a same-page modal instead of navigating from the Overview.
- Added `purpose` to `StaffDashboardRecord` from the existing dashboard summary so the action table displays the real request purpose rather than only the payment type.
- Added `generated/STAFF_OVERVIEW_COPY_FILES.md` with the three manual copy destinations.
- Updated the Staff statistic-card icons to match the prototype's filled tiles: orange attention, blue in-progress clock and green completed check. The blue and green cards use the existing white icon assets for proper contrast.

## 2026-12-02 — Manager overview redesign

- Rebuilt the Manager Overview around three read-only statistics: Notified to you, In progress, and Completed payments.
- Restored the Manager dashboard's two-tab navigation: Team approvals and My requests, each with its relevant action count.
- Manager My requests now uses the Staff-style read-only statistics, row-level action queue and same-page request-detail modals.
- Matched the Manager visual details to the Staff Overview: amber notification tile, clipboard icon for the approval queue, amber status pills, and compact rounded Review buttons.
- Kept the Team Activity `New` badge inline beside the payment-type label instead of wrapping below it.
- Added the pending approvals table and kept Review actions inside the current page through the shared payment-detail modal.
- Added the Team payment activity filters, including Notified to you, unseen counts, New badges, and a local Mark all as seen interaction.
- View actions now open the shared detail modal and mark informational items seen in the current overview session.
- Added `generated/MANAGER_OVERVIEW_COPY_FILES.md` with the five copy destinations for the live Next.js project.

## 2026-12-02 — Director Team Approvals and My Requests redesign

- Made the shared Team Records overview role-aware so Director Team Approvals uses Director-specific counts, approval copy, filters and the existing same-page detail modals.
- Kept the shared Team Records component's original two-prop contract (`account`, `records`) and derived the role internally, preventing partial-copy TypeScript errors between the Director caller and shared component.
- Rebuilt Director My Requests with read-only summary cards and a row-level Needs your action table instead of grouped links to another page.
- Review, View and requester-action controls now open the existing shared request-detail modal without leaving the Director dashboard.
- Added `generated/DIRECTOR_OVERVIEW_COPY_FILES.md` with the required manual copy destinations.

## 2026-12-02 — Shared requester presentation

- Manager and Director My Requests now consume the Staff dashboard's exact KPI, action queue, filter, table, status and action-button CSS classes.
- Applied the Staff `referenceType` table class so the payment type sits on a separate line below the reference without text overlap.
- Simplified My Requests tables with white backgrounds and an inline no-results row; removed the showing-count footer entirely so no grey/white strip appears below the table.
- Role-specific data selection remains in the Manager and Director dashboards, while the requester presentation and same-page modal behavior stay visually consistent with Staff.

## 2026-12-03 — Finance processing master-list interface

- Redesigned the existing Finance Pending Processing component as one master queue rather than separate payment-type tabs.
- Added unified stage summary chips, Finance action and payment-type filters, the 12:00/16:00 Director-list banner, stage-coloured statuses, and compact Process, Close, Reconcile and Waiting row actions.
- Added mixed-selection bulk controls that split selected requests into Process, Close and Reconcile batches while continuing to open the existing Finance review modals.
- Requests with uploaded transaction proof leave the displayed queue; the sidebar queue count now follows the active master list.
- This session changed the interface only. The new Finance/Director bank-checker workflow transitions, CSV processing, receipt/report handling and notifications remain follow-on implementation work.
- Added `generated/FINANCE_PROCESSING_COPY_FILES.md` with the two existing-file destinations.
- Kept the pre-workflow Finance status vocabulary in the action filter and row status presentation until the workflow transition work begins.
- Replaced the temporary Felicia banner copy with the existing Maryam/Farid Iskandar Director demo roles.
- Added separate Purpose and Project Name fields to every master-list row, displaying the actual request purpose and providing a single Project Name dropdown filter.
- Refined the Finance master queue bulk-selection footer to match the manager/director pending-approval pattern, and changed Finance row actions to white outlined buttons with dark-blue text and a dark-navy hover/focus state.
- Corrected the Finance row-action CSS specificity against the shared manager table styles, so Process, Close, Reconcile, and disabled Waiting actions now visibly retain the intended white default background.
- Restored the missing `Finance transaction uploaded` Finance-action filter. Completed proof-upload records remain out of the default pending queue but become available when this status is selected, with a green completed badge and View action.
- Standardized Invoice Payment review details through `invoice-payment/shared/invoice-payment-review-details.tsx`. Manager/director review and the Finance modal now render the same left-side Request overview, Invoice and payment, breakdown, embedded e-invoice, and supporting-document sections; the existing Finance action rail and current/next-process panel remain unchanged.
- Restored the Finance review modal header using the manager/director visual language: payment-type tile colors (including green INV, red CA, orange TA, outlined PC, dark CL, and blue PV), status badge, request context, and queue position. This replaces the generic reference-only header removed during Invoice detail standardization.
- Made the main Finance queue card header explicit and self-styled (`FINANCE QUEUE`, `Finance queue`, and the sorting explanation) so it remains visible above the filters instead of depending only on inherited manager queue-header styles.
- Standardized Cash Advance details through `cash-advance/shared/cash-advance-review-details.tsx`. Manager/director review and Finance now share the same left-side request overview, payment account, planned-expense table, and requester/manager/director signature cards; Finance actions, reconciliation decisions, and the current/next-process rail remain unchanged.
- Restored the Cash Advance review modal's derived `canApprove` flag after the shared-details cleanup so signature-dependent Manager/Director approval controls compile and remain correctly disabled when no saved signature is available.
- Standardized Travel Allowance details through `travel-allowance/shared/travel-allowance-review-details.tsx`. Director and Finance now share the same request overview, multi-project allocation summary, By project/By date grouping controls, travel-entry table, and supporting documents; the Finance payment/return action rail and current/next-process panel remain unchanged.
- Corrected the Finance queue stage order: `PENDING_FINANCE_VERIFICATION` is now treated as the initial `Finance processing` step with a Process action. Only `PAYMENT_PROCESSED` advances to `Finance verifying` / `Waiting for Director`.
- Standardized Petty Cash details through `petty-cash/shared/petty-cash-review-details.tsx`. Manager/director and Finance now share the same request overview, office fund/project/approver fields, purpose, staff-paid expense receipt table, and reimbursement total; the Finance payment, proof, release, return, and reconciliation action rail remains unchanged.

# Session update — 03 Dec 2026 (Claims Finance details standardization)

- Follow-up: removed the legacy black `border-top` indicator from the Claims
  details wrapper so the Finance card uses the same neutral border treatment as
  the other standardized payment details.
- Follow-up: removed the obsolete Claims workflow stylesheet import and unused
  `contextLabel` binding after the shared details redesign so the copied source
  passes `@typescript-eslint/no-unused-vars`.
- Standardized the existing shared Claims details component used by Finance, Manager, and Director review pages.
- Replaced the older Claims hero/stacked-section presentation with the same compact approval-modal layout used across PV, INV, PC, CA, and TA:
  - request overview and approval ownership;
  - purpose and justification;
  - consolidated expense/trip table with receipts and total;
  - inline claim-form preview/download;
  - Finance payment record when available.
- Kept the Finance action and current/next-process rail unchanged.
- Reused `claim-review-shared.tsx`; no duplicate Claims details component was added.

# Session update — 03 Dec 2026 (Payment Voucher Finance details standardization)

- Added `PaymentVoucherReviewDetails` to the existing shared PV review-modal
  source and switched the Finance processing panel from its legacy standalone
  details markup to that shared standardized view.
- Finance PV details now follow the same compact layout used for Manager and
  Director reviews: payment overview, purpose/amount in words, recipient data,
  line-item table and supporting-document area.
- Preserved the existing Finance action controls and workflow behavior on the
  right side.
- Removed obsolete Finance-only formatting and account-name helpers after the
  shared view took ownership of the details presentation.

# Session update — 03 Dec 2026 (Finance workflow timeline)

- Replaced the small embedded “Current next process” card with a shared Finance
  workflow timeline used by Invoice, Travel Allowance, Cash Advance, Petty Cash
  and Claims Finance detail modals.
- The timeline now presents the updated operational handoff:
  1. Finance processing;
  2. payment processed and waiting for Director bank approval;
  3. approved in bank;
  4. transaction proof uploaded/closed;
  5. completed.
- Cash Advance includes Finance reconciliation before completion. Petty Cash
  adds reconciliation when its record has entered the reconciliation path.
- Added forward-compatible recognition for `PENDING_DIRECTOR_BANK_APPROVAL`
  and `APPROVED_IN_BANK`, while mapping current `PAYMENT_PROCESSED` and
  `FINANCE_VERIFIED` records onto the new timeline.
- Updated the shared standard status labels to distinguish “waiting for
  Director” from “approved in bank”.

# Session update — 03 Dec 2026 (Finance processed-payment handoff UI)

- Follow-up: the Finance project filter now reuses
  `DIVISION_SELECT_OPTIONS` from the shared payment constants and merges any
  queue-specific values, so the dropdown shows the complete existing project
  list instead of only projects present in the current queue.
- Follow-up: disabled row-level `Waiting` buttons so only the batch banner can
  open the Slack-send modal; imported the existing shared `ListPagination` and
  `useListPagination` for the Finance master table; refined the modal preview
  to match the supplied Estuary/Slack layout with grouped rows, PDF chip and
  Director action previews.
- Follow-up: restored the missing white bordered header card around the Finance
  Pending Processing title, description and four queue-summary chips.
- Standardized the initial Finance action label to **Mark as payment
  processed** across Invoice, Travel Allowance, Cash Advance, Petty Cash,
  Claims and Payment Voucher Finance panels.
- Updated the master Finance queue states and actions:
  - processed payments show `Waiting` and open the Director-send modal;
  - bank-approved payments show `Upload proof`;
  - the stage descriptions distinguish waiting for bank approval from proof
    upload.
- Added a prototype-only **Send payment list on Slack** modal to the existing
  Finance queue. It groups waiting payments by type, shows the list total and
  PDF attachment preview, and simulates sending without an external Slack API.
- After the simulated send, the queue shows a success message and a yellow
  `Waiting for the Director` batch description. Real Slack delivery remains a
  later integration task.

# Session update — 03 Dec 2026 (Payment Voucher sequence correction)

- Follow-up based on the user-selected pasted implementation: restored the full
  Generate Payment Voucher right-side form (payment date, reference, Finance
  remarks, processed confirmation, Generate PV and Reject PV). The standardized
  shared PV details remain on the left.
- Restored Payment Voucher as an exception to the standardized initial Finance
  button: PV now starts with **Generate PV**.
- The selected prototype records payment date/reference/remarks and requires
  payment confirmation during PV generation, then sends the generated PV into
  the external-recipient signature workflow. Final Finance verification remains
  responsible for signed-PV review, proof upload and archival.

# Session update — 04 Dec 2026 (Claims Finance workflow correction)

- Removed the legacy Claims Finance step that verified the Claim and forwarded
  it to the Director for a final approval decision.
- Claims now consistently follow the approved flow: Manager approval → Director
  notified for information → direct Finance processing.
- The Claims Finance action now accepts `PENDING_FINANCE_VERIFICATION` directly,
  shows the payment fields and **Mark as payment processed**, and retains the
  existing return-to-claimant option.
- Updated the Claims repository transition so Finance can process payment from
  either the current direct-Finance state or legacy `APPROVED_FOR_PAYMENT`
  records.

# Session update — 04 Dec 2026 (Slack approval preview refinement)

- Removed **Open Maybank2u Biz** from the Finance payment-list Slack preview.
- The outgoing Slack preview now contains only **Approved in bank** and
  **Return to Finance**. These controls are disabled inside Estuary because
  they represent Slack-only interactive actions.
- The payment-list PDF remains represented as a Slack attachment. Actual Slack
  file upload, Slack-hosted PDF preview and interactive callback handling are
  intentionally deferred until the Slack app integration is implemented.

# Session update — 04 Dec 2026 (Slack integration scaffold)

- Added a server-side Finance payment-list PDF builder. It groups the complete
  batch by payment type and includes reference, requester, project, purpose,
  amount, per-type subtotals and the grand total.
- Connected the existing Finance **Send to Slack** modal to a copy-ready API
  endpoint. Mock mode is the safe default and generates the PDF without making
  an external Slack request.
- Added an opt-in live Slack adapter using Slack's external file-upload flow,
  followed by a message containing only **Approved in bank** and **Return to
  Finance** interactive actions.
- Added a signed Slack interactivity callback route. It validates the Slack
  timestamp/signature and parses the two decisions, but deliberately returns
  `integrationPending: true` until Afiq connects batch decisions to the live
  per-payment repositories and audit records.
- Documented the required environment variables and Slack Interactivity URL in
  `README.md`. No credentials were added.
- Follow-up: copied the `pdf-lib` byte output into a plain `ArrayBuffer` before
  the external Slack upload request, resolving the `BodyInit` TypeScript
  incompatibility reported by the live project.

# Session update — 04 Dec 2026 (Approval queue action buttons)

- Updated the shared Manager/Director pending-approval table action buttons to
  use a white background, dark navy text and a subtle blue-grey border.
- Hover and keyboard focus now invert the action to a dark navy background with
  white text while preserving the existing compact sizing and rounded corners.

# Session update — 04 Dec 2026 (Payment Voucher workflow correction)

- Restored Payment Voucher as a distinct Finance workflow:
  requester submission → Director approval → Manager information → Finance
  processing → payment processed/waiting for Director bank approval → approved
  in bank → Finance generates PV → requester/external-recipient signing loop →
  requester returns the signed PV → Finance verifies and archives.
- Split the previous combined **Generate PV** action. Finance now first records
  the payment information and presses **Mark as payment processed**. The PV
  generation action is unavailable until the Director records **Approved in
  bank**.
- Added `PAYMENT_PROCESSED` and `APPROVED_IN_BANK` PV states, transition rules,
  database transition functions and API endpoints for processed, approved and
  returned-from-bank decisions.
- Updated the Finance master queue so processed PVs show disabled **Waiting**,
  bank-approved PVs show **Generate PV**, and returned signed PVs show **Review
  signed PV**. Non-PV workflows remain unchanged.
- Updated the PV progress timeline with separate Finance processing, Director
  bank approval and Finance PV-generation stages.

# Session update — 04 Dec 2026 (Claims expense columns)

- Split the shared Claims expense-details table into separate **Supplier**,
  **Purpose**, **Account** and **Project** columns.
- Applied the same column structure to both shared Claims detail renderings, so
  Manager, Director and Finance review modals remain consistent.

# Session update — 04 Dec 2026 (Finance overlay footer buttons)

- Reduced the Finance review overlay's **Previous**, **Next** and **Close**
  button text to `12px` while preserving the existing button dimensions,
  spacing and disabled styling.

# Session update — 04 Dec 2026 (Manager/Director workspace routing)

- Fixed Directors being routed into the Manager dashboard when they were also
  assigned to a programme in Administration settings.
- Project-manager detection on the dashboard is now limited to Staff accounts,
  and explicit Director routing runs before Manager/project-manager routing.
- The existing role-specific tabs are preserved: Director has **Org overview**,
  **Team approvals** and **My requests**; Manager has **Team approvals** and
  **My requests**.
- Verified the live demo-account source contains four Director-role users:
  Amir Iskandar, Farid Hakim, Maryam Iskandar and Daniel Lee.
- Follow-up: replaced two legacy fallback comparisons against the narrowed
  `account.role` with `effectiveRole`, resolving the `TS2367` Director
  comparison errors without changing the role-specific dashboard routing.

# Session update — 04 Dec 2026 (PV bulk submission confirmation)

- Updated the shared Multiple Payment Voucher success screen used by both
  manual multiple entry and Google Sheets import.
- Submitted batches now show the corrected PV workflow: Director approval and
  signature, Manager notification, Finance payment processing, Director bank
  approval, Finance PV generation, external-recipient signature, requester
  return and Finance archive verification.
- The workflow summary only appears when the batch contains submitted vouchers;
  draft-only batches retain their existing review-and-submit controls.
- Updated submitted-row actions to say **View request** while unfinished rows
  continue to say **View draft**.
- Redesigned the shared Multiple-PV review page to match the approved compact
  prototype: Enter/Review/Submit progress, readiness counts, condensed voucher
  table, inline validation state and one combined selection/action footer.
- Redesigned the completed batch screen with a clean submitted-voucher table,
  **Create more vouchers** / **View in My Requests** actions and a four-step
  summary of the full PV workflow. The optional full-workflow link is omitted.
- Focused `tsconfig.pv-database.json` verification reached two existing errors
  in the separate live project: its status-badge map lacks `PAYMENT_PROCESSED`
  and `APPROVED_IN_BANK`, and its staff signed-PV panel imports a missing
  `downloadDataUrlFile` export. No diagnostic pointed to the redesigned bulk
  review or confirmation files.
- Refined the successful bulk-PV state: the creation-method header is hidden,
  both follow-up actions now sit inside the Submitted vouchers card beneath the
  table, and the four-step connector runs between markers without crossing the
  workflow labels.
- Hid the same redundant creation-method header on the bulk review screen; its
  own breadcrumb, title, progress indicator and Change method action remain.
- Added a dedicated clipped, rounded wrapper to the submitted-voucher table so
  the header and final row visibly respect the table radius.

# Session update — 04 Dec 2026 (Invoice submission confirmation)

- Updated the Invoice Payment post-submission confirmation to remove the old
  Director-review dependency.
- The confirmation now shows Manager approval → Director notified for
  information → Finance processing → Director bank approval → Finance proof
  upload/close → completed.
- Updated the confirmation explanation and footer note so they state that the
  approved Invoice goes directly from the Manager to Finance.
- The focused Invoice TypeScript check reported no diagnostic in the changed
  confirmation files. It remains blocked by existing Travel Allowance record
  type mismatches plus the previously documented PV status-badge omissions in
  the separate live project.

# Session update — 04 Dec 2026 (Cash Advance confirmation numbering)

- Preserved the existing seven-stage Cash Advance confirmation workflow.
- Added explicit sequential numbers to the Manager, Director, Finance,
  transaction-proof, reconciliation and completed stages; the completed
  submission stage continues to display a checkmark.
- Restored visible text color for pending-stage markers, which previously
  rendered their content transparently.
- The focused Cash Advance TypeScript check reported no diagnostic in the
  changed confirmation files. The scaffold remains blocked by its unavailable
  `vitest` types and the existing live-project PV status-badge omissions.

# Session update — 04 Dec 2026 (Petty Cash submission confirmation)

- Updated the Petty Cash post-submission confirmation so Staff requests show
  Manager notification for information followed by Director approval, rather
  than mandatory Manager approval.
- Added the current Finance workflow stages: Finance processing, Director bank
  approval and Finance proof upload/close before reconciliation and completion.
- Kept the confirmation role-aware for Manager, Director and Finance requesters,
  with sequential numbering generated from each role's applicable stages.
- The focused Petty Cash check reported no diagnostic in the changed
  confirmation component. It remains blocked by unavailable `vitest` types, a
  pre-existing missing `isProjectManagerAccount` export and the existing PV
  status-badge omissions.

# Session update — 04 Dec 2026 (Claims submission confirmation)

- Preserved the approved Claim routing of Manager approval followed by Director
  notification for information and direct Finance processing.
- Split the old combined Finance/payment-proof stages into Finance processing,
  Director bank approval and Finance proof upload/close before completion.
- Updated the confirmation's current-stage mapping, next-reviewer copy and
  status-specific header messages for processed and proof-uploaded Claims.
- The focused Claims check reported no diagnostic in the changed confirmation
  component. It remains blocked by a pre-existing obsolete `directorId` field
  in the Claims validation test and the existing PV status-badge omissions.

# Session update — 04 Dec 2026 (Travel Allowance submission confirmation)

- Updated Staff Travel Allowance confirmation so the Manager is shown as
  notified for information and the Director is the active approver.
- Added Finance processing, Director bank approval and Finance proof
  upload/close before completion; Manager-created requests skip only the
  redundant Manager-notification stage.
- Updated the status badge, next-reviewer summary, stage counts and footer copy
  to match the revised flow.
- The focused Travel Allowance check reported no diagnostic in the changed
  confirmation files. The scaffold remains blocked by unavailable `exceljs`
  and `vitest` dependencies plus the derived Google Sheet implicit-any errors.
# Session update — 05 Dec 2026 (Travel Allowance routing)

- Follow-up: added persisted APPROVED_IN_BANK and a bank-decision API for the
  assigned Director to approve or return processed TA payments to Finance.
- Finance cannot upload proof while PAYMENT_PROCESSED; proof requires bank
  approval. The Finance queue changes Waiting to Upload proof accordingly.
- Corrected proof mapping to read UPLOAD_TRANSACTION_PROOF metadata. Updated
  Director and requester histories and the Finance progress stages.
- Updated canonical source and legacy top-level TA copy files. Use canonical
  generated/src paths for manual copying. Slack callback wiring remains the
  existing deferred integration, not a live Slack implementation.
- Focused TA TypeScript check: only existing exceljs/vitest dependency and
  Google Sheet implicit-any errors; no changed TA-file diagnostics reported.
- Earlier pending-Manager TA records retain their legacy workflow until
  resubmission; no database migration has been executed in this scaffold.

- New and resubmitted Travel Allowances now route directly to the assigned
  Director for both Staff and Manager requesters. The Manager step is retained
  as BYPASSED history, rather than an active approval requirement.
- Existing pending Manager records are not migrated by this source change.
- The follow-up above completes bank approval, return-to-Finance actions,
  Finance queue/proof guards and the Director/requester/Finance trackers.
- Verification: checked that the removed isManagerRequest variable has no
  remaining references in the repository. Runtime/lint verification unavailable
  in this copy-ready scaffold.

# Session update — 05 Dec 2026 (Invoice bank approval workflow)

- Preserved Manager approval → direct Finance routing, with Director information
  retained as workflow history. Added persisted APPROVED_IN_BANK state and
  bank-decision API for assigned-Director approval/return to Finance.
- Proof upload now requires APPROVED_IN_BANK. Processed requests remain Waiting;
  bank-approved requests become Upload proof in the Finance master queue.
- Added Director bank controls and updated Invoice/shared/requester/Finance
  progress histories to include bank approval and proof upload/closure.
- The new endpoint accepts directorId, decision (APPROVED_IN_BANK or
  RETURN_TO_FINANCE), and a required return reason. Slack callback connection
  remains deferred to Afiq, as with TA. No live database migration was run.
- Canonical files are under generated/src; invoice-payment-types.ts is synced
  for the existing focused TypeScript configuration.
- Focused TypeScript verification includes the new bank endpoint and canonical
  tracker. Initial check reported only unrelated live TA field mismatches and
  PV status-badge omissions; no Invoice diagnostics. No runtime/bank execution
  or Slack delivery was performed.

# Session update — 05 Dec 2026 (Claims bank approval workflow)

- Added APPROVED_IN_BANK and assigned-Director bank approval/return actions.
  Bank decisions require active Director membership. Returns restart Finance
  processing; proof upload is now guarded by APPROVED_IN_BANK.
- Finance master queue includes bank-approved Claims and shows Upload proof;
  processed Claims remain Waiting. Updated Finance success copy and Director
  controls; shared Claim history now follows Manager → Director information →
  Finance processing → bank approval → proof/close → completed.
- Corrected Director list visibility for assignments stored in CREATE/RESUBMIT
  snapshot metadata, without adding an extra request approval stage.
- Slack callback integration remains deferred. New bank-decision endpoint is
  ready for the later integration. No live data migration was executed.
- First focused TypeScript check reported only the existing validation.test.ts
  obsolete directorId field and live PV status-badge omissions; no changed
  Claims diagnostics. Final check also covers the Director visibility query.

# Session update — 05 Dec 2026 (Cash Advance bank approval and reconciliation)

- Preserved Manager signature → Director signature → Finance processing. Added
  APPROVED_IN_BANK, assigned-Director bank-decision endpoint/API and Director
  controls; active Director membership is required. Bank returns restart Finance.
- Proof upload requires bank approval; processed advances remain Waiting in
  Finance. After proof, Finance releases to PENDING_RECONCILIATION; only the
  requester submits reconciliation, then Finance reviews/completes or returns it.
- Corrected CASH_ADVANCE_RECONCILIATION_DAYS from 14 to 30 calendar days.
  Deadline is payment date + 30; bank approval records it and release retains
  the same date basis. Reconciliation corrections do not restart the deadline.
- Added due-date copy to requester edit/review and both approval/lifecycle
  histories, including Director bank approval and Finance proof/review stages.
- Fixed proof mapping to read UPLOAD_TRANSACTION_PROOF and Finance actor mapping
  to read PAYMENT_PROCESSED. Fixed false returned notifications during payment.
- Source is copy-ready only. Slack callback wiring and live data migration are
  not executed. Previously released records with a persisted 14-day deadline
  require a separate data update; new releases use the 30-day policy.

# Session update — 05 Dec 2026 (Petty Cash bank approval and reconciliation)

- Added APPROVED_IN_BANK, bank-decision API/repository action and assigned
  Director controls. Active Director membership is required; bank returns
  restart PENDING_FINANCE_PAYMENT. Finance proof upload requires bank approval.
- Finance master queue includes approved-in-bank Petty Cash. Processed requests
  remain Waiting, then Upload proof. Existing cash release/ledger accounting,
  requester reconciliation and Finance verification/return/completion remain.
- Added reconciliationDueAt from original MARK_PAID release timestamp plus
  24 business hours. Policy uses Malaysia time, Mon-Fri 09:00-17:00; weekends
  excluded. Holiday dates are supported by the helper but no holiday source
  is wired. Reconciliation corrections do not reset the release timestamp.
- Updated requester reconciliation form and both lifecycle/approval histories
  with due date, bank approval and Finance proof/reconciliation review stages.
- Deadline helper passed three explicit weekday/Friday/weekend cases via
  transpiled TypeScript. Slack callback integration remains deferred. No live
  bank action or data migration was executed.

# Session update — 05 Dec 2026 (Payment timing audit)

- Read-only source audit: workflow transitions are updated, but process timing
  remains partially implemented. No payment source changes in this audit.
- PV/INV/PC/CA approval tracker due helpers add 24 elapsed hours and shift weekend
  dates, while progress uses 24*60 business minutes. They are inconsistent.
- PV/INV/PC timers stop at payment-date/paid fields rather than proof-upload or
  completion timestamps. CA payment timing starts at Director approval, not
  requester submission, contrary to the latest timing requirement.
- CA stores payment-date +30 calendar-day reconciliation deadline, but does not
  track Finance final verification against that same deadline end-to-end.
- Claims 15th/30th run is UI-derived from claimDate; backend payment is manual.
  February 30 rolls into March and old Claims keep past target runs.
- TA backend derives the weekday before earliest travel date, skipping weekends
  only; no holiday source or backend scheduling/enforcement was found.
- PC reconciliation calculates 24 working hours from original cash release,
  Mon-Fri 09:00-17:00 MYT, without configured holidays. Corrections preserve it.
- Latest requirement's completed milestone for PV/PC needs clarification against
  external-signature/reconciliation stages; payment-proof SLA should be tracked
  separately from final archive/reconciliation completion.
# Session update — 05 Dec 2026 (PV submission-to-proof timing)

- PV deadline now uses 24 working hours from persisted submitted_at, Mon-Fri
  09:00-17:00 Malaysia time; after-hours/weekend submissions roll to work time.
- Tracker's achieved milestone is first stored PAYMENT_PROOF evidence timestamp,
  not paymentDate. Later replacements/archive do not restart or overwrite that
  first-upload SLA timestamp. Timer is visible beyond approval view.
- Added multipart proof upload after bank approval and before PV generation,
  private file storage + document/evidence + workflow event. Filename selection
  alone no longer satisfies generation/archive proof requirements.
- Finance can retrieve stored proof through the private finance endpoint.
  Signed-PV/archive stages retain the already-uploaded proof; legacy final-stage
  records can upload there. Existing filesystem private-storage configuration
  follows Claims convention. No live database or storage writes were performed.
- Focused deadline checks passed weekday, Friday, weekend and after-hours cases.
  Initial TypeScript check had existing live PV status-badge and downloadDataUrlFile
  export errors; expanded check includes the new route and canonical UI files.
- Holiday array supported by timing helper; no holiday source wired. Late proof
  uploads remain allowed and can be reported as overdue instead of being blocked.

# Session update — 05 Dec 2026 (Invoice submission-to-proof timing)

- Invoice now exposes submittedAt, paymentProofDueAt and paymentProofUploadedAt.
  The start is the first CREATE transition (original submission), falling back
  to submitted_at/created_at for legacy records. Resubmission does not restart it.
- Uses the same pure payment-timing helper as PV: 24 working hours, Mon-Fri
  09:00-17:00 MYT. Existing first UPLOAD_TRANSACTION_PROOF event stops the timer;
  payment date, bank approval and later closure do not satisfy the milestone.
- Updated shared approval tracker, Finance embedded deadline copy and full-page
  progress, plus payment-record deadline/proof timestamp. The first proof event
  remains the SLA endpoint even if later events update the record.
- Synced legacy invoice-payment-types.ts for focused checks. Four shared-helper
  deadline cases passed. Focused TypeScript check reports only unrelated live
  TA fields and PV status-badge errors, with no Invoice diagnostics.
- Existing proof upload/storage remains in use. Public-holiday source and live
  runtime verification remain unavailable. No database migration was executed.

# Session update — 05 Dec 2026 (Petty Cash payment timing)

- Added original submittedAt, paymentProofDueAt and first paymentProofUploadedAt
  derived from workflow history. Payment deadline uses PV shared helper:
  24 working hours from original CREATE/submission, Mon-Fri 09:00-17:00 MYT.
- Only transition into TRANSACTION_PROOF_UPLOADED with nonempty saved proof link
  satisfies payment SLA; initial payment-date/reference/link entry does not.
- Preserved separate reconciliation deadline: original MARK_PAID cash release
  +24 business hours. Corrections/resubmission do not restart either clock.
- Updated approval/requester timelines and embedded Finance deadline copy; proof
  timestamps no longer use payment-date or record-update times.
- Eight weekday/Friday/weekend/after-hours calculations passed across payment
  and reconciliation helpers; independent submission/release clocks also passed.
- Initial focused TypeScript check had only existing vitest, administration
  isProjectManagerAccount export, and live PV status-badge errors. No changed
  PC implementation diagnostics. Holiday source remains unconfigured.

# Session update — 05 Dec 2026 (Cash Advance timing)

- Payment SLA now starts at original CREATE/submission and ends at actual
  APPROVED_IN_BANK server timestamp. Finance processed/pending bank approval
  does not count as payment made. Uses shared 24-working-hour MYT helper.
- Added submittedAt/paymentDueAt/paymentMadeAt/reconciliationDueAt fields.
  Reconciliation deadline is payment-made timestamp +30 calendar days, including
  requester work AND final Finance verification. Only COMPLETED/completedAt
  satisfies it; requester submission alone does not stop the clock.
- Bank approval saves the precise 30-day due timestamp; release, corrections and
  resubmission preserve this basis. Legacy PAY_BY_FINANCE timestamp is supported;
  records without reliable payment timestamp retain available stored due data.
- Updated both trackers, common details, requester edit/review guidance and
  Finance reconciliation review with the shared final deadline and time of day.
- Three business-hour cases and three calendar-day year/month/leap boundaries
  passed. Adjusted focused tsconfig alias to resolve shared timing helper.
- No live bank actions/migrations executed. Late actions remain allowed and
  overdue is reported by timelines; holidays remain unconfigured.

# Session update — 05 Dec 2026 (Claims semi-monthly timing)

- User selected Kuala Lumpur + national public holidays. Added pure payment
  calendar for 15th/30th, using February month-end instead of overflowing into
  March. Runs shift repeatedly past weekends and configured holidays, including
  observed replacements and cross-month shifts, in Malaysia timezone.
- Seeded 2026/2027 KL/national dates; sources BKPP holiday schedules, official
  government calendars, UPNM 2026/27 calendar and government 2027 holiday tables.
  Calendar must be maintained for special announcements/future years. Backend
  blocks processing years without coverage and surfaces a calendar warning.
- Repository exposes paymentRunAt and warning; pending requests use upcoming
  eligible run rather than old claimDate. Processed records retain the recorded
  payment date. Finance defaults to that run and API validates valid run dates.
- Shared details/tracker and confirmation use the same backend/calendar dates.
  No automatic bank transfer or recurring job is introduced; Finance still
  processes payments through existing manual bank workflow.
- Ten run-date scenarios plus invalid-date, consecutive-holiday and calendar
  coverage checks passed. TypeScript has only existing obsolete directorId test
  and live PV badge omissions, with no changed Claims diagnostics.

# Session update — 05 Dec 2026 (TA holiday-aware payment timing)

- Added pure travelAllowancePaymentTarget helper: earliest travel date across
  all entries minus one working day, repeatedly skipping weekends and the shared
  Kuala Lumpur/national holiday calendar from Claims. Cutoff is 17:00 MYT.
- Repository now exposes paymentDueAt/paymentMadeAt/paymentCalendarWarning.
  Payment-made timestamp comes from first APPROVED_IN_BANK event, not the
  Finance-entered payment date. Updated Director/requester deadlines accordingly.
- Finance, supporting request details and confirmation explain the holiday-aware
  target. Unconfigured travel/payment calendar years warn in views and block
  initial Finance processing/bank approval until the calendar is maintained;
  returning payment to Finance remains allowed.
- Existing calendar covers 2026/2027; no duplicated holiday list. Travel dates
  before that coverage or future years need verified calendar additions.
- Nine weekday/weekend/holiday-chain/year-boundary/multiple-date cases passed,
  including MYT cutoff, invalid inputs and unsupported-year checks. Focused
  TypeScript reported only existing exceljs/vitest and Google Sheet typing errors.
- No live bank actions or database migration performed. Late payment remains
  recordable and timelines show overdue rather than blocking reconciliation.

# Session update — 05 Dec 2026 (Cross-payment workflow/timing audit)

- Source audit only; no payment implementation changes. Six representative
  cross-payment helper regression checks passed.
- Confirmed core bank-approval/proof/reconciliation stages and new deadline
  fields are present. Cannot mark the complete system fully aligned:
  1. PV resubmission overwrites submitted_at; mapper uses that value, restarting
     the supposed original-submission SLA.
  2. Finance dashboard/status predicates in data/dashboard/finance-dashboard-api.ts,
     app/beta/dashboard/page.tsx and sidebar-action-counts.ts omit APPROVED_IN_BANK.
  3. Finance dashboard still calculates CA reconciliation as updatedAt +14 days.
  4. CA manager-preview API/repository path advances approval without a signature.
  5. PC Manager-created requests route directly to Finance; Director is preview
     only on this role path, unlike the general Director-approval workflow.
  6. TA Manager detail page retains old mandatory Manager-review progress copy.
- Known deferred limitations: Slack callback returns integrationPending; Claims
  validates the recorded run date but does not schedule/execute bank payments;
  24-hour PV/INV/PC/CA helpers are not connected to KL holiday list; Claims/TA
  holiday coverage is 2026/2027. Source audit does not verify manually copied live
  code, database migrations or browser/end-to-end execution.

# Session update - 05 Dec 2026 (Director Notified to you)

- Added Notified to you filter in shared Director Team approvals activity,
  reusing existing Manager filter/New badge CSS and overlay View behavior.
- Director informational records are other requesters' Manager-approved Invoices
  and Claims in Finance or later states. Manager notification rules unchanged.
- New count and row badges use Director eligibility, not managerViewed. Viewing
  a request clears its New badge within the mounted activity view, matching the
  existing Manager local-state behavior. No cross-browser seen persistence added.
- Updated only copy-ready generated files; live VS Code project left untouched.
- Fixed existing missing directorNeedsApproval import in Director overview.
  Dashboard TypeScript check otherwise reports existing admin export, Finance
  mapping, validation-test dependencies/fields and PV status-badge errors. No
  diagnostics reported in the new filter/mapping implementation files.

# Session update - 05 Dec 2026 (Personal payment tracker)

- Replaced personal stats with shared payment tracker in Staff/Finance personal
  overview and Manager/Director My requests. Kept Needs your action and existing
  detail overlays. Only copy-ready files changed; live copying remains manual.
- Tracker reads existing request deadline APIs, uses arrow/dot navigation,
  empty/loading/error states, role-independent shared styling, and excludes
  paid/reconciliation/signature work. No unsupported reminder messages shown.
- Dashboard TypeScript reported only existing admin export, Finance record
  mapping, test dependency/field, and live PV badge issues; no diagnostics in
  the tracker or the two updated personal overview components.


# Session update - 06 Dec 2026 (Payment tracker loading)

- Kept the shared calendar migration/activation pending for Afiq. This session
  changes only tracker UI/loading, with no calendar/workflow dependencies added.
- Tracker reuses successfully loaded timing within its mounted view and preloads
  only the next two cards. Account, record updatedAt and action revision remain
  part of cache identity so payment actions trigger fresh requests.
- First loads still wait for the server. Replaced plain loading text with a
  compact skeleton matching deadline-card geometry; added screen-reader status,
  aria-busy and reduced-motion support. Prefetch failures retry on selection.
- Copy only personal-payment-tracker.tsx and its module CSS for this update.
  Live project copying remains manual.

# Session update - 06 Dec 2026 (Needs your action button colours)

- Removed the row-position CSS rule that made every action button except the
  last row navy. Action buttons now use white/dark-blue by default and navy/white
  on hover across Staff, Finance personal view and Manager/Director My requests.
- Scoped selectors to direct table-cell children so nested overlay controls do
  not inherit the table action styles. Preserved dimensions and rounded corners;
  added keyboard focus outlines. Only staff-dashboard.module.css needs copying.
- Calendar activation/migration remains pending for Afiq; no workflow changes.

# Session update - 06 Dec 2026 (Separate petty cash office views)

- Reworked existing petty-cash-overview.tsx and petty-cash.module.css around the
  prototype: office tabs, one office summary, office/month ledger, six sortable
  headers, transaction filters and pagination. Staff/Manager/Director are
  view-only; Finance gets Add top-up in a same-page modal.
- Added POST to the existing ledger endpoint and client API, using existing
  PettyCashFloat/PettyCashEntry/AuditEvent tables. No migration. Server requires
  active FINANCE_ADMIN membership, validates amounts/dates/files, and uses an
  idempotency key plus advisory/float locks to protect top-up recording.
- Preserved monthly allocation policy; fixed carry-forward double counting in
  moneyIn/percentage. Pending verification is office/month scoped. Sorting
  retains each row's original chronological running balance.
- Optional attachment reuses receipt_url data URLs with MIME/header/size checks;
  data receipts preview in a modal. Top-up includes focus/keyboard handling,
  duplicate-submit guard, success feedback and selected-month balance preview.
- Copy six source files listed in
  generated/PETTY_CASH_OFFICE_LEDGER_COPY_FILES.md. Test and local verification
  tsconfig are optional; live copying remains manual.
- Focused TypeScript passed; targeted ESLint passed; nine mocked repository and
  server-rendered role/modal checks passed. Inspected fixture overview/modal
  screenshots in headless Chrome. Real database concurrency/live UI not tested.
- Shared Claims/TA calendar implementation and migration remain pending for
  Afiq. Do not include those calendar files in this petty cash copy set.

# Session update - 06 Dec 2026 (Petty cash filters)

- User clarified that default All transactions means all transaction types for
  the selected office, not a combined all-offices/all-months ledger.
- Removed Money in/Money out selector. Filter row is Office, Project Name and
  Month; Office dropdown stays synchronized with header tabs. Project defaults
  to All projects and sorting/pagination continue to apply to matching rows.
- Reused shared DIVISION_SELECT_OPTIONS and added actual stored/source request
  project codes to ledger data. Project filtering matches ledger entries while
  preserving their running balances and office/month closing balance. Unassigned
  top-ups/carry-forward appear under All projects; no guessed project assignment.
- Four revised source files: overview TSX, petty-cash.module.css, petty-cash types
  and repository. Existing top-up API/client files from the prior six-file copy
  set remain required but unchanged. No schema change or calendar dependency.
- Focused TypeScript and twelve ledger/role/filter regression checks passed.
  Copy guide updated; live copying remains manual. Calendar migration stays
  pending for Afiq.

# Session update - 06 Dec 2026 (Two petty cash cards / All offices ledger)

- Latest prototype supersedes the earlier single-office tab/selected-month
  design: two permanent Penang/KL cards, each with its own Finance-only top-up
  button, plus a combined ledger defaulting to All offices/All projects/All months.
- Office filter has All offices, Penang and KL. Project uses existing shared
  options. Months derive from recorded dates. Filters never change card totals;
  removed the combined closing-balance footer and added sortable Office column.
- Extended existing ledger GET/client/repository to accept omitted month or ALL
  and read full recorded history. All-history does not generate synthetic
  allocations/carry-forwards; old month-specific reads retain their fallback.
  Row balances are computed separately per office; MYT dates and occurredAt
  preserve correct month selection and same-day ordering.
- Office-card top-ups retain server Finance authorization/idempotency, target
  the clicked office and preview its full balance. No SQL/schema change and no
  dependency on the pending Claims/TA holiday calendar.
- All six files in generated/PETTY_CASH_OFFICE_LEDGER_COPY_FILES.md are updated
  and must be copied manually, including API client and ledger route for ALL.
- Focused TypeScript and targeted ESLint passed; fifteen mocked repository and
  server-rendered UI regression checks passed. Visually inspected headless
  fixture screenshot of the two-card combined-ledger layout. No live DB changes.
