# Integration and agent handoff

Updated 1 December 2026. The activity and live OpenAI integration work. The user has validated the learning experience as sufficient for version one. Preserve approved behavior except where requested changes supersede it.

## How to use this document

This document owns the implementation map, AI integration details and recorded verification evidence. Use [open items](./open-items.md) for all outstanding work and trial notes, [the activity specification](./activity-specification.md) for learner behavior, [the hosting guide](./hosting-guide.md) for production operations, and [OpenAI setup](./openai-setup.md) for local AI operation. [Hosting architecture](./hosting-plan.md) records scope decisions; [motion review](./motion-review.md) records historical numerical choices.

## Implemented boundary

| Responsibility | Files |
| --- | --- |
| Flow, assessments, drafts, timers, reveals and navigation | [Controller](./src/App.tsx), [assessment component](./src/components/Assessment.tsx), [state](./src/state.ts) |
| Shared request/result types and control targets | [Shared contracts](./src/shared/contracts.ts) |
| Authentication, conditions, private history and request limits | [Shared handler](./server/activity.ts), [local server](./server/index.ts), [Blobs adapter](./server/storage.ts) |
| Explicit live/development selection | [Provider routing](./server/ai/providers.ts) |
| Responses API, structured outputs, validation and usage counts | [OpenAI adapters](./server/ai/openai.ts) |
| Separate evaluator/tutor interfaces and semantic rubrics | [AI contracts](./server/ai/contracts.ts) |
| Relevant reference sections and current-scene clarification | [Physics excerpts](./server/ai/physics.ts) |

The same six-question assessment is mounted at the existing `pretest` and `posttest` stages. Completed answers are submitted through the authenticated `/api/assessment` route and recorded as `assessment_answer` events (`stage=pretest|posttest`, `target=task_1..task_6`) plus an `assessment_submitted` marker. Event records use the active session's participant ID, session ID and condition, and are included in the existing private `events.csv` export. Assessment drafts and progress are retained in same-tab session storage; partial drafts are not sent to the server.

AI_MODE=live activates the official SDK adapters; missing credentials fail startup. Without an explicit mode, development substitutes are used. Live mode never mixes in forced simulated outcomes; developer timing controls remain usable. The learner banner reflects the session's provider mode.

Evaluator replies expose acceptance, short learner-facing clarification feedback, revision and mode; private diagnostics remain separate. Diagnostics and checked-answer history stay server-side and enter relevant tutor context. Guidance returns help/wait, target and message; it does not control progression. Treadmill context distinguishes selected settings from the observed run.

The reference is read at startup. Its older force-view section describes separate ball/airflow/spin controls absent from this website; excerpt selection excludes that section and states the actual four-control scene. Do not silently add those older controls.

## Cost and context limits

- Both roles default to gpt-6-luna, reasoning low. Role-specific model overrides remain available.
- Evaluator output cap: 800 tokens; tutor: 1,000, including reasoning. Tutor instructions request at most 45 words.
- Requests use store=false, a 30-second timeout and zero automatic retries. No tools or full transcript are sent.
- Tutor context: current task drafts/outcomes, eight recent interactions, four relevant checks, three prior hints, timing and thinking allowance.
- Proactive scheduling: at most once per 45 seconds, changed context only; paused for hidden tabs and open guidance/requests. The server also enforces the interval.
- Recent identical checks reuse their result. Default session cap: 200 attempted live calls, including failed calls and model wait decisions. Reservations and reached-limit flags persist in hosted Blobs before provider calls. Local throttles/cached checks/untouched-slider prompts are free. New key entries create new attempts; this is not an account-wide money limit.
- Terminal logs contain token counts, not credentials or learner text. API keys and participant mapping/handout files are ignored by Git and blocked by the development file server.

## Sessions and review tools

Participant keys assign condition server-side. Generated keys map to a stable participant ID; each entry creates a new session ID. Progress persists in tab session storage. Hosted server authentication uses a bearer-token hash lookup in private Blobs; sessions, settings, checks, guidance, throttle time and counters survive fresh functions. Ordinary local Node development remains memory-only. Different participants use separate records. Every tab mutation (checks, tutor, stage recording and local developer changes) uses one queue; strong reads are not atomic, and duplicate tabs for an attempt are unsupported. Unique event keys prevent shared append races. Persistence/ambiguous failures stop the attempt rather than replaying billable work. GET reads do not mutate sessions.

The separate /developer page provides timing controls, private diagnostics and review shortcuts. Forced accept/reject/help/wait/error outcomes apply only in development mode. DEVELOPER_TOOLS=0 disables developer routes and demo keys.

A terminal OPENAI_API_KEY can override the saved local key; clearing that process's override resolved the initial authentication failure. Follow [setup instructions](./openai-setup.md); never copy credentials into handoff materials.

## Verification evidence

| Evidence | Recorded result and limit |
| --- | --- |
| Automated checks | Last recorded run: 20 tests and production build passed (24 November iterations). Covers physics ranges/formula, contracts, routing, privacy, errors, request settings, caching, limits and key generation. |
| Browser | Both complete support-condition flows were previously checked with substitutes. Integration-stage formula fixtures checked reactive help/acceptance and a single proactive panel without Help controls. |
| Live check, 17 November | Three calls passed: intuitive density accepted, explicit rotation negation rejected, Socratic reactive prompt returned. Usage: 2,581 input + 132 output tokens, including 29 reasoning tokens. |
| User confirmation, 24 November | AI integration and learning experience accepted for the first classroom version. |
| User confirmation, 1 December | Hosting works; pilot mapping imported; admin list and both CSV downloads work; concurrency and production access restrictions checked. No function errors reported, Netlify/OpenAI usage is fine, and the Netlify environment sets the allowance to 200. Live AI is implemented; a newcomer-facing visual overview is requested. |

