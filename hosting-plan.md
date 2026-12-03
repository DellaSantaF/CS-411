# Hosting architecture and scope

The hosting milestone is complete. This file retains architectural decisions; [the operation guide](./hosting-guide.md) owns setup and usage instructions, [integration notes](./integration-notes.md) own verification evidence, and [open items](./open-items.md) own future work. The original implementation plan is available in Git history.

## Architecture

For a classroom experiment of 20-30 participants, use the existing Netlify site for the React frontend, same-origin backend functions and private site-wide Blobs. The backend protects the OpenAI key, assigns participant conditions, invokes AI and persists records. The researcher uses a protected admin interface to import key/condition mappings and export CSVs for Excel or Sheets.

Private site-wide storage survives function instances and redeploys. Separate participant/session records and unique event keys avoid a shared writable dataset. Each attempt has one browser tab serializing mutations; strong reads alone do not provide atomic updates. Ambiguous persistence failures stop the attempt rather than replaying billable calls.

## Scope decisions

- Keep Netlify and target free hosting; OpenAI calls are separately billable. Monitor actual account usage rather than assuming capacity.
- Researchers assign conditions through generated keys; no automatic randomization or participant accounts.
- Use each five-digit key directly as the participant identifier. Allow one participation per study key, including incomplete participation; same-tab refresh retains progress. Successful post-test submission defines completion. Local demo keys remain reusable for testing.
- Participants stay online in one tab. Interrupted attempts may be excluded; no substantial offline, multi-device or reconnection system.
- CSV exports rather than SQL/Supabase administration or a live Google Sheets integration. No study/test versioning or automated backup service in the current scope.
- Preserve the approved learning activity unless a requested improvement changes it; no repeated pedagogy approval gate for hosting.
