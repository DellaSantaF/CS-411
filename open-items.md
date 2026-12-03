# Work queue and improvement notes

Updated 3 December 2026. This is the single place for outstanding work and observations from trying the application. Start here when assigning changes to an agent. Current behavior is documented in the [activity specification](./activity-specification.md); implementation details are in [integration notes](./integration-notes.md).

## Work queue

- [ ] **AI-01: Visual overview of model integration.** Create a high-level visual explanation that a newcomer can understand without prior project knowledge. Show the learner/browser, backend, evaluator and tutor roles, reactive versus proactive triggers, physics/context inputs, returned results, storage and which decisions belong to the application. Explain the current implementation, with links to the relevant code.
- [x] **QUIZ-01: Pre-/post-tests.** Implemented the same six questions before and after the activities, with submissions stored in the participant's activity session and distinguished as `pretest` and `posttest` events. No AI or scoring feedback is provided.
- [ ] **DATA-01: Detailed research records.** Assessment answers are now included in session event exports. Remaining: add exploration, discovery/reveal, hint display/dismissal, and timing events; finalize CSV columns before recruitment. Minimum session/AI/error records already exist.

## Improvement notes from trying the application

Add rough notes here whenever you try the application. Screenshots, exact wording and steps are useful when available; unfinished thoughts are welcome. Give each note a stable ID so it can be referenced in a request.

### Notes to implement
### Instructions for an implementing agent

When asked to implement notes, read this file, the [activity specification](./activity-specification.md), and the relevant [integration notes](./integration-notes.md). Implement the requested IDs; if the request says all ready notes, take those marked ready. Clarify material ambiguity, preserve unrelated behavior, and validate the affected flow in both support conditions. Record a short result and validation under each completed note, then move it below. Do not implement unrelated work-queue items without a request.

Example request: "Implement UX-01 and UX-03 from open-items.md" or "Implement all ready improvement notes from open-items.md."

### Completed improvement notes

- FORMULA-05: after completing the formula discovery, the task box should disappear, the parameter controls should move to the right of the simulation (where the task box was), and the correct descriptions should be displayed with each parameter control. The written-out formula under the simulation should now display the actual values instead of the units.
The participant should be asked to play with them again and make sure they understand them.  A “finish learning experience” button confirms they are ready for the posttest.
  - Implemented: after all four parameters are discovered or revealed, replaced the task box with sliders and correct descriptions; the formula below the scene uses live numbers and retains velocity squared and the calculated force. Added an invitation to explore again and Finish learning experience to open the post-test.
  - Validation: production build, all 32 existing tests and editor diagnostics passed. Targeted browser checks in both conditions covered completion by Check or Reveal, controls moving right, four descriptions, all slider values and force updates, reload retention and post-test navigation. At the enlarged 1530 x 796 viewport, the finish button fits without scrolling and there is no horizontal overflow. Checks used seeded partial discovery states and development providers; no live AI calls.

  - Follow-up: moved Explore again below the formula, restored the symbolic expression above a second numerical line with aligned equals signs and the live force at its right end, removed the standalone spin disclaimer from the completed view, and added 19 px between parameter names and sliders. Validation: production build and editor diagnostics passed; targeted browser checks in both conditions confirmed layout, live force updates and reload, with post-test navigation rechecked in proactive. Finish remains visible at 1530 x 796. No new tests or live AI calls.

- FORMULA-01: Get rid of the second "Formula exploration" title
  - Implemented: Removed the duplicate Formula exploration heading above the scene. Validation: absent in browser checks in both support conditions.

- FORMULA-02: Remove the "Explore the sliders" sentence from the "About this simulation" popup.
  - Implemented: Removed the Explore the sliders sentence while retaining the moving-through-air explanation. Validation: checked the introduction modal in both support conditions.

- FORMULA-03: When a parameter is discovered, display the physical unit (C_L, rho, etc.) next to the value beneath the slider (to have for example C_L = 0.20), increase the font size, and center that horizontally in each box. Also display the unit next to the title of the discovered/revealed parameter in the task box (should say "Lift coefficient C_L"). Once discovered, in the reactive condition, remove the help button in the paramter box, but keep it the same size, so that the parameter name is at the top, then the slider, and then the more prominently displayed unit with the current value.
  - Implemented: Discovered/revealed sliders show larger, centered symbol = value readouts with measurement units; completed task headings include the symbol. Resolved sliders lose their reactive Help button while keeping box dimensions and controls available. Validation: seeded discovered and revealed states in both conditions; box heights stayed unchanged after discovery, unresolved reactive Help remained, and proactive controls had no Help buttons.

  - Follow-up: moved the slider and symbol/value readout 12 px higher in discovered/revealed boxes for more balanced spacing, preserving box dimensions. No tests run, as requested.

- FORMULA-04: Get rid of the box with the legend of the high and low pressure zones and the current force. Expand the written out formula underneath instead with the live calculated Magnus force (by adding "= 0.368 N" to the right side).
  - Implemented: Removed the pressure/force legend box and appended the live force in newtons to the formula. Validation: browser slider change updated the result from 0.346 N to 0.576 N in both conditions; the legend was absent.

Validation for FORMULA-01 through FORMULA-04: production build, all 32 existing tests and editor diagnostics passed. Targeted browser checks used local demo sessions and seeded completion states; no AI calls were needed.

- **AI-02: Delay proactive guidance while typing and block input until dismissal.**
  - Implemented: proactive preparation waits for at least two seconds without typing and for text composition/checking to finish. All activity input is blocked during preparation and the guidance popup; wait/error releases it, and dismissal restores focus.
  - Validation: production build and editor diagnostics passed. No browser checks, test suite or live AI calls, keeping testing minimal as requested.

