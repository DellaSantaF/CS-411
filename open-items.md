# Work queue and improvement notes

Updated 3 December 2026. This is the single place for outstanding work and observations from trying the application. Start here when assigning changes to an agent. Current behavior is documented in the [activity specification](./activity-specification.md); implementation details are in [integration notes](./integration-notes.md).

## Work queue

- [ ] **AI-01: Visual overview of model integration.** Create a high-level visual explanation that a newcomer can understand without prior project knowledge. Show the learner/browser, backend, evaluator and tutor roles, reactive versus proactive triggers, physics/context inputs, returned results, storage and which decisions belong to the application. Explain the current implementation, with links to the relevant code.
- [x] **QUIZ-01: Pre-/post-tests.** Implemented the same six questions before and after the activities, with submissions stored in the participant's activity session and distinguished as `pretest` and `posttest` events. No AI or scoring feedback is provided.
- [ ] **DATA-01: Detailed research records.** Assessment answers are now included in session event exports. Remaining: add exploration, discovery/reveal, hint display/dismissal, and timing events; finalize CSV columns before recruitment. Minimum session/AI/error records already exist.

## Improvement notes from trying the application

Add rough notes here whenever you try the application. Screenshots, exact wording and steps are useful when available; unfinished thoughts are welcome. Give each note a stable ID so it can be referenced in a request.

### Notes to implement

  - TREAD-01: Once one of the three buttons (left middle right) is pressed, before clicking "reveal what happens" the user should be able to change their answer as often as they want.
  - UI-01: Get rid of the top banner saying whether it's a prototype or the live thing or whatever entirely. Have the progress bar on the top edge of the sreen, the title of the page smaller in the top left corner, and when in dev mode two buttons in the top right corner that let you move forward/backwards a step (page) without having to fill out anything. The goal is to have as much of the simulation+controls on the screen without needing to scroll as possible.
  - AI-02: In the proactive condition, an AI guidance box should not pop up while the user is typing in an input field. Solve this by adding a minimum time (2 s) without typing activity before guidance shows, and don't let the user continue to type (block input) before they clicked away the pop-up.
  - AI-03: In both conditions, when starting to generate a Tutor response, display that it's generating through a moving border glow animation in the colors of the AI-help button on the box it's generating the help for before displaying the pop-up. The pop-up should have a static border in the same colors.
  - UI-02: The first page should display "Enter your key" as the title (in the box), "This is the same 5-digit key you entered in the Google form before." as the small text, and "Start experiment" as the button label. If the key is not recognized, the error message should be displayed in red, and the border of the input field should be red as well. If the participant enters a key that was already used, it should say: "This key has already been used. Please contact the researcher if you couldn't complete the experiment."
  - UI-03: In the Formula discovery section, bring the input fields for the four parameters all in one box with the same border like for the previous tasks to keep it consistent and highlight what is evaluated. The parameter input fields don't need to have additional boxes around them, just use a vertical line in the color of the parameter left of each group that is made up of the title ("parameter 1"), the input field, and the check / reveal button.



### Instructions for an implementing agent

When asked to implement notes, read this file, the [activity specification](./activity-specification.md), and the relevant [integration notes](./integration-notes.md). Implement the requested IDs; if the request says all ready notes, take those marked ready. Clarify material ambiguity, preserve unrelated behavior, and validate the affected flow in both support conditions. Record a short result and validation under each completed note, then move it below. Do not implement unrelated work-queue items without a request.

Example request: "Implement UX-01 and UX-03 from open-items.md" or "Implement all ready improvement notes from open-items.md."

### Completed improvement notes

- **ACCESS-01: Prevent restarting completed participation before the main study.** The pilot currently allows the same participant ID/key to start another attempt after completion. This is acceptable for the pilot (Demo Keys). Before real recruitment, enforce the restriction on the server, define what counts as completion once quizzes exist, and show a clear participant-facing message. Preserve an explicit pilot/researcher testing workflow. Re-entry for incomplete attempts needs a decision during implementation.
  - Implemented: study keys are consumed server-side on first entry; repeated starts are rejected for completed and incomplete participation. Completion means successful post-test submission. Local demo keys stay reusable; hosted pilots use fresh keys. Validated concurrent-start handling in both conditions and duplicate rejection after completion.

- ACCESS-02: The keys are too long for our simple study design. Minimize them to 5 characters.
  - Implemented: the generator produces unique five-digit numeric string keys across both conditions, retaining leading zeros. Validated 1,000 generated keys and leading-zero entry/reload.

- ACCESS-03: Get rid of the key hashing alltogether. I just want to be able to generate a set of keys for both conditions that I can give to the participants, the mapping to the actual person is kept secret and only with the researchers anyway. In the data we collect, it should then also just reference the key directly.
  - Implemented: mappings store only the key and condition; removed participant key hashing and random participant IDs. Collected data references participant_key directly. No legacy data migration. Validated import rules and both CSV exports.

- ACCESS-04: We also don't need any additional session logic, since there should only be one session per key and if it fails for some reason (e.g. user closes browser) then it's ok to be uncompleted (and needs to be marked as such in the data, which is already the case I think). Reloading the tab should be ok, but I think that's also already the case.
  - Implemented: one stored participation per study key, with completed=true only after saved post-test submission; abandonment stays incomplete. Same-tab reload retains authentication, progress and drafts. No key-based restart/recovery flow. Validated reload, rejected re-entry, failed-start records and completion exports.

Validation: automated tests, production build and hosting bundle check passed. Browser checks used development providers; details and limits are in [integration notes](./integration-notes.md).
