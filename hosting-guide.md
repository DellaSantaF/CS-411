# Deploy and run the classroom activity

The user confirmed on 1 December 2026 that Netlify hosting is set up and working. The deployment steps below are an operation/redeployment reference, not outstanding initial setup. Verification evidence is recorded in [integration notes](./integration-notes.md); no production URL has been recorded here. Use Node **24.x** (local verification: 24.13.1); Node 22.18+ also runs local development.

## What runs where

The **frontend** is the activity downloaded into the participant’s browser. **Functions** are the server code Netlify runs when the browser checks a key, checks an answer, or requests help. They keep the OpenAI key away from participants. **Blobs** is private storage in the same Netlify site: it holds key/condition mappings, session authentication, recent tutor context and research records. No SQL, Supabase or Google Sheets connection is needed. OpenAI calls remain billable; hosting targets the existing free Netlify plan.

## Deploy the existing site

1. Sign in at [Netlify](https://app.netlify.com/), open the **existing project**, then **Project configuration → Build & deploy → Continuous deployment**. Connect `DellaSantaF/CS-411` and select the branch containing these changes. If the site previously used drag-and-drop uploads, connect Git now: uploading only the frontend folder does not deploy the backend.
2. Use the repository root as the base directory. The committed [configuration](./netlify.toml) sets build command `npm run build`, publish directory `dist`, functions directory `netlify/functions`, Node 24 and API routing before the page fallback. Build/runtime must both use Node 24 (`NODE_VERSION=24`, `AWS_LAMBDA_JS_RUNTIME=nodejs24.x`). Do not create another site or upgrade the plan by default.
3. In **Project configuration → Environment variables → Add a variable**, add the following. Put secrets in **Functions** scope if your account supports scopes; otherwise use the available server environment setting. Limit live values to the intended production context, not untrusted deploy previews. Netlify configuration-file build variables alone are not a substitute for function runtime variables.

   | Name | Value |
   | --- | --- |
   | `AI_MODE` | `live` |
   | `OPENAI_API_KEY` | Enter the existing API key privately in Netlify |
   | `OPENAI_MODEL` | `gpt-6-luna` |
   | `OPENAI_MAX_CALLS_PER_SESSION` | `200` |
   | `DEVELOPER_TOOLS` | `0` (hosted function also hard-disables developer tools) |
   | `ADMIN_SECRET` | A new long random researcher password, saved privately by the team |

   Leave `OPENAI_EVALUATOR_MODEL` and `OPENAI_TUTOR_MODEL` absent/blank unless intentionally overriding the shared model. Never use a `VITE_` prefix for secrets, put secrets in URLs, commit them, or send them in chat. Enter secrets yourself in the dashboard.
4. **Deploys → Trigger deploy → Deploy site** (or push the selected Git branch). Wait for a successful production deploy. Inspect the deploy log and Functions list: an `api` function must exist. The physics reference is explicitly included in its bundle. Open the project’s actual production URL from Netlify; no site ID is supplied by this repository.
5. Open that URL with `/admin` appended. Enter `ADMIN_SECRET` in its password field. The page retains it only until reload; authorized requests send it in a header. Import the generated JSON mapping below. Named private site-wide Blobs stores are created on their first writes; there is no separate database initialization. They survive function instances and redeploys of this same site.

## Generate and distribute keys

From the repository folder in PowerShell:

```powershell
npm.cmd ci
npm.cmd run keys -- --condition reactive --count 15
npm.cmd run keys -- --condition proactive --count 15
```

These append to the private ignored `participants.local.json` mapping and create separate `participant-keys-<condition>-<timestamp>.csv` handout files containing five-digit keys and conditions. Keep both private. Researchers choose randomization and distribute each learner’s own key themselves.

At `/admin`, select **Import participant mapping** and upload `participants.local.json`, not a handout CSV. The confirmation reports counts by condition. Reimporting the same mapping is safe and does not unlock used keys; new keys merge, and attempts to change existing conditions fail. If an import is interrupted, repeat the same file; no existing assignment is replaced. Importing works without restarting/deploying the hosted API. For the ordinary local Node server, restart to load files generated since startup, or import through its local admin page.

The activity URL is `/`. `/admin` is for researchers. `/developer` and `/api/developer` are unavailable on the hosted function; demo keys cannot start hosted sessions. Participants need internet and **one tab per attempt**. Different keys can run simultaneously. Each generated key allows exactly one participation. Starting creates its record atomically; a used key cannot start again, including when abandoned or completed. The internal session ID equals the study key. Same-tab refresh keeps authentication and progress. Closing the tab or losing its saved state does not allow key-based recovery; issue a fresh key if a researcher authorizes a replacement. Local demo keys remain reusable; hosted pilot tests require fresh keys.

Keep keys as text throughout: `00427` is five characters, not the number 427. In Excel/Sheets, import CSV key columns as **Text**; quoting alone does not prevent numeric conversion. The mapping JSON has only string keys and conditions, for example `[{"key":"00427","condition":"reactive"}]`. Research exports contain the key directly; researchers keep personal mappings separately.

### Clean transition from test data

This access revision uses fresh private stores `magnus-participants-v2`, `magnus-sessions-v2` and `magnus-events-v2`. The earlier test stores are no longer read or migrated. Generate a new mapping and import it after deploying this revision. If an old local `participants.local.json` exists, delete that test mapping and its obsolete handouts before generating new keys. Old hashed mappings are rejected. Old hosted test stores can be deleted through Netlify; this code change does not delete remote stores. Clear old activity tab data or use a fresh tab before testing. Existing test keys/tokens do not carry over.

## Pilot checklist for future deployments

Use separate pilot keys, one reactive and one proactive, in two browser profiles. Overlap their sessions: enter keys, check different answers, request reactive help and allow proactive help/wait. Confirm the correct condition, separate participant keys and session records, independent history/counts, and no reactive Help buttons in the proactive condition. Refresh one tab after completed requests to check that authentication survives another function invocation. Confirm `/developer` fails and demo keys are rejected.

In a logged-out admin page, session lists/imports/exports must fail. Log in to `/admin`, refresh the list and download both CSVs. Open them in Excel or import into Google Sheets and verify the pilot rows and multiline answers. Do not make 200 live calls to test the cap: automated tests use a small cap and mocked providers. Existing tests preserve the approved rubrics, controls, physics and timers; no new learning-validation gate is required.

The user has checked the hosted pilot mapping, admin session list, both CSV downloads, concurrent participation and production access restrictions. No function errors were reported and Netlify/OpenAI usage is fine. The Netlify environment explicitly sets the call allowance to 200. This checklist remains useful for future deployments; it does not imply every sub-check was individually reported.

Local checks: `npm.cmd test`, `npm.cmd run build`, `npm.cmd run hosting:check`. The last command checks Netlify packaging and runs the packaged function with local Blobs and external requests blocked. TypeScript 6 is pinned because the packaging parser currently fails with TypeScript 7’s native API.

## Export and interpret records

At `/admin`, enter the password and choose **Download sessions.csv** or **Download events.csv**. Both downloads fetch one attempt at a time and assemble the CSV in the browser. Export after participant requests have finished, and keep the page open until the download finishes. The **Refresh sessions** table retains the operational status and AI limit fields.

`sessions.csv` includes one row per participant who started the activity, including incomplete attempts.

| Columns | Meaning |
| --- | --- |
| `participant_key`, `condition` | Study key and assigned support condition |
| `completed`, `ai_calls_used` | Post-test submission status and number of live AI calls reserved |
| `pretest_task_1_score`–`pretest_task_6_score`, `posttest_task_1_score`–`posttest_task_6_score` | Researcher-assigned points. Ungraded cells are blank. |
| `ueq_s_item_1`–`ueq_s_item_8` | Submitted UEQ-S ratings from 1 to 7, left to right |
| `simulation_control_interactions` | Slider adjustments counted once on release, treadmill direction clicks, and **Run again** clicks |
| `mean_guidance_display_ms` | Mean elapsed time across recorded guidance dismissals, rounded to the nearest millisecond. Blank when no dismissal is recorded. |
| `prediction_time_ms`, `explanation_time_ms`, `formula_time_ms` | Cumulative visible-tab time in the two treadmill tasks and formula exploration. Incomplete tasks report the most recent saved duration. Blank when no timing was captured. |
| `qualitative_q1`–`qualitative_q6` | Submitted qualitative responses. The optional sixth answer may be blank. |

`events.csv` orders records by server time and uses `participant_key, condition, server_time, event_type, stage, target, value`. The stage is blank at session start. Examples include a confirmed task answer with its calculation work, a slider value, displayed evaluator feedback, and a guidance dismissal with its reason and time shown. Composite values such as run settings and guidance details use JSON in the value cell.

Local demos reuse keys, so the latest attempt for each demo key supplies its session summary.

CSV quotes/commas/newlines are escaped. Potential spreadsheet formulas in learner text receive a leading apostrophe, so spreadsheet programs treat them as text. Tokens and private evaluator diagnostics are never exported or returned to participants. Records are private Blobs JSON internally; CSV is generated on demand. Store downloaded exports privately after class; no automatic backup service is included.

For scripted researcher reads, use the password in an `Authorization: Bearer …` header: `GET /api/admin/sessions`, `GET /api/admin/sessions.csv`, `GET /api/admin/events.csv?session_id=<session-id>`. Import uses `POST /api/admin/import` with `{ "participants": [ ...key/condition mapping... ] }`. Do not put the password in the query string.

## Errors, usage and local operation

Netlify **Deploys** shows build errors. The project’s **Logs & metrics → Functions** (or **Functions → api → logs**, depending on dashboard layout) shows runtime errors and provider usage counts. Logs omit credentials, learner text and private evaluator diagnostics. `/admin` and the exports show interrupted attempts, cap counts and minimum error records. If storage itself fails, an error may exist only in function logs or as a pending reservation; exclude that attempt manually rather than retrying a billable request.

The browser serializes every session mutation in its tab. Functions use strong reads and persist reservations/results before replying. Strong reads are not atomic updates; this design relies on the supported single-tab writer. There is no process-local lock or global classroom queue. Duplicating an attempt’s tab or sharing its token is unsupported. An ambiguous timeout/persistence error stops queued mutations and asks the learner to contact the researcher. Drafts stay in that tab; a replacement requires a fresh key from the researcher. Re-entering the consumed key cannot restart participation.

Each attempt allows **200 attempted live provider calls** by default. Failed calls and model-generated wait decisions count; cached evaluations, local throttle waits and untouched-slider prompts do not. The 200th reservation sets the reached flag/timestamp. Further provider requests record blocked events and show a distinct limit message; they do not count as incorrect answers or complete tasks. This is not an account-wide spending limit. Each study key has one allowance; re-entry cannot reset it. Check Netlify’s team **Usage & billing** and the OpenAI project usage/budget controls after the overlapping pilot. Confirm the existing free plan’s actual allowance; no paid upgrade is assumed.

For free local substitutes, use `AI_MODE=development`, then `npm.cmd run dev`, and open `http://127.0.0.1:5173/`. Local `/admin` works if you set `ADMIN_SECRET` locally. Ordinary local development uses memory-only storage and loses server records on restart; hosted functions always use Blobs with no memory fallback. To preview the built local site, run `npm.cmd run build`, then `npm.cmd start` and open `http://127.0.0.1:3001/`. Existing demo keys work locally when developer tools are enabled.

For local overrides, use the settings in [.env.example](./.env.example) and restart after changes. Terminal environment values take precedence over the local environment file. Local secrets are not automatically copied to Netlify.

Initial hosting setup is complete by user report. Privately retain exports. Future work is tracked in [open items](./open-items.md). Freeze the activity before real recruitment.
