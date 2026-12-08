# Work queue and improvement notes

Updated 3 December 2026. This is the single place for outstanding work and observations from trying the application. Start here when assigning changes to an agent. Current behavior is documented in the [activity specification](./activity-specification.md); implementation details are in [integration notes](./integration-notes.md).

## Work queue

## Improvement notes from trying the application

Add rough notes here whenever you try the application. Give each note a stable ID so it can be referenced in a request.

### Notes to implement

- PHYSICS-01: Go over every screen and every explanation or parameter description and check it for physical correctness. You can take the magnus_effect_physics_reference.md file as a reference point, but don't hesitate to point out anything you think should be adjusted. DO NOT make any changes yet, but give me a list of suggested adjustments that I can review/approve first.

### Instructions for an implementing agent

When asked to implement notes, read this file, the [activity specification](./activity-specification.md), and the relevant [integration notes](./integration-notes.md). Implement the requested IDs; if the request says all ready notes, take those marked ready. Clarify material ambiguity, preserve unrelated behavior, and validate the affected flow in both support conditions. Record a short result and validation under each completed note, then move it below. Do not implement unrelated work-queue items without a request.

Example request: "Implement UX-01 and UX-03 from open-items.md" or "Implement all ready improvement notes from open-items.md."

### Completed improvement notes

- **DATA-02 and DATA-03 follow-up.** A single assessment answer event is recorded per task and remains available for manual scoring after submission. Slider adjustments count once on release, and the session export now includes the three learning-task durations and whole-millisecond mean guidance duration. All 39 tests, the production build, and the Netlify package check passed. Headless Edge confirmed mouse and keyboard slider releases, interaction totals, and timing snapshots in both conditions.

- **DATA-02.** Added a chronological seven-column participant event export. Captures session and tab focus changes, stage entry, task confirmations and final assessment answers, learning controls, submitted checks, visible feedback, guidance, and questionnaire answers. Session end records successful questionnaire submission or a definitive interruption. Verified the complete participant flow in headless Edge in both support conditions using substitute AI, including reload, focus changes, and the combined event download. The production build, 39 tests, and Netlify package check passed.

- **DATA-03.** Added one analysis row per participant with condition, completion, AI calls, researcher-assigned scores for each pre- and post-test task, UEQ-S scores, qualitative responses, simulation control interactions, and mean guidance display time. Verified both conditions and the researcher download in headless Edge. API tests verified blank and saved scores, questionnaire answers, interaction totals, and guidance duration.

- **INFO-01.** Added a pre-test cover after successful key entry, with the requested wording, a center-out background transition, and a **Start Pretest** button. The cover stays visible on same-tab reload until the participant starts the test. Verified the flow in production Edge for both support conditions, including reduced motion and reloads before and after starting. The production build and all 39 tests passed.

- **TUTOR-01.** The live reactive tutor requires a nonblank hint for the selected control. Proactive assessments can still return `wait`. Mocked OpenAI responses verified both decisions and rejection of blank reactive hints.
- **TUTOR-02.** Help for an untouched formula slider goes to the live tutor with the learner's draft and exploration history. The prompt asks the learner to move the slider and observe what changes. A hosted API test with a substitute tutor verified context forwarding, hint delivery, and live-call accounting. All 35 tests and the production build passed.

- **EVAL-03: Qualitative questionnaire.** Added the six [qualitative questions](./qualitative_questions.md) after the UEQ-S ratings. The first five are mandatory, and **Submit and end participation** saves both sets of responses and shows the thank-you screen. TypeScript and one focused API test passed; the test covers both support conditions, validation, retry behavior, and export.

- **AI-01: Visual overview of model integration.** The [AI model overview](./ai-model-overview.md) traces learner actions through the backend and models, with code links and the exact prompts, rubrics and physics excerpts sent to OpenAI.
- **DATA-01: Detailed research records.** Added authenticated, stage-validated exploration, prediction/run, learning outcome/reveal, guidance display/dismissal, and active-time events. Finalized the event CSV schema with `value` and `duration_ms`; event UUIDs make retries idempotent and tutor-help records correlate to displayed hints. Validation: all 34 tests, production build, and packaged Netlify check passed; API tests cover event validation, deduplication, correlation, CSV export, and nonfatal storage failure. Browser end-to-end event capture was not manually exercised.

