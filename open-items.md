# Work queue and improvement notes

Updated 1 December 2026. This is the single place for outstanding work and observations from trying the application. Start here when assigning changes to an agent. Current behavior is documented in the [activity specification](./activity-specification.md); implementation details are in [integration notes](./integration-notes.md).

## Work queue

- [ ] **AI-01: Visual overview of model integration.** Create a high-level visual explanation that a newcomer can understand without prior project knowledge. Show the learner/browser, backend, evaluator and tutor roles, reactive versus proactive triggers, physics/context inputs, returned results, storage and which decisions belong to the application. Explain the current implementation, with links to the relevant code.
- [ ] **ACCESS-01: Prevent restarting completed participation before the main study.** The pilot currently allows the same participant ID/key to start another attempt after completion. This is acceptable for the pilot. Before real recruitment, enforce the restriction on the server, define what counts as completion once quizzes exist, and show a clear participant-facing message. Preserve an explicit pilot/researcher testing workflow. Re-entry for incomplete attempts needs a decision during implementation.
- [ ] **QUIZ-01: Pre-/post-tests.** Supply and implement question content and scoring; current pages are placeholders.
- [ ] **DATA-01: Detailed research records.** Add exploration, discovery/reveal, hint display/dismissal, timing and test data; finalize CSV columns before recruitment. Minimum session/AI/error records already exist.

## Improvement notes from trying the application

Add rough notes here whenever you try the application. Screenshots, exact wording and steps are useful when available; unfinished thoughts are welcome. Give each note a stable ID so it can be referenced in a request.

### Notes to implement

<!-- Copy the template below for each observation. -->

### Note template

- **ID / title:** UX-01 - Short description
- **Where:** Stage, control, and reactive/proactive condition if relevant
- **Observed:** What happened; reproduction steps if useful
- **Wanted:** What should change, or the problem to solve
- **Priority:** Before study / nice to have / undecided
- **Status:** Draft / ready / in progress / done


### Instructions for an implementing agent

When asked to implement notes, read this file, the [activity specification](./activity-specification.md), and the relevant [integration notes](./integration-notes.md). Implement the requested IDs; if the request says all ready notes, take those marked ready. A draft is an observation to discuss, not an instruction to change the application. Clarify material ambiguity, preserve unrelated behavior, and validate the affected flow in both support conditions. Record a short result and validation under each completed note, then move it below. Do not implement unrelated work-queue items without a request.

Example request: "Implement UX-01 and UX-03 from open-items.md" or "Implement all ready improvement notes from open-items.md."

### Completed improvement notes

No improvement notes have been implemented from this section yet.
