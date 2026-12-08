# Magnus effect activity specification

Updated 3 December 2026. Working prototype; the user confirms live AI integration and learning experience are sufficient for the first classroom version (20–30 participants). The interface and simulation presentation were approved on 5 November. This document records the current behavior to preserve when making improvements.

Read [integration notes](./integration-notes.md) for implementation and verification, and [open items](./open-items.md) for unresolved work. New user instructions take precedence. The original source was Group_Magnus_M3.pdf (Group M, EPFL, 8 October 2026); subsequent approved changes supersede it.

## Flow

Participant key -> pre-test cover -> six-question pre-test -> pre-test completion -> treadmill -> illustrated introduction -> formula discovery -> learning completion -> the same six-question post-test -> post-test completion -> UEQ-S instructions -> UEQ-S ratings -> qualitative feedback -> completion.

Navigation is learner-controlled. Acceptance never advances the activity automatically. Exactly two simulations are in scope.

Hosting architecture and scope are documented in [the hosting reference](./hosting-plan.md); operational instructions are in [the hosting guide](./hosting-guide.md). Outstanding changes, quizzes and detailed research-data work are tracked only in [open items](./open-items.md).

| Step | Behavior and exit |
| --- | --- |
| Treadmill setup | Confirm both scene descriptions to enable Drop ball. |
| Prediction | Pause just after contact. Choose Left, Straight or Right; the latest choice is recorded locally without AI evaluation and may be changed freely until Reveal what happens starts playback. Selection enables Reveal what happens. |
| Reveal | A faded replay starts from the drop position, merges into the paused ball, then continues to the apex. |
| Exploration | Direction/speed controls appear after the first reveal. Run again uses the selected settings. Explain the deflection; acceptance or an explicit timed reveal enables Continue. |
| Introduction | Illustrated spin -> pressure difference -> deflecting force, with a backspin tennis example. Continue opens formula discovery. |
| Formula discovery | Explore all four sliders in any order; describe and Check each independently. Once all four are Discovered or Revealed, select Next to explore again with descriptions beside the controls, then select Finish learning experience to open the thank-you screen. Select Continue to the post-test to see the first question. |

## Participant access

- Study keys are unique five-digit strings; leading zeros are significant. Keys assign condition server-side and identify participants directly in collected data. The researcher keeps any person-to-key mapping separately.
- Each study key permits one participation. First entry consumes it atomically; another entry is rejected even if the participation is incomplete. Same-tab reload retains authentication and progress. Closing the tab or losing its saved state does not restart or recover participation by key entry.
- Completion means successful submission of all six post-test answers after the pre-test. The researcher list and session export explicitly show `completed`; simply visiting the post-test is incomplete.
- Local demo keys remain reusable when developer tools are enabled. Hosted pilots use fresh study keys. Technical-interruption safeguards remain in place.

## Assessments

- Successful key entry reveals the assessment background from the center outward and opens the pre-test cover. The cover explains the purpose of the test and stays visible on same-tab reload until the participant selects **Start Pretest**.
- The same six questions are presented before the treadmill and after formula discovery. They have no AI support, correctness feedback, or scoring feedback; participants work from their current understanding.
- After a successful pre-test submission, the thank-you screen offers Start the learning experience. Entering the treadmill and leaving formula exploration each reveal the next background palette from the center outward. After a successful post-test submission, the thank-you screen offers Go to evaluation, which opens the User Experience Questionnaire instructions.
- Both tests use a warm assessment palette with the application's type and controls. Each centered task card shows the task number to the right of the question title and the confirmation button at the bottom right. The top-edge activity progress bar advances as answers are confirmed.
- Current task, completed responses, text and calculation drafts, and the vector drawing are retained in the current tab's session storage. Calculation work is optional on the two numeric questions.
- Each confirmed answer, including any calculation work, is saved as one `assessment_answer` event. The server uses stage `pretest` or `posttest` and target `task_1` through `task_6`. The final submission verifies all six saved answers, fills in any missing records, and records `assessment_submitted`.
- Researchers manually score each submitted assessment in the administration page, using the shared [assessment rubric](./src/shared/assessment-rubric.ts). Question maximums are 2, 2, 3, 4, 2, and 3 points respectively (16 total). The numeric-question rubrics award partial credit for formula structure, relevant variables, and squared terms; arithmetic and rounding differences do not affect a score when the working is shown. Scores are stored per session, can be revised, and appear in `sessions.csv` as per-task scores. Scores and correctness feedback are never shown to participants.
- Task 4 asks which variables or parameters affect the force on a spinning sphere without naming the governing effect or equation. Its four-point rubric awards credit for spin/lift coefficient, fluid density, relative speed, and sphere size/cross-sectional area.
- Assessment submission uses the activity API, not the standalone Netlify form. A failed submission does not advance the activity; identical retries are idempotent.
- The UEQ-S requires one response per item. The first five [qualitative questions](./qualitative_questions.md) are mandatory and marked with a red asterisk; the last is optional. The questionnaire page, ratings, and drafts persist in the current tab. **Submit and end participation** saves eight `evaluation_answer` events (`item_1` through `item_8`, values 1–7 from left to right) and one `qualitative_answer` event for each nonblank response (`q1` through `q6`), followed by `evaluation_submitted`. Identical submissions are idempotent. The existing researcher completion flag continues to mean post-test submission.

