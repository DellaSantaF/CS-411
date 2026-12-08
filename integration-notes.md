# Integration and agent handoff

Updated 3 December 2026. The activity and live OpenAI integration work. The user has validated the learning experience as sufficient for version one. Preserve approved behavior except where requested changes supersede it.

## How to use this document

Desktop usability takes priority; mobile optimization is not a current requirement.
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

The same six-question assessment is mounted at the existing `pretest` and `posttest` stages. Completed answers are submitted through the authenticated `/api/assessment` route and recorded as `assessment_answer` events (`stage=pretest|posttest`, `target=task_1..task_6`) plus an `assessment_submitted` marker. Event records use the active session's participant key, session ID and condition, and are included in the existing private `events.csv` export. Assessment drafts and progress are retained in same-tab session storage; partial drafts are not sent to the server.

## DATA-01 detailed research records

The authenticated `/api/event` route validates interaction events against the participant's current server-side stage, assigns identity and timestamp, and stores them under client-generated UUIDs. Exact retries are idempotent; reuse of an ID with different content returns a conflict without stopping the participant attempt. Event records now have stable `value` and `duration_ms` fields in addition to the prior schema. The CSV header is `event_id,participant_key,session_id,condition,server_time,event_type,stage,target,text,value,result,duration_ms,details`; the admin page's empty-export header matches it.

The client logs prediction selection, 400-ms-debounced control changes (flushed before runs/checks/transitions), treadmill run settings, accepted/discovered outcomes, timed example reveals, guidance display/dismissal, and active elapsed-time checkpoints and task exits. Guidance events share a UUID with the related `tutor_help` record. Telemetry requests run through the existing queue as noncritical calls; event-persistence failures surface a service warning without stopping the participant attempt.

Validation covers authorization, stage/target/value/range checks, idempotency and conflicting IDs, tutor-to-guidance correlation, outcome/reveal/timing payloads, and CSV layout. No live AI calls are needed for these tests.

AI_MODE=live activates the official SDK adapters; missing credentials fail startup. Without an explicit mode, development substitutes are used. Live mode never mixes in forced simulated outcomes; developer timing controls remain usable. The learner interface has no provider-mode banner; provider details remain on the developer page.

Evaluator replies expose acceptance, short learner-facing clarification feedback, revision and mode; private diagnostics remain separate. Diagnostics and checked-answer history stay server-side and enter relevant tutor context. Live reactive guidance requires help with a nonblank message for the selected control. Proactive guidance can also return wait. Guidance includes a target and message; it does not control progression. Treadmill context distinguishes selected settings from the observed run.

The reference is read at startup. Its older force-view section describes separate ball/airflow/spin controls absent from this website; excerpt selection excludes that section and states the actual four-control scene. Do not silently add those older controls.

## Cost and context limits

- Both roles default to gpt-6-luna, reasoning low. Role-specific model overrides remain available.
- Evaluator output cap: 800 tokens; tutor: 1,000, including reasoning. Tutor instructions request at most 45 words.
- Requests use store=false, a 30-second timeout and zero automatic retries. No tools or full transcript are sent.
- Tutor context: current task drafts/outcomes, eight recent interactions, four relevant checks, three prior hints, timing and thinking allowance.
- Proactive scheduling: live mode waits at least 60 seconds between assessments; development mode retains the 45-second interval. Scheduling requires changed context and pauses for hidden tabs and open guidance/requests. The live server enforces its interval.
- Recent identical checks reuse their result. Default session cap: 200 attempted live calls, including failed calls and model wait decisions. Reservations and reached-limit flags persist in hosted Blobs before provider calls. Local throttles and cached checks are free. Reactive requests about untouched sliders use the tutor and count toward the live allowance. Study keys allow one participation and one allowance; this is not an account-wide money limit.
- Terminal logs contain token counts, not credentials or learner text. API keys and participant mapping/handout files are ignored by Git and blocked by the development file server.

## Sessions and review tools