- **AI-03: Make guidance preparation visible and color guidance borders.**
  - Implemented: Preparing guidance appears to the left of the reactive Help button with a spinning colored border. Proactive status appears beside the target heading. Preparation locks input in both conditions; guidance popups have a static border matching the AI button colors. Reduced-motion settings stop the animation. Interpreted the second occurrence of reactive in the original note as proactive.
  - Validation: production build and editor diagnostics passed; both condition paths reviewed in code. Browser interactions remain unverified.


- TREAD-02: Get rid of the label for what the dashed path is on the top of the treadmill simulation. Also remove the box with the exaggerated motion disclaimer and the current simulation state. Get rid of the horizonal lines in the background of the simulation, and crop the simulation window from the top to get rid of the exessive whitespace. Put the treadmill controls directly underneath the treadmill in the same box. Put the "run again button" in the top right corner of the simulation box.
  - Implemented: removed the previous-path label, background guide lines and visible state/disclaimer footer; cropped 60 SVG units from the top; placed controls directly below the treadmill inside its card and Run again at the top right. Preserved screen-reader state announcements, path comparison, teaching motion and playback locks. Desktop usability takes priority; mobile optimization is not a current requirement.
  - Follow-up: moved Run again to the top right, removed the controls title, renamed the labels to Treadmill direction/speed, and made arrow direction and length reflect selected settings immediately while motion stays paused. No tests run for this follow-up, as requested.
  - Validation: production build and all 32 existing tests passed; no tests added. Checked trajectory bounds for every allowed speed. Browser verification in both conditions remains unverified: the integrated browser failed to open and local Playwright is unavailable.

- TREAD-01: Once one of the three buttons (left middle right) is pressed, before clicking "reveal what happens" the user should be able to change their answer as often as they want.
  - Implemented: predictions remain changeable until Reveal what happens starts playback. Validated repeated selections, latest-choice reload retention and reveal locking in targeted browser checks with development providers in both conditions.

- UI-01: Get rid of the top banner saying whether it's a prototype or the live thing or whatever entirely. Have the progress bar on the top edge of the sreen, the title of the page smaller in the top left corner, and when in dev mode two buttons in the top right corner that let you move forward/backwards a step (page) without having to fill out anything. The goal is to have as much of the simulation+controls on the screen without needing to scroll as possible.
  - Implemented: removed the mode banner, fixed progress to the top edge and moved a compact page title into the header. Server-enabled developer tools show Previous/Next page shortcuts without filling responses; hosted sessions hide them. Validated navigation in both directions, end boundaries, retained responses and hidden shortcuts when disabled; mobile checks found no horizontal overflow.

- UI-02: The first page should display "Enter your key" as the title (in the box), "This is the same 5-digit key you entered in the Google form before." as the small text, and "Start experiment" as the button label. If the key is not recognized, the error message should be displayed in red, and the border of the input field should be red as well. If the participant enters a key that was already used, it should say: "This key has already been used. Please contact the researcher if you couldn't complete the experiment."
  - Implemented: applied the requested entry title, explanatory text and Start experiment label. Rejected keys show red error text and input borders with accessible invalid/error attributes. The server already returned the exact requested used-key message. Validated entry errors in the browser and retained the existing used-key regression check.

- UI-03: In the Formula discovery section, bring the input fields for the four parameters all in one box with the same border like for the previous tasks to keep it consistent and highlight what is evaluated. The parameter input fields don't need to have additional boxes around them, just use a vertical line in the color of the parameter left of each group that is made up of the title ("parameter 1"), the input field, and the check / reveal button.
  - Implemented: all four formula responses share the same highlighted task border as the treadmill tasks. Individual groups use only their parameter-colored left line. Validated independent discovery and completed wording in both conditions, plus the shared border and mobile layout.


- **ACCESS-01: Prevent restarting completed participation before the main study.** The pilot currently allows the same participant ID/key to start another attempt after completion. This is acceptable for the pilot (Demo Keys). Before real recruitment, enforce the restriction on the server, define what counts as completion once quizzes exist, and show a clear participant-facing message. Preserve an explicit pilot/researcher testing workflow. Re-entry for incomplete attempts needs a decision during implementation.
  - Implemented: study keys are consumed server-side on first entry; repeated starts are rejected for completed and incomplete participation. Completion means successful post-test submission. Local demo keys stay reusable; hosted pilots use fresh keys. Validated concurrent-start handling in both conditions and duplicate rejection after completion.

- ACCESS-02: The keys are too long for our simple study design. Minimize them to 5 characters.
  - Implemented: the generator produces unique five-digit numeric string keys across both conditions, retaining leading zeros. Validated 1,000 generated keys and leading-zero entry/reload.

- ACCESS-03: Get rid of the key hashing alltogether. I just want to be able to generate a set of keys for both conditions that I can give to the participants, the mapping to the actual person is kept secret and only with the researchers anyway. In the data we collect, it should then also just reference the key directly.
  - Implemented: mappings store only the key and condition; removed participant key hashing and random participant IDs. Collected data references participant_key directly. No legacy data migration. Validated import rules and both CSV exports.

- ACCESS-04: We also don't need any additional session logic, since there should only be one session per key and if it fails for some reason (e.g. user closes browser) then it's ok to be uncompleted (and needs to be marked as such in the data, which is already the case I think). Reloading the tab should be ok, but I think that's also already the case.
  - Implemented: one stored participation per study key, with completed=true only after saved post-test submission; abandonment stays incomplete. Same-tab reload retains authentication, progress and drafts. No key-based restart/recovery flow. Validated reload, rejected re-entry, failed-start records and completion exports.

Validation: automated tests, production build and hosting bundle check passed. Browser checks used development providers; details and limits are in [integration notes](./integration-notes.md).