- **UI-01.** The header Previous/Next shortcuts require both a Vite development build and server-enabled developer tools. Verified that the production build hid the shortcuts in both conditions even when the mocked server enabled them. The development build showed the shortcuts with the server flag enabled and hid them with it disabled.
- **UI-02.** The exploration cards use compact heading rows, keep the slider and live value side by side, and give the description the full card width. Verified the layout of all four cards in production Edge in both conditions.
- **FLOW-04.** After all four parameters resolve, the final answer stays visible until the learner selects Next. Same-tab reload preserves progress before and after Next. Verified in production Edge with a mocked accepted Check in reactive and Reveal example in proactive, including waiting beyond the old delay and finishing to the post-test introduction.

The production build and all 32 tests passed for UI-01, UI-02, and FLOW-04.

- **TREAD-01.** The tennis-ball callout is centered under the ball with its pointer facing up. Verified the placement in Edge in both support conditions.
- **FORMULA-01.** Each final exploration card puts its slider and value on the same row and gives the description more space. Verified the shared row in Edge in both support conditions.
- **FORMULA-02.** The larger equation uses three rows for the symbolic expression, values with SI units, and the rounded force in newtons. The lift coefficient is dimensionless, and the square applies to the whole velocity quantity. Verified the aligned rows, velocity notation, and live force updates in Edge in both support conditions.

The production build and all 32 tests passed for the preceding presentation changes. Browser checks used seeded progress and mocked API responses.

- **FLOW-01.** A successful pre-test submission opens a thank-you screen with a centered **Start the learning experience** button. The production build and targeted assessment submission and restoration tests passed.
- **FLOW-02.** Finishing formula exploration opens a thank-you screen with **Continue to the post-test**. The screen is retained on same-tab reload until the participant continues. The production build passed. Browser verification in the two support conditions was blocked by the headless browser connection.
- **FLOW-03.** The two palette changes reveal the incoming background from the center outward and respect reduced-motion preferences. The production build passed. Browser verification of the animation remains pending.

- **QUIZ-01: Pre-/post-tests.** Implemented the same six questions before and after the activities, with submissions stored in the participant's activity session and distinguished as `pretest` and `posttest` events. No AI or scoring feedback is provided.
- **TESTS-01.** Both tests use the application's typography, cards, inputs and buttons with the assessment palette across the page. The task cards are centered and answer buttons sit at the bottom right. Browser checks covered all tasks at 1440 px in the reactive condition and 390 px in the proactive condition.
- **TESTS-02.** Removed the diagnostic line and put the requested instruction directly below the smaller, single-color title. Confirmed the wording and placement in both conditions.
- **TESTS-03.** The task count appears once, at the right of the question title. Checked all six tasks in each test in both conditions.
- **TESTS-04.** The top-edge bar advances as answers are confirmed. Checked every task, assessment exits and same-tab reload in both conditions, using developer navigation to reach the post-test. The production build and all 32 existing tests passed.
- **TESTS-05.** Centered the Coulomb formula and arranged Task 2's MathML givens in a row below it, with a stacked unit fraction. Task 5 presents the given values only. In both tasks the force label sits above a row with the numeric input, newton unit, and confirmation button. The numeric inputs hide spinner buttons. Rendered markup checks passed for both phases.
- **TESTS-06.** Set the task card background to white. Verified the shared CSS and production build.
- **TESTS-07.** Styled the task counter in bold with `--assessment-orange`. Verified the counter markup on all six tasks in both phases and checked its CSS.
- **TESTS-08.** Added a regular grid of 40 left-pointing blue airflow arrows behind each sphere. Verified the arrow count and direction in both phases and checked the shared grid CSS.
- **TESTS-09.** Changed the post-test title to “What do you know now?” and verified the title for each phase across all six tasks.

TESTS-05 through TESTS-09 validation: The production build and all 32 existing tests passed. Both support conditions use the same assessment component. The local browser debugging endpoint was unavailable, so in-browser layout checks in each condition remain unverified.

- **EVAL-01:** Added the two-page UEQ-S after the post-test, with the artifact's instructions and items, full-width text, a background-free example, and right-aligned navigation. Responses are saved as session events. Validation: production build and 32 existing tests passed; targeted browser checks covered both conditions using developer navigation, missing-answer validation, and same-tab reload. Submission and export are covered by API tests.
- **EVAL-02:** Added researcher-only manual scoring for the pre- and post-tests, with per-question point limits, editable grades, and score records in event exports. Added optional working fields to numeric questions; their partial-credit rubrics assess formula structure and substitutions rather than decimal accuracy. Clarified Task 4 to name Magnus-force quantities for consistent grading. Validation: targeted API tests cover access control, submission gating, score limits, retrieval, and export; production build and full tests passed.