For code changes, run npm.cmd test and npm.cmd run build, then check the affected browser behavior in both conditions. npm.cmd run ai:check makes three billable calls; adding -- --full makes 12. The broader check is available but has no recorded passing run here. No new live calls or test runs were needed for this documentation-only consolidation.

## First improvement iteration — 24 November

Implemented the prototype feedback: relaxed treadmill Task 2 rubric; current selected versus observed speed guidance; longer treadmill skip delay; modal control-linked help bubbles and cross buttons; compact gradient question-mark help controls; larger formula; mandatory moving-through-air introduction; faster velocity-proportional airflow; explanations of all formal slider quantities while preserving accepted learner wording; contextual clarification on rejected checks; Ctrl/Cmd+Enter checking; persistent slider-use context; untouched-slider observation prompts; and hidden-name/unit protection.

Implementation choices beyond explicit wording: six-minute treadmill threshold (1.5× the configurable base), airflow scale derived from the displayed radius and physical cross-sectional area, native modal dialogs with focus containment and Escape dismissal, viewport-aware pointers, and a server-side fallback for obvious answer leaks. Pending hints are discarded after settings/run changes to prevent stale advice.

Validation for this iteration uses simulated providers and mocked Responses API requests; live pedagogical quality still requires the review listed in open items. No billable live regression was requested as part of this UI iteration.

Browser verification (development providers, seeded task states): reactive formula introduction and help dialogs opened modally; clicks on other controls were blocked; “the spin” was accepted by Ctrl+Enter with the formal explanation preserved under Parameter 1; “the speed” remained editable with “The speed of what exactly?”; treadmill help distinguished selected 10 m/s from observed 8 m/s and requested Run again; skip was absent at 250 seconds. Proactive formula and treadmill bubbles blocked other controls and showed no Help buttons. These are targeted interaction checks, not full end-to-end or live-model validation.

## Second improvement iteration — 24 November

Completed parameter cards now hide the input, retain the learner wording, and show a large formal name beneath a small muted uppercase Parameter X caption. Reactive help stays visible but disabled for resolved parameters. Slider names occupy a separate row below help controls, allowing long names to wrap. Formula multiplication uses dots, masked terms use the parameter colour as their background, and subscripts sit below the baseline. Removed static rotation arrows from the formula scene.

Formula evaluator rubrics now require identifying a physical property, not just describing graphical changes. Intuitive physical wording such as “the spin” and “the ball size” still counts; formal names and force relationships are not required. Development heuristics and regression examples follow this boundary. Revealed parameters receive the same completed-card layout and disabled-help treatment. Existing reviewed airflow slowdown and opacity are preserved.

Second-iteration verification: all 20 tests and the production build passed. Seeded reactive browser checks confirmed hidden completed inputs, retained wording and formal headings, disabled discovered/revealed help, enabled unresolved help, rejected graphical-only density wording, removed rotation arrows, coloured hidden terms, and no slider-name/button overlap or horizontal overflow at 390 px width. Live grading was not rerun.

## Hosting implementation and verification — 24 November

[Shared request logic](./server/activity.ts) now serves both the local Node entry point and the [Netlify function](./netlify/functions/api.ts). [Configuration](./netlify.toml) defines Node 24, build/publish/functions/routing and the bundled physics reference. Hosted developer tools/demo keys are unconditionally disabled. The [admin page](./src/Admin.tsx) keeps the researcher secret only in memory and sends it in an authorization header. Imports validate hashed mappings and reject changed assignments. Sessions and unique events export through CSV with quoting and formula neutralization; event downloads collect one session per request. There are no SQL/Sheets integrations or shared writable dataset files.

Local verification: **27 tests passed**, including the original 20 and seven hosting tests. The actual Blobs SDK runs against its local emulator with fresh handlers per request, overlapping reactive/proactive participants, authentication and private history isolation, immutable imports, admin authorization, small mocked caps, failed provider calls, failed reservation/result writes, queued mutations and CSV escaping. Production build and `npm run hosting:check` pass. The latter packages the real v2 function, checks exact reference inclusion/private-file exclusion, and initializes live providers plus Blobs from the packaged directory with external requests blocked. TypeScript 6 is pinned because the Netlify packaging parser failed with TypeScript 7's native API. No billable calls were made.

Targeted browser checks with substitutes: reactive entry/treadmill and stage recording; proactive formula without Help controls; two rapid independent checks both discovered their parameters; a mocked transient initial session-read failure preserved drafts/discoveries across reload; a mocked cap response displayed the distinct limit message without adding a failed check. The local admin session list showed IDs, condition, stage and 0/200 usage. These checks preserve the accepted learning baseline, not a fresh pedagogy review.

Runtime dependency audit (`npm audit --omit=dev`) reports zero vulnerabilities. The development-only Netlify packaging validator currently brings six moderate transitive advisories; review its future updates separately from the classroom runtime.

Hosted verification on 1 December is recorded in the evidence table above. Completed participants can currently start another attempt; this is accepted for the pilot, with a pre-study restriction tracked in [open items](./open-items.md).