## Research event collection

- A session starts when the key is accepted, before any stage is entered. Stage entry is recorded when the participant selects the corresponding transition button. Tab focus loss and regain are recorded while the attempt is active. The session ends on successful questionnaire submission or a definitive technical interruption.
- `learning_outcome` and `example_revealed` include task-level active elapsed time in milliseconds. `task_timing` records 30-second checkpoints and task exits/completions (`checkpoint`, `left`, or `completed`); task targets distinguish treadmill prediction, treadmill explanation, and formula discovery.
- During learning, records include each prediction selection, button action, slider release after an adjustment, repeat run, submitted check, visible evaluator feedback and revealed example. Proactive guidance considerations and reactive Help clicks are recorded. Guidance display includes the message, and dismissal records the reason and time shown.
- The authenticated server assigns participant key, condition, stage and timestamp. Internal event identifiers make retries idempotent. The browser batches telemetry. Storage failures for interaction events show a service warning.
- `events.csv` orders records by server time and uses `participant_key, condition, server_time, event_type, stage, target, value`. `sessions.csv` has one row per participant with their condition, completion, AI calls used, task scores, questionnaire answers, simulation interaction count, time spent on each learning task, and mean guidance display time rounded to whole milliseconds. See the [export column definitions](./hosting-guide.md#export-and-interpret-records).

## Treadmill

- Desktop usability is the layout priority; mobile optimization is not a current requirement. The compact treadmill card contains the cropped scene and controls directly below it, with Run again at the top right after exploration unlocks. Controls have no visible section title and use Treadmill direction/speed labels. The treadmill arrow previews selected direction and speed immediately while motion remains paused; ball motion uses the settings on the next run. Background guide lines, the previous-path label and the visible state/disclaimer footer are omitted; state changes remain available to screen readers.
- Contact visibly induces spin. Initial horizontal travel follows the belt, then the rising path curves oppositely; no instantaneous reversal.
- Belt speed is 6–10 m/s in 0.5 steps, initially 8 m/s; direction is selectable. Settings affect the next run and are locked during playback.
- One Run again button; no automatic repetition or reset. Keep the current trajectory plus one faint dashed previous path and apex shadow.
- The explanation prompt asks why the ball's path bends opposite to the treadmill's direction and what influences the amount of bending. It explicitly distinguishes path direction from spin direction, encourages a brief answer (one or two sentences), and states there is no per-question attempt limit; participants may revise and check repeatedly. Completion requires explaining that the ball curves opposite to the treadmill because it is spinning; comparing settings or reversing the belt/rotation is not required. Intuitive language suffices; naming Magnus or pressure differences is unnecessary. A belt-push-only explanation is insufficient.
- Preserve the approved teaching exaggeration and display mapping. These are not calibrated real-world physics; see [motion details](./motion-review.md).

## Formula discovery

Use the exact magnitude formula: F_M = 0.5 * rho * C_L * A * v^2. Do not apply the treadmill teaching multiplier.

| Parameter | Range; initial | Visual cue | Accepted description |
| --- | --- | --- | --- |
| 1: C_L, lift coefficient | 0.1–0.5; 0.3 | Rotation speed | Spin/rotation; formal coefficient name not required |
| 2: rho, fluid density | 0.6–1.8 kg/m³; 1.2 | Air-line density | Amount of air/fluid per volume |
| 3: v, translational velocity | 4–12 m/s; 8 | Air-line speed | Ball/relative airflow speed; spin speed alone is insufficient |
| 4: A, cross-sectional area | 0.01–0.05 m²; 0.03 | Sphere size | Area, size, radius or diameter; not total surface area |

- Sphere centered; counterclockwise rotation, leftward relative airflow and upward force from the centre. The introduction uses the same convention.
- During discovery, four controls below the scene, prominent colour-matched formula below them, separate response column. All controls remain available.
- Once all four parameters are Discovered or Revealed, the final answer stays visible and Next becomes available. Selecting Next moves the controls into the response column. Each control puts the slider and live value on one row with the physical description below. The larger formula beneath the simulation shows the symbolic expression, numerical substitution with SI units, and rounded force in newtons on three lines with aligned operators. The lift coefficient is dimensionless, and the entire velocity quantity is squared. Explore again appears below the formula. The separate spin disclaimer is omitted in this view. Learners continue with Finish learning experience. Reload preserves the answer statuses and exploration progress.
- Initially use Parameter 1–4 labels; hide formal names, units and corresponding formula terms. The constant 1/2 stays visible; velocity discovery reveals v².
- A required modal introduces the scene as a spinning ball moving through air before manipulation. The view follows the ball; the formula timer starts after dismissal.
- Ctrl+Enter (and Cmd+Enter) checks the focused response. Borderline answers receive a short clarification question; bare speed requires specifying what is moving.
- Keep Parameter 1–4 labels after completion, preserve the original wording as “What you called it”, and briefly explain the formal quantity for every discovered/revealed parameter.
- Completed formula cards replace the input with a large formal-name heading below a muted uppercase Parameter X label; accepted wording stays visible. Completed task headings include the parameter symbol. Discovered/revealed sliders show a larger, centered symbol = value readout with measurement units. Reactive help is removed for discovered/revealed sliders; control boxes retain their dimensions, with the name at the top, slider and readout below. Unresolved reactive slider headings wrap below a reserved help row.
- The formula scene has no duplicate exploration heading or pressure/force legend box. The written formula ends with the live calculated force in newtons (three decimal places).
- Formula multiplication uses dots; hidden terms have colour-filled backgrounds; formula subscripts sit below the baseline. Only the rotating ball markings indicate spin; the static curved arrows are removed.
- Formula checks require physical meaning: spin, air/fluid density, relative ball/air velocity, or ball size/area. Describing lines, markings or circle changes alone is insufficient; formal terminology and force relationships remain unnecessary.
- Acceptance locks that response, reveals its formal label/unit and formula term, marks Discovered and shows localized completion feedback. Other responses remain editable.
- Count Discovered and Revealed separately. Do not require discovering exponents or force relationships.
- Flow/pressure drawings are explanatory, not computed fluid dynamics. Spin illustrates C_L; it does not replace C_L in the formula.
- Positive bounded controls and bounded arrow scaling keep every allowed combination usable without reset.

## Checking and fallback

- Only Check invokes evaluation of written explanations/parameter descriptions. No evaluation on typing; prediction choices use no evaluator.
- While checking, disable only that response and its Check button. Rejection gives minimal feedback, leaving the response editable.
- Diagnostics remain server-side for tutoring. Technical failures preserve drafts and do not count as unsuccessful learning attempts.
- One timer per explanation/formula task; default 360 seconds for the treadmill explanation and 240 seconds for formula discovery in both conditions (treadmill uses 1.5 times the configurable base), paused while the tab is hidden. Typing, checks, slider changes and partial discoveries do not reset it.
- At the threshold, offer optional reveals without automatic disclosure or advancement. Formula reveals are independent per unresolved parameter.
- Preserve the original response separately from the supplied example. Revealed responses are read-only and never count as discoveries.
- Simulation controls remain available after completion, subject to playback locks.

## Tutor assistance

- Separate evaluator and tutor responsibilities; both currently use gpt-6-luna with low reasoning. The application owns physics, locks, timers, reveals, completion and navigation.
- Tutor guidance is Socratic: a short observation prompt/question, without giving undiscovered parameter names or the required explanation. It cannot award completion.
- Reactive: a small gradient-style ? at the top right of treadmill direction/speed and each formula slider. A failed Check never requests help automatically.
- Proactive: no Help controls. The model assesses current context and returns help or wait; timing or failed-check count alone must not determine intervention. It may target prediction choices or the same simulation controls.
- Thinking allowance is Short/Balanced/Extended, initially Balanced; its live behavioral interpretation still needs review.
- Proactive preparation waits for at least two seconds without typing or active text composition. In both conditions, all activity input is blocked from preparation until guidance dismissal (or a wait/error result). Preparing guidance appears beside the reactive Help button or proactive target heading; an animated AI-colored border highlights the pressed Help button and a colored outline highlights the target box, and the returned bubble has a static matching border.
- Keep one modal guidance bubble until dismissed, with a pointer to its target control. All other controls are inert until it closes, in both conditions. Close uses a cross; Escape also dismisses.
- Track explored controls across the session. Live reactive Help requires a nonblank hint for the selected control. For an untouched slider, the tutor asks the learner to move it and observe what changes, using the draft and exploration of other controls when relevant. Subsequent support uses drafts, checks, previous hints and current settings. Proactive assessments may return wait. Discard pending guidance when settings or the observed treadmill run change.
- Unresolved slider metadata omits names/units. Tutor prompts forbid disclosure and a server guard replaces obvious leaked names/units with an observation question.
- Airflow speed uses v multiplied by the displayed radius divided by the physical radius sqrt(A/π), so air travels at the calculation velocity relative to the displayed ball size. Longer dash spacing keeps this faster motion readable. Pressure/streamline shapes remain illustrative.

## Preserve during improvements

Keep the restrained English-language interface, progress bar fixed to the top edge, compact page title at the top left, task ordering, independent discoveries, timed fallback, condition distinction and learner-controlled navigation. Current presentation and numerical defaults are settled; do not reopen them unless the requested improvement requires it. Scientific and teaching validation remain distinct from interface approval.

The Vite development build shows Previous/Next page buttons at the top right when the server enables developer tools. Production builds never show these shortcuts. They bypass page requirements for review without submitting or marking unfinished responses complete; ordinary participant navigation keeps its requirements. The participant entry card uses the requested Google-form key wording and red error feedback. Formula responses share one highlighted task container with a colored left line for each parameter.
