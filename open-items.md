# Work queue and improvement notes

Updated 3 December 2026. This is the single place for outstanding work and observations from trying the application. Start here when assigning changes to an agent. Current behavior is documented in the [activity specification](./activity-specification.md); implementation details are in [integration notes](./integration-notes.md).

## Work queue

- [ ] **AI-01: Visual overview of model integration.** Create a high-level visual explanation that a newcomer can understand without prior project knowledge. Show the learner/browser, backend, evaluator and tutor roles, reactive versus proactive triggers, physics/context inputs, returned results, storage and which decisions belong to the application. Explain the current implementation, with links to the relevant code.
- [ ] **DATA-01: Detailed research records.** Assessment answers are now included in session event exports. Remaining: add exploration, discovery/reveal, hint display/dismissal, and timing events; finalize CSV columns before recruitment. Minimum session/AI/error records already exist.

## Improvement notes from trying the application

Add rough notes here whenever you try the application. Screenshots, exact wording and steps are useful when available; unfinished thoughts are welcome. Give each note a stable ID so it can be referenced in a request.

### Notes to implement

- TESTS-05: In the pre- and posttest, in tasks 2 and 5, improve the representation of the formula and the given values with proper Latex-like rendering. Also make sure, the unit (Newtons) for the calculated results are to the right of the input field, not underneath.  
- TESTS-06: Change the background color of the task box to 

### Instructions for an implementing agent

When asked to implement notes, read this file, the [activity specification](./activity-specification.md), and the relevant [integration notes](./integration-notes.md). Implement the requested IDs; if the request says all ready notes, take those marked ready. Clarify material ambiguity, preserve unrelated behavior, and validate the affected flow in both support conditions. Record a short result and validation under each completed note, then move it below. Do not implement unrelated work-queue items without a request.

Example request: "Implement UX-01 and UX-03 from open-items.md" or "Implement all ready improvement notes from open-items.md."

### Completed improvement notes

- **QUIZ-01: Pre-/post-tests.** Implemented the same six questions before and after the activities, with submissions stored in the participant's activity session and distinguished as `pretest` and `posttest` events. No AI or scoring feedback is provided.
- **TESTS-01.** Both tests use the application's typography, cards, inputs and buttons with the assessment palette across the page. The task cards are centered and answer buttons sit at the bottom right. Browser checks covered all tasks at 1440 px in the reactive condition and 390 px in the proactive condition.
- **TESTS-02.** Removed the diagnostic line and put the requested instruction directly below the smaller, single-color title. Confirmed the wording and placement in both conditions.
- **TESTS-03.** The task count appears once, at the right of the question title. Checked all six tasks in each test in both conditions.
- **TESTS-04.** The top-edge bar advances as answers are confirmed. Checked every task, assessment exits and same-tab reload in both conditions, using developer navigation to reach the post-test. The production build and all 32 existing tests passed.
- **EVAL-01:** Added the two-page UEQ-S after the post-test, with the artifact's instructions and items, full-width text, a background-free example, and right-aligned navigation. Responses are saved as session events. Validation: production build and 32 existing tests passed; targeted browser checks covered both conditions using developer navigation, missing-answer validation, and same-tab reload. Submission and export are covered by API tests.
