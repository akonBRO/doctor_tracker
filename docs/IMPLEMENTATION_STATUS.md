# Implementation status

## Bangladesh demo records

Added 20 fictional doctors and 80 fictional patients to the hosted database, with exactly four demo patients assigned to each doctor. The records cover 19 districts across all eight Bangladesh divisions and include Bangla patient names. Example email addresses identify the imported records.

Rehearsed the batch against a disposable replica set, verified that rerunning it creates zero duplicates, and confirmed the counts, assignments, and directory search against the hosted database after the transaction committed. The batch used application schemas and model validation. No individual records are stored in Git.

The follow-up removes the demo suffixes from names and formats the sample contacts as Bangladeshi `012` numbers. The UI shows these exact placeholder numbers as plain text. Registration and edit forms continue to apply the normal phone validation rules. The data update was rehearsed twice against a disposable replica set, with zero changes on the second run. [Bangladesh national numbering plan, Schedule C](https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-btrc/2024/12/134cba7c883049d29d83e8be39bef28b.pdf#page=69).

Vercel deployed `106db32` before the production data update. Post-commit database verification confirmed all 20 doctor records and 80 patient records have the revised names and numbers, with four patient assignments per doctor. The hosted readiness endpoint returned HTTP 200. All 265 local tests, typecheck, lint, formatting, production build, and the phone-link rendering check passed.

## Administrator management

The first accepted invitation creates the sole super administrator. A partial unique MongoDB index enforces that role across concurrent signups. Enrollment still requires MFA before workspace or administrator-management access. Applying production indexes also assigns the earliest registered administrator on databases with legacy accounts and no super administrator.

The themed **Administrators** panel lets the super administrator create and revoke invitations and disable or enable regular accounts. Disabling an account revokes its sessions and clears pending MFA challenges. Regular administrators retain access to the doctor, patient and analytics workspace. Invitation links stay private and can be shared through the clipboard or the user's mail client.

Local verification passed all 264 unit and integration tests. The production-mode desktop and 320px browser runs passed all four browser tests, including invitation creation, the prefilled email draft, revocation, and accessibility checks on the panel. Typecheck, lint, formatting, and the standalone production build also passed.

Vercel deployed `de7919c` from GitHub after the production Atlas index was prepared. Live readiness returned HTTP 200, the management API rejected anonymous access, and `/admin` redirected the browser to login. The initial invitation was created and verified as pending in production. Its recipient will complete registration and MFA.

## Vercel deployment

The Vercel project `doctor-tracker` uses the repository root and deploys the standalone Next.js frontend and Express API as separate Vercel Services. Both serve one HTTPS origin. The web server reaches the Express identity endpoint through a deployment-scoped service binding. Node.js 22 is selected in project settings.

The project uses a new MongoDB Atlas Free database in Singapore. Production credentials are scoped to the Vercel Production environment. The existing development database and local `.env` files were not used for this deployment. Preview environments need separate credentials and a separate database to exercise authentication.

The Atlas database preparation command completed with `--apply-indexes --vercel`. This mode also creates the TTL index for MongoDB-backed API rate limits. It leaves existing indexes and data intact. Scale-out shares the existing rate budgets between Express instances. The native deployment keeps its single-process configuration and in-memory stores.

The owner granted the Vercel GitHub App access to `akonBRO/doctor_tracker`. Vercel built `cff7008` from the `main` branch and assigned the [production URL](https://doctor-tracker-nine-beige.vercel.app). Vercel reported both services in Singapore. The live login page, Express liveness and Atlas readiness returned HTTP 200. Live checks confirmed host-only secure CSRF cookies, rejection of requests without CSRF, and validation of a form submitted with a valid CSRF token. Headless Edge verified login redirects for absent and invalid sessions. The invalid session check exercised the Next.js service binding to Express. The initial launch used an empty database.

All 261 local unit and integration tests passed, including concurrent shared rate limits. Typecheck, lint, formatting, the Vercel-mode Next.js build, and the standalone production build passed. The web proxy applies the HTTPS CSP upgrade directive on Vercel as it does for explicitly configured HTTPS on standalone deployments.

## Stage 7 — concrete infrastructure preparation (Phase A)

Prepared 10 November 2026 from clean synchronized `main` at `374634b568f758fcb79a64bf600caac309950c41`; the selected remote remains `akonBRO/doctor_tracker`. The prior exact-SHA Stage 6 Actions run 42696912283 was independently confirmed successful. No production provisioning, spending, DNS, real certificate issuance, GitHub environment/secret, Atlas operation, schema/model change or key rotation was performed. Developer environment files are preserved and privately fingerprinted.

### Prepared and verified

- Compared a single VPS, managed application hosting and containers using dated primary sources. Recommend DigitalOcean Singapore SGP1 4 GiB/2 vCPU, Ubuntu 24.04, Caddy → private Next → private Express → existing verified-TLS Atlas. Published VM $24/month plus proposed daily host backup $7.20 = $31.20 before Atlas/domain/tax/overages. Actual routing, sizing and provider checkout remain approval inputs.
- Added review-only Caddy 2.11.9 and hardened systemd templates with separate non-root identities, root-only secret-file plan, bounded restarts/graceful stop and initial resource limits. No service is installed or started outside disposable fixtures. Managed Render rolling overlap conflicts with current memory rate stores; one API process and serialized maintenance releases remain mandatory.
- Added explicit-SHA source packaging with archive/lockfile hashes and a manifest that states deployment is unauthorized. Private/generated tracked filenames, links/submodules and output overwrites fail closed. Local source packaging does not deploy, provide secrets or build real-domain runtime artifacts.
- Extended the existing operational harness to use actual pinned Caddy and added numeric-only test resource samples. CI retains the full operational suite through this real proxy, plus systemd structural verification; no deployment workflow, permission or cloud credential is added.
- Added fixed, sanitized rejection-action metadata for login/signup/MFA/refresh/logout, with privacy coverage. No authentication, authorization, MFA, CSRF, rate budget, patient/doctor data contract, UI, font, branding or screenshot changed.
- Prepared the [Stage 7 delivery evidence](STAGE7_PRODUCTION_DEPLOYMENT.md), [infrastructure and complete secret/configuration inventory](PRODUCTION_INFRASTRUCTURE.md), [backup/recovery runbook](BACKUP_RECOVERY_RUNBOOK.md) and [serialized release/rollback](PRODUCTION_DEPLOYMENT_RUNBOOK.md#serialized-native-release-and-rollback). The [approval gate](DEPLOYMENT_READINESS.md) now names concrete missing owner inputs.

### Verification and limits

- Fresh baseline: **249/249** unit/integration tests. Final Stage 7: **259/259 in ten files**, 60.63s; all original coverage retained, nine preparation cases and one auth-log privacy case added.
- Typecheck, lint, formatting and isolated production build passed. Full and production-only dependency audits: **zero vulnerabilities**. No runtime dependency or lockfile changed.
- Real Caddy operational rehearsal: **16 local Windows checks passed**, retaining all prior operational checks. Linux CI additionally tests actual SIGINT (17 checks in that path); Windows forced cleanup is not POSIX signal evidence. Includes actual HTTPS auth/MFA/cookies/refresh/CSRF/CORS/CRUD/Bengali/analytics/logout, restored encrypted MFA login, DB outage recovery, source-map absence, canonical Host/redirect, forwarding spoof/rate-budget and edge failure-log checks.
- WSL Ubuntu 24.04 unit syntax verification passed with actual Linux Caddy and an explicitly labeled executable stand-in for absent WSL Node. This does not prove cgroup/filesystem enforcement or runtime startup under systemd. CI checks with actual Node; real-host enforcement is a Phase B gate.
- Node-only rehearsal resource samples: healthy source API 162.3 MiB peak / 608 ms sampled CPU, restored API 164.9 MiB / 624 ms, Next runtime 132.4 MiB / 640 ms; largest individual build-process peak 263.1 MiB. These short Windows observations exclude whole-host/edge/browser/database resources and are not capacity guarantees.
- All **15 production E2E checks passed** at the five required widths. Dedicated 200/4,000 quality check: **one passed** (31.7s test / 38.3s runner), retaining exact Stage 5 asset sizes; observed API medians 9.34?41.87ms, not a production SLA. Development dashboard/Strict Mode: **three passed** at 1440/375/320px. A trace-proven picker focus race in the browser helper was synchronized without changing the UI or weakening validation. Existing screenshots remain unchanged; accessibility evidence is automated coverage rather than manual screen-reader certification.

Public TLS/DNS, actual Atlas permissions/backup/PITR, protected durable backups, key escrow access, timed cloud restore, actual RPO/RTO, alert delivery, host hardening/reboot/resource enforcement and Bangladesh/Atlas routing remain **unverified**. Proposed RPO ≤1 hour / RTO ≤4 hours require owner acceptance and a successful isolated cloud drill. Host backup does not include Atlas. No production data or clinical workflow was used for testing.

The user's Stage 7 section 17 requires a mandatory stop for explicit approval after safe preparation. The final handoff records the exact pushed SHA/CI run and source-archive identity. Phase B is not authorized by this repository update or its green checks. Earlier-stage records below are historical.

## Stage 6 — operational hardening and release preparation

Implemented 9–10 November 2026 from `a623f0ae60235326c7d72f1e3d596f4796e57e8c`, initially clean and synchronized on `main`. This is repository readiness work. No application deployment, paid provisioning, DNS/hosting/GitHub-secret change, live credential rotation, Atlas seed/index/restore operation or schema migration was performed. Existing API/web environment contents are preserved and verified privately by SHA-256 comparison.

### Implemented

- Production API configuration requires explicit proxy hops and `API_INSTANCE_COUNT=1`, exact HTTPS origin, Secure cookies, named database and verified MongoDB TLS. Unsafe TLS, larger declared concurrency and PM2 instance configurations fail. A declared process count cannot detect an undisclosed second host; hosting must enforce the topology.
- Production API `start` consumes injected environment and requires production mode; `start:local` explicitly retains local env-file startup. No runtime dependency was added.
- Production startup verifies required indexes without creating/syncing/dropping them and disables automatic collection creation. A separate privileged CLI requires `--apply-indexes`; it is not automatically run against Atlas. Current schemas/index definitions are unchanged.
- Web build/start requires explicit origins/HTTPS and rejects mismatches between runtime API origin and built rewrites, or HTTP/HTTPS security-header transport. Explicit local HTTP opt-in is restricted to loopback origins. Server identity checks use the same validated configuration.
- Route-type generation explicitly uses development mode in its own child process, so plain local `npm run typecheck` works with unchanged HTTP development settings. Build/start production validation is unaffected; this compatibility issue was found and corrected during final handoff checks.
- API lifecycle now has dependency-aware readiness (`/health/ready`, legacy `/health`), process liveness (`/health/live`), draining state, bounded HTTP/pool behavior, coalesced shutdown, deadline/disconnect failure handling and sanitized database/lifecycle events. Existing rate budgets and uncertain-write safety remain.
- The recommended architecture is one HTTPS browser origin through a trusted edge to private Next/Express, initially one API process. CI stays verification-only and now includes operational rehearsal and production-only audit; no automatic deployment workflow or infrastructure resource is introduced.
- The runbook covers environment inventory, proxy/TLS, manual approval, index preparation, invitation operations, monitoring, backup ownership/RPO/RTO, isolated restoration, rollback and incidents. Documentation does not substitute for live exercises.

### Verification record

- `npm test`: **249 passed in eight files** (81.81s), retaining the original 214 and adding 24 API deployment/lifecycle plus 11 web configuration cases. Coverage includes malformed configuration, TLS/process policy, host-only cookie flags, proxy budgets, liveness/readiness and active-response/deadline/error shutdown behavior.
- `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` passed using explicit isolated origins and loopback HTTP opt-in. An initial test fixture typing error and a formatting warning were corrected before successful checks; unsuccessful exploratory runs are not counted as passing evidence.
- After correcting local route-type generation, plain `npm run typecheck`, lint and formatting passed without release-origin overrides. A direct production build with HTTP origins and no opt-in was correctly rejected, then the approved loopback test build passed. The initial pushed CI run failed before any job started with a GitHub internal-server-error annotation; final exact-SHA CI is reported in the handoff.
- Linux CI caught a race in the new operational harness: it navigated immediately after clicking logout. The harness now awaits the actual login redirect before checking protected-route rejection, retaining both assertions and all application security controls.
- `npm run test:e2e`: **all 15 production browser checks passed** across 1440, 1024, 768, 375 and 320px, retaining actual auth/MFA/session/CRUD/analytics workflows, error cases, overflow and WCAG-tag checks. Screenshot generation remained off because no UI changed.
- Dedicated `node scripts/test-e2e.mjs tests/e2e/quality.spec.ts --project=desktop`: **one passed** (33.5s test / 42.4s runner). The 200-doctor/4,000-patient profile reproduced the Stage 5 payload sizes exactly: empty-dashboard JS 193,275 bytes transferred, populated dashboard 298,621 bytes and Bengali font 244,604 bytes. No new performance gain or production SLA is claimed.
- Development/React Strict Mode dashboard rechecks: **three passed** at 1440, 375 and 320px. The complete development CRUD suite was not repeated.
- `npm run test:operations` passed **12 local Windows checks**, including the explicitly labeled Windows cleanup/real-signal limitation. It exercises actual compiled production startup/config rejection, missing-index failure and gated preparation, verified MongoDB TLS through a local bridge, actual Next HTTPS build/start, real browser invitation/MFA/refresh/CSRF/CORS/doctor/patient/analytics/logout, separate BSON/index restoration with real recovery login, database outage/reconnect and absent public source maps.
- The operational rehearsal generates temporary keys/certificates and only targets its own disposable replica set. Browser trust for the temporary certificate is relaxed locally; a Node HTTPS client and the MongoDB driver independently validate the supplied CA. Next performs normal web env loading with explicit fixture overrides; no API env file/external DB URI is used and environment files are not modified.
- Full and production-only `npm audit --audit-level=moderate` / `npm audit --omit=dev --audit-level=moderate`: **zero vulnerabilities**. No application dependency/lockfile update is needed. OpenSSL and Chromium are development/CI prerequisites for the separate operational test.
- A targeted selected-pattern scan of **nine reachable commits** found zero matching file revisions; actual environment files are not tracked in reachable history. The staged diff is separately reviewed. This is bounded exposure review, not a guarantee of secret-free history or a new public security certification.

The CI operational step exercises real Linux SIGTERM/SIGINT in addition to shared lifecycle tests; Windows process termination is not represented as POSIX signal evidence. Exact pushed commit/Actions result and final clean status are reported in the delivery handoff.

No UI/branding/CSS/font/chart behavior change was made, so the existing 80 screenshots remain unchanged and generation is now explicit opt-in. Stage 5's conditional plot/WOFF2, queries, URL pagination and freshness remain. Performance fixture results are local observations, not a production SLA.

### Remaining production blockers

Hosting/provider/region and runtime/supervisor, real domain/DNS/TLS/proxy path, secret manager, actual Atlas tier/network/permissions/backup capability, backup owner/retention and approved/measured RPO/RTO, monitoring destination and explicit release approval are still required. Live public TLS/cookies/CORS/CSP/proxy spoofing, Atlas failover/restore, host termination/draining, sizing and alert delivery remain manual verification. The BSON rehearsal is partial application recovery evidence; it does not exercise Atlas snapshots/PITR or Database Tools. No production deployment or privacy/clinical/accessibility certification is claimed.

See [Stage 6 readiness](STAGE6_DEPLOYMENT_READINESS.md), [approval gate](DEPLOYMENT_READINESS.md) and [Production Deployment Runbook](PRODUCTION_DEPLOYMENT_RUNBOOK.md). Prior-stage verification below is historical.

## Stage 5 — quality audit, measured refinements and deployment readiness

Implemented 9 November 2026 from `3695d35f95505be559671936b39c11227a143722` on the selected public `akonBRO/doctor_tracker` main branch. The approved light composition and logo geometry remain. No Stage 6 deployment, Atlas fixture/load operation, environment-file edit, schema migration or unrelated feature was performed.

### Fixed and measured

- Invalid-Origin/CSRF mutations now consume the existing global rate budget before parsing/validation. Deep JSON inspection is iterative with depth/node bounds, fixing the reproduced 9,000-level/54KB input 500. Existing authentication/MFA/body/route limits remain intact.
- Known-disconnected database requests return sanitized 503 instead of buffering for about ten seconds and returning 500. Stateless CSRF issuance and health remain available; in-flight driver failures are not a new circuit breaker.
- Browser HTTP exchanges, including body reads, have a 15-second deadline. Missing/malformed envelopes receive safe messages; cancellations stay distinct, uncertain writes are not replayed, and existing no-store/session rotation behavior remains.
- Doctor-picker keyboard selection, clearing and Escape restore focus to the search input; clicking an already-focused input reopens results. Existing native controls and grouped Bangladesh patient forms are retained.
- The empty dashboard avoids loading the Recharts plot: observed JS transfer **296,809 → 193,275 bytes (34.88% less)**; decoded JS **991,393 → 627,928 bytes**. Populated charts still load the library, with 1,812 extra transfer bytes from the split module. The complete Bengali font changes TTF → WOFF2, preserving glyphs/shaping/license: observed transfer **305,670 → 244,604 bytes (19.98% less)**.
- The disposable 200-doctor/4,000-patient before/after profile records browser requests, page/asset/script/paint/layout metrics, HTTP medians/maxima, seven representative query plans and index inventory. API timing was mixed; no API speedup or production capacity claim is made. Existing indexes, URL/server pagination and no-store/freshness behavior remain justified at this scale. Page 300 examines 3,000 keys / ten documents; growing offset/global-count costs remain documented.
- Doctor date documentation now matches the existing Asia/Dhaka record display. UTC API timestamps, directory date boundaries and analytics buckets remain unchanged. Bangladesh phones, Unicode names, free-text hospitals, dependent division/district selectors, all blood groups/Unknown and sparse legacy updates retain their existing contracts.

### Stage 5 verification

- Baseline: original **204 API tests passed**, production build passed, six production browser baseline checks passed at 1440/320px, and the unchanged-web quality fixture was measured before performance changes.
- Final `npm test`: **214 passed in six files** (59.38s): the original 204 API tests, three new API abuse/outage tests and seven client transport tests. All use disposable databases or controlled transport units; no Atlas connection is loaded by the test fixtures.
- Final `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` passed. The final build used explicit isolated 3100/4100 origins. A CSS formatting warning was corrected before the successful final check; unsuccessful exploratory runs are not counted as passes.
- `npm run test:e2e`: **all 15 production browser checks passed** across 1440, 1024, 768, 375 and 320px. The original auth/CRUD and dashboard cases remain. Successful flows use actual invitation/MFA/cookie sessions, REST APIs and isolated replica-set writes; interception only simulates explicit failures/latency.
- Dedicated `node scripts/test-e2e.mjs tests/e2e/quality.spec.ts --project=desktop`: **one additional production quality check passed** (30.8s test / 37.8s runner on the final recheck). It measures the 200/4,000 fixture, checks larger-data overflow/axe at 320px and asserts doctor-picker selection/reopen/Escape/clear focus. The archived comparison is the earlier completed before/after sample pair; timing variation across reruns is expected.
- Focused development/React Strict Mode dashboard rechecks: **three passed** at 1440, 375 and 320px. Development screenshots remain in ignored `tmp/screenshots-development/`. The full development auth/CRUD suite was not repeated in Stage 5.
- Full and production-only `npm audit --audit-level=moderate` / `npm audit --omit=dev --audit-level=moderate`: **zero vulnerabilities**. No application dependency was added. Temporary font conversion tooling stays ignored and is not shipped.
- The **80 current production screenshots** were refreshed across all five widths. The page/state contact sheets were visually reviewed, with native-width phone sections for directories, Bengali identity fields, grouped forms, record detail and charts. Logo SVG files have no Stage 5 changes. WCAG A/AA, 2.1 AA and 2.2 AA-tag axe checks found no violations in tested states; keyboard review found and fixed the picker defect that axe did not report.

The final commit and exact-SHA Actions result are reported in the delivery message. This update uses a normal commit/push without rewriting history or deploying.

See [Stage 5 quality audit](STAGE5_QUALITY_AUDIT.md) for the baseline/findings, page-by-page review, localization, full 20-control security matrix, measured trade-offs, evidence methodology and limits; [quality metrics](quality-metrics.json) for sanitized samples; and [Deployment Readiness](DEPLOYMENT_READINESS.md) for Stage 6 prerequisites. README, Security, Doctor/Patient Management, Dashboard Analytics and Design Redesign are updated to match.

### Remaining limits

No production HTTPS/proxy/cookie smoke test, Atlas load/failover test, larger-scale capacity guarantee, physical-device/assistive-technology audit, full Lighthouse/React Profiler run or certification is claimed. Administrators still share a workspace; tenancy must scope every query/aggregate if introduced. Single-process rate stores need a verified shared store before scaling. Exact counts/global ranking and offset costs grow; independent datasets are not one transactional snapshot. Password/MFA reset, email delivery, uploads and webhooks remain absent. Stage 6 must configure real build/runtime origins, secrets, TLS/proxy trust, least-privileged database access, backups/restore, operator recovery and hosting observability.

## Stage 4 — admin dashboard and analytics

The dashboard now reads exact Doctor/Patient totals, current assignments per doctor and bounded 7/30/90-day registration trends from secure Express/MongoDB endpoints. Totals remain all-time. Registration buckets use inclusive UTC calendar days including today, with an exclusive next-midnight upper bound; chart labels explicitly say UTC. The update time uses Bangladesh time. Deleted patients leave all metrics, including their historical creation bucket.

The corrected light UI is retained: two totals, a Recharts registration chart with a daily-count table, and paginated horizontal patient-count bars with actual doctor links. Zero-patient doctors remain included. Full names wrap, each subset is labeled, and bar scales remain constant across pages. There are no fabricated metrics or unrelated analytics sections.

Endpoints are `GET /api/v1/dashboard/overview`, `GET /api/v1/dashboard/patients-by-doctor`, and `GET /api/v1/dashboard/trends`. Verified admin/MFA/session guards, strict query schemas, a per-admin read budget and no-store responses protect every endpoint. Only counts, dates and necessary doctor IDs/names are projected. Exact counts use `_id_`; dates use the existing creation-date indexes; assignment count lookups use the existing Patient `doctorId` index prefix. No indexes, migrations, Atlas mutations or environment edits are required.

Data loads concurrently using the existing client/query hook, with runtime response validation, cancellation, independent retries, safe session refresh and bounded visible-tab revalidation. Period changes do not change totals. Record changes invalidate mounted dashboards, and re-entry/manual refresh fetch current data. No server/browser persistent cache, WebSockets or per-second polling is added.

### Stage 4 verification

- `npm test`: **204 passing integration/security tests** in four suites: authentication (24), doctors (56), patients (92) and dashboard analytics (32). The final focused dashboard rerun also passed all 32 cases after the lint-only helper correction.
- `npm run typecheck`, `npm run lint`, `npm run format:check` and the production `npm run build` passed. The build used isolated test origins on 3100/4100, without editing environment files.
- `npm run test:e2e`: **15 production browser checks passed**, covering the original auth/CRUD suite and the new dashboard suite at 1440, 1024, 768, 375 and 320px. Successful operations use actual APIs/database writes; only deliberate failures/latency are intercepted.
- After final empty-state spacing and response-validation refinements, the dashboard suite passed **all five production rechecks**. It also passed **three development/React Strict Mode checks** at 1440, 375 and 320px. The full prior-stage development CRUD suite was not repeated in Stage 4.
- **15 new production dashboard captures** show populated, empty and unavailable-total states at every required width. These were visually reviewed alongside native-width chart/doctor-label layouts. Existing auth/CRUD captures were refreshed by the regression suite. Keyboard chart navigation, the daily table, all periods, URL restoration, loading, retries, invalid/absent data envelopes, expired sessions and unwanted horizontal overflow were checked.
- The 200-doctor/4,000-patient disposable fixture verified indexed date aggregation and indexed assignment lookups without fetching patient documents. Query-plan observations and trade-offs are documented in [Dashboard Analytics](DASHBOARD_ANALYTICS.md); no production benchmark or improvement claim is made.
- Full and production-only dependency audits reported **0 vulnerabilities**. The new runtime chart dependency is Recharts 3.10.1 with its React-is peer; no CSS framework or state-management library was added for application state.

Review fixes included the period selector's size/style, retaining the open daily table across period changes, preserving chart/table focus during background refresh, and treating missing response envelopes as errors. The test runner now isolates each viewport/workflow in its own actual server/database fixture after combined rapid automation reached the existing global rate budget. Application security limits were retained. A lint issue in the new test helper was corrected; unsuccessful exploratory runs are not counted above.

See [Dashboard Analytics](DASHBOARD_ANALYTICS.md) for metric definitions, response contracts, query strategies, fixture observations, screenshots, freshness and limits. Independent datasets are not one transactional snapshot; exact global ranking/counting still scales with the stored population. There is no deleted-event ledger, and future tenancy must scope every aggregation. Stage 5 workload optimization and Stage 6 deployment remain deferred.

## Stage 3 correction - light UI and Bangladesh patient records (previous delivery)

Implemented 8-9 November 2026. This is the Stage 3 correction, not Stage 4. No analytics, deployment, appointments, billing or prescribing workflow is included.

### Delivered behavior

- Entire application uses white/light-blue navigation and surfaces, readable typography, clear controls and a blue primary action. Landing, authentication, dashboard, directories, doctor profiles and patient forms/details have changed composition. The rejected rust/graphite theme, redundant copy and placeholder analytics section are removed. Original logo paths/geometry remain.
- Patient registration adds optional Bangla name, actual DOB or explicitly approximate age, gender, all eight blood groups plus Unknown, mobile/email, real Bangladesh division/district choices, address, emergency contact and concise clinical fields. New records require name, condition, mobile, gender, age information and an actual doctor. Optional identifiers such as NID are not collected.
- Legacy three-field records remain readable/editable without invented values. Optional fields are nullable/absent. PATCH submits only changed fields, validates coupled field groups atomically and protects doctor references. Unknown allergies and no known allergies are distinct.
- Doctor management retains its five fields, search, filters, sorts and pagination. Names open dedicated profiles with actual searchable assigned patients. New Bangladesh mobile contacts normalize safely; landlines, international formats and historical records are retained.
- Protected list projections include only needed directory data. Full optional clinical/emergency/address fields are loaded on protected record reads. Patient POST/PATCH bodies allow bounded 64 KiB multilingual JSON; ordinary routes retain 16 KiB.
- Existing JWT/database sessions, mandatory MFA, invitation signup, CSRF, exact Origin/CORS, authorization, rate limits, escaping, CSP and privacy-conscious logs remain. No runtime library or CSS framework was added. Noto Sans Bengali is self-hosted with its license.
- Atlas configuration, existing data and account/MFA settings are preserved. This correction performs no Atlas seed/reset/backfill/database replacement. Automated tests supply disposable replica sets and never read the Atlas environment connection. The original Stage 3 read-only connection check is historical evidence, not a new connectivity claim.

### Verification record

- `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` passed. The production build used the isolated browser-test origins below.
- `npm test`: **172 passing integration/security tests** across authentication (24), doctors (56) and patients (92), using disposable MongoDB replica sets.
- Full Chromium workflow suites: **10 production and 10 development checks passed**, covering 1440, 1024, 768, 375 and 320px. These exercise real invitations/MFA/sessions, doctor creation/filtering/pagination, expanded patient creation/detail/edit/delete, legacy records, doctor-scoped search, failure recovery, keyboard/mobile navigation, overflow and axe WCAG A/AA-tag checks.
- After the final phone-filter spacing and route-scroll adjustment, the production build passed again and both phone viewports passed all **4 production plus 4 development rechecks**. The refreshed phone screenshots were visually inspected.
- **65 production screenshots** cover 13 page states at all five widths. Desktop, laptop, tablet and phone captures were visually reviewed, with tall phone forms/directories inspected in sections. No unintended horizontal scrolling was found. Development captures are kept separately in ignored `tmp/screenshots-development/`.
- Full and production-only dependency audits both report **0 vulnerabilities**. The added diff was checked for credential patterns and tracked local environment files; no matches or tracked `.env` files were found. Original SVG path geometry was compared against the prior commit and retained.

Earlier concurrent local checks exhausted available host memory, and one development navigation reported Chromium `ERR_INSUFFICIENT_RESOURCES`. The completed runs above used sequential checks; the full development rerun passed. These failed attempts are not counted as successful verification.

Browser verification uses dedicated 127.0.0.1 web 3100/API 4100 ports, rejects occupied ports and checks a random test-process response identity before starting workflows. Each viewport receives its own actual API/database fixture and normal auth limits. The development suite uses a separate ignored `.next-e2e` output; normal local development remains on 3000/4000. Successful operations use actual API/database writes; interception only simulates deliberate 401/503/latency failures.

The screenshot matrix in [Design redesign](DESIGN_REDESIGN.md) covers landing, login, signup, MFA setup/challenge, dashboard, doctor directory/create/detail, patient directory/create/detail/edit. Rejected Stage 3 images are retained under `docs/screenshots/before-correction/`; earlier Stage 2 images remain under `before/`. Only fictional disposable records are captured, and MFA setup keys are masked.

The first visual/axe review found low contrast in tinted table headings and it was corrected. Input boundaries were also strengthened. Final phone review widened directory filters to one column through 480px so date controls and labels have enough room; Next.js route transitions now explicitly coordinate with the existing smooth-scroll setting. Independent review tightened malformed Bangladesh-mobile creation while retaining landlines and old records. The test server was moved off normal development ports after detecting that localhost could reach an existing dev frontend; final production results use the corrected isolation checks.

### Boundaries

All administrators still share one workspace. Future tenancy must scope every query. Direct database operators must preserve doctor references. Same-field/group edits use last-writer semantics; independent list/count reads are not a transactional snapshot. Search matches prefixes in the original name/condition fields, not all clinical text. Exact counts and offset pagination need real workload measurements before performance claims. The clinical fields are registration context, not a complete EHR. Upazila/thana remains validated text, not a complete dependent national lookup.

New registrations use the expanded required-field policy; old clients issuing three-field POST requests must update. Existing stored records and sparse legacy PATCH operations remain compatible. Explicit cancel/unload guards protect drafts; deliberate route navigation can discard them. Network-uncertain writes require checking records before resubmitting, without automatic replay.

No production-scale performance benchmark, physical-device coverage, full accessibility certification, legal/clinical certification or deployment is claimed. Stage 4 analytics, Stage 5 performance work and Stage 6 deployment remain deferred. See [Patient Management](PATIENT_MANAGEMENT.md), [Doctor Management](DOCTOR_MANAGEMENT.md) and [Security](SECURITY.md) for contracts and operational limits.

Normal commit/push targets the public [akonBRO/doctor_tracker](https://github.com/akonBRO/doctor_tracker) main branch. The final commit and [GitHub Actions](https://github.com/akonBRO/doctor_tracker/actions/workflows/ci.yml) result are reported in the handoff; history is not rewritten.

## Prior delivery

Stage 1 established standalone Next.js/Express, invited administrator signup, Argon2id, TOTP/recovery codes, rotating sessions, CSRF/CORS/CSP and the care-path mark. Stage 2 added the five-field Doctor directory. Stage 3 added protected Patient CRUD and doctor integration. Its commit `81fb328` passed 115 API integration cases and its historical CI run; the owner's rejected visual direction is superseded by this correction. Earlier detailed counts are historical, not a substitute for the current verification above.