Participant keys assign condition server-side. Generated keys are unique five-digit strings stored directly with condition. Each study key is both the participant identifier and the internal session ID. Atomic creation of its session record consumes it once, including when incomplete; reusable local demo sessions have UUIDs. Progress persists in tab session storage. Hosted authentication uses a session-ID-prefixed random bearer token, checked against a stored token hash in private Blobs; sessions, settings, checks, guidance, throttle time and counters survive fresh functions. Ordinary local Node development remains memory-only. Different participants use separate records. Every tab mutation (checks, tutor, stage recording and local developer changes) uses one queue; strong reads are not atomic, and duplicate tabs for an attempt are unsupported. Unique event keys prevent shared append races. Persistence/ambiguous failures stop the attempt rather than replaying billable work. GET reads do not mutate sessions.

The separate /developer page provides timing controls, private diagnostics and review shortcuts. Forced accept/reject/help/wait/error outcomes apply only in development mode. DEVELOPER_TOOLS=0 disables developer routes and demo keys.

A terminal OPENAI_API_KEY can override the saved local key; clearing that process's override resolved the initial authentication failure. Follow [setup instructions](./openai-setup.md); never copy credentials into handoff materials.

## Verification evidence

EVAL-01 adds [the questionnaire](./src/components/Evaluation.tsx) after the post-test. Answers are recorded in the authenticated session event export; the post-test completion flag retains its existing meaning. The artifact itself did not persist answers. Targeted browser checks used developer navigation in both conditions; API tests cover validation, idempotency and saved ratings.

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

[Shared request logic](./server/activity.ts) now serves both the local Node entry point and the [Netlify function](./netlify/functions/api.ts). [Configuration](./netlify.toml) defines Node 24, build/publish/functions/routing and the bundled physics reference. Hosted developer tools/demo keys are unconditionally disabled. The [admin page](./src/Admin.tsx) keeps the researcher secret only in memory and sends it in an authorization header. Imports validate direct key/condition mappings and reject changed assignments. Sessions and unique events export through CSV with quoting and formula neutralization; event downloads collect one session per request. There are no SQL/Sheets integrations or shared writable dataset files.

Local verification: **27 tests passed**, including the original 20 and seven hosting tests. The actual Blobs SDK runs against its local emulator with fresh handlers per request, overlapping reactive/proactive participants, authentication and private history isolation, immutable imports, admin authorization, small mocked caps, failed provider calls, failed reservation/result writes, queued mutations and CSV escaping. Production build and `npm run hosting:check` pass. The latter packages the real v2 function, checks exact reference inclusion/private-file exclusion, and initializes live providers plus Blobs from the packaged directory with external requests blocked. TypeScript 6 is pinned because the Netlify packaging parser failed with TypeScript 7's native API. No billable calls were made.

Targeted browser checks with substitutes: reactive entry/treadmill and stage recording; proactive formula without Help controls; two rapid independent checks both discovered their parameters; a mocked transient initial session-read failure preserved drafts/discoveries across reload; a mocked cap response displayed the distinct limit message without adding a failed check. The local admin session list showed IDs, condition, stage and 0/200 usage. These checks preserve the accepted learning baseline, not a fresh pedagogy review.

Runtime dependency audit (`npm audit --omit=dev`) reports zero vulnerabilities. The development-only Netlify packaging validator currently brings six moderate transitive advisories; review its future updates separately from the classroom runtime.

Hosted verification on 1 December is recorded in the evidence table above. The later access revision below supersedes the pilot behavior that allowed repeated starts.

## Access simplification ? 3 December 2026

ACCESS-01 through ACCESS-04 replace repeated study attempts and hashed participant mappings. The generator emits collision-checked five-digit string keys and condition-only mappings; no random participant IDs or legacy import path remain. Research events and exports use `participant_key`; `sessions.csv` and the admin table include `completed`, derived from successfully saved post-test submission. Leading zeros are preserved in JSON and the application; import CSV key columns as Text in spreadsheets.

One durable session record per study key is created using Blobs `onlyIfNew`, so a used key is rejected whether completed or incomplete. Tokens retain a random secret and a stored hash; participant key hashing has been removed. A session ID is the study key, or a UUID for reusable local demo sessions. Same-tab reload restores authentication and local progress. Lost tab state does not trigger recovery or a new allowance. Hosted pilot testing uses fresh keys. The new `magnus-*-v2` stores start empty; no old test data is migrated. See [the hosting guide](./hosting-guide.md) before deployment.

Validation: 32 automated tests passed, the production build passed, and the packaged Netlify function check passed with external requests blocked. Tests cover simultaneous starts in both conditions with atomic memory storage, consumed-key reimport/rejection, forged tokens, incomplete records after failed starts, direct-key exports, completion only after post-test submission, and generation of 1,000 unique keys across both conditions. The real SDK/emulator verifies sequential conditional-write rejection and fresh-handler persistence. The SDK emulator uses a separate file existence check before rename, so it cannot validate simultaneous conditional-create atomicity; hosted enforcement relies on the documented [Netlify conditional writes](https://docs.netlify.com/build/data-and-storage/netlify-blobs/). A deployed concurrency test remains an operational check. No billable AI calls were made.

Targeted browser checks with development providers: reactive key `00427` and proactive key `93165` entered with the correct condition; drawing the first answer and entering the second answer retained task progress and drafts (`12.34` / `56.78`) after same-tab reload. Clearing tab storage and re-entering a consumed key showed one clear used-key message. The researcher table displayed the direct key and an explicit incomplete status. These are access/regression checks, not a new full learning-flow or live-model validation.

## Treadmill and interface improvements - 3 December 2026

Implemented TREAD-01 and UI-01 through UI-03: editable prediction choices until reveal, compact header with progress fixed to the top edge, developer-only Previous/Next page shortcuts, revised key-entry wording and error styling, and one highlighted formula-response container with colored parameter lines. Session responses expose the server developerEnabled setting, including after reload; hosted sessions disable it. Review shortcuts change stages without fabricating answers, submissions or completion.

Validation: all 32 existing tests and the production build passed. Added only assertions to existing API/hosting tests for the developer flag, then reran those 13 tests successfully. Targeted browser checks with development providers covered both conditions: repeated prediction changes, retained choice on reload, choices hidden during reveal, independent formula checks and retained completed wording, developer navigation bypass/end boundaries, entry-error colors, shared response border, top-edge progress and compact title. At 390 px there was no horizontal overflow; shortcuts hid when the session developer flag was disabled. Prediction browser checks used seeded paused states. No live AI calls or new test suites were needed.

## TREAD-02 - 3 December 2026

The treadmill scene now crops the top 60 SVG units, removes background guide lines and the previous-path label, and omits the visible simulation-state/teaching-disclaimer footer. State changes retain a visually hidden live announcement. Direction and speed controls sit directly below the treadmill within the same card; the single Run again button sits at the scene's top right and retains its exploration visibility and playback lock. Scene descriptions and the prediction badge are repositioned for the crop. The teaching model and faint previous trajectory/apex shadow are unchanged.

Validation: production build and all 32 existing tests passed; no tests added. Every allowed speed's ascent remains below the crop, and the release position retains 12 SVG units of clearance above the ball. Browser verification in both support conditions remains unverified because the integrated browser failed to open and local Playwright is unavailable. No live AI calls were made. Desktop usability is the priority; mobile optimization is not a current requirement.

TREAD-02 follow-up: removed the visible controls title and renamed the two labels to Treadmill direction/speed. The arrow now renders from selected settings rather than the recorded run: direction updates immediately and length scales with speed, without restarting ball or belt motion. No tests were run for this follow-up, as requested.

## AI-02 and AI-03 - 3 December 2026

Proactive tutor requests now require at least two seconds without text input/key activity and no active IME composition before preparation starts; pending answer checks also defer proactive preparation. The existing five-second scheduler and 45-second request interval still apply. The activity main element is inert during preparation; returned help transitions to the existing native modal input lock until dismissal. Wait/error releases input, and focus returns to the previous control. This prevents drafts changing between the proactive context snapshot and display.

ContextHelp displays Preparing guidance to the left of the reactive button, animates its circular border, and highlights the target container with an AI-colored outline. Proactive status sits beside the target heading; scene targets also have anchors. Guidance dialogs use a static matching gradient border. Reduced-motion preferences disable border movement. The repeated reactive wording in AI-03 was interpreted as proactive for the title-adjacent status.

## Live tutor follow-up - 8 December 2026

Live proactive guidance now waits at least 60 seconds between assessments and does not target the Task 1 path-direction prediction. During treadmill exploration, the tutor may target the unfinished written explanation; reactive live sessions can request help directly from that input. The tutor is instructed to use the current draft as primary evidence and provide a focused comparison hint when the explanation reverses path direction or confuses it with spin direction. Live formula evaluation accepts “air speed” for velocity and gives field-specific corrective feedback. Development substitutes remain unchanged.

While a proactive request is in flight, the status reads “Considering whether guidance would help…”. A model `wait` response clears that status without opening a hint; this is a deliberate decision to let the learner continue thinking, not a cancelled request.

Validation: production build (TypeScript and Vite) and editor diagnostics passed. Testing was kept minimal at the user's request; no test suite, browser interactions or live AI calls were run.
## FORMULA-01 through FORMULA-04 - 3 December 2026

Removed the duplicate formula-scene heading, the introductory slider-exploration sentence and the pressure/force legend footer. The formula now ends with the live Magnus force in newtons at three decimal places. Completed sliders display centered symbol = value readouts at 18 px, retaining measurement units, and completed response headings include the same notation (including an uppercase L subscript for C_L). Reactive Help disappears for resolved sliders. A reserved heading/readout grid keeps control dimensions stable and names at the top after discovery. Unresolved parameters retain masked terms and hidden readouts.

Validation: production build, all 32 existing tests and editor diagnostics passed. Targeted browser checks in local reactive/proactive demo sessions used seeded discovered/revealed states, confirmed revised modal wording, absent duplicate heading/legend, matching task symbols, unchanged card heights across discovery, reactive Help only for unresolved sliders and no proactive Help. Changing C_L from 0.30 to 0.50 updated the formula result from 0.346 N to 0.576 N in both conditions. No AI calls were needed.

## FORMULA-05 - 3 December 2026

After all four answers resolve (accepted or revealed), the response column is replaced by the parameter controls with their existing correct physical descriptions. Shared control rendering preserves ranges, live values and interaction tracking. The formula remains below the scene and substitutes current numbers for all four symbols, retaining the velocity exponent and force result. An exploration invitation and Finish learning experience button keep the move to the post-test learner-controlled. This view is derived from saved answer statuses, so no new stage or persistence format is needed.

Validation: production build, all 32 existing tests and editor diagnostics passed. Targeted browser checks in both conditions used seeded three-parameter completion states, then resolved the fourth via Check (reactive) or Reveal example (proactive). Confirmed the response box disappears, all four controls move right with descriptions, all slider values update the numerical formula (including velocity squared), all-maximum values produce 3.240 N, reload retains values and completion, and Finish learning experience opens the post-test. Tightened completed-control spacing so the finish button fits at the user-enlarged 1530 x 796 viewport; no horizontal overflow. Left the completed formula view open for inspection. Development providers only; no live AI calls.


FORMULA-05 presentation follow-up: the completed formula uses a three-column grid so symbolic and numerical lines share the equals-sign column; the numerical force result sits at the right end of the second line. Explore again moves below the formula, while controls begin level with the simulation. Completed sliders have a 19 px name-to-slider gap, with the previous discovered-control upward offset explicitly overridden. The standalone spin disclaimer remains only during discovery. Validation: production build and diagnostics passed; targeted browser checks in both conditions confirmed aligned equals signs, invitation position, removed disclaimer, live formula updates and reload retention; proactive post-test navigation also passed. Finish remains visible at the enlarged 1530 x 796 viewport. No test suite rerun or live AI calls for this presentation-only follow-up.
