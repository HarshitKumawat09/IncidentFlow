# IncidentFlow

An incident tracker for an on-call engineer. When a service fails, the dashboard shows who owns the problem, how long remains before its resolution target and what was tried during recovery.

## Interactive demo

Download [demo.html](docs/demo.html) and open it in a browser. It includes the React application and seven fictional incidents. Reloading the file restores the examples. The demo makes no database writes.

1. Select **Overdue** and open **Webhook delivery failures**.
2. Assign an engineer, select **Investigating**, add a note and save. Reopen the incident to inspect the history.
3. Move it to **Monitoring** and save. Reopen it, choose **Resolved**, describe how recovery was verified and save.
4. Select **Resolved** to review elapsed time and the final timeline. Search by service, owner, title or ID. Use **Report incident** to create another case.

## Run the MERN application

Use Node.js 22.11+ and MongoDB Community Server 8 or a MongoDB connection string with a database name. Run commands from the repository root.

```sh
npm ci
npm run build
npm test
```

If MongoDB is already running on port 27017, skip this step. Otherwise, with mongod on PATH, start a database in a separate terminal and leave it running.

```sh
npm run db
```

Wait for **Waiting for connections**. The default URI is `mongodb://127.0.0.1:27017/incidentflow`. To override it, copy `.env.example` to `.env` and set MONGO_URI. Keep credentials out of Git.

```sh
npm run test:db
npm start
```

Open [the dashboard](http://127.0.0.1:4173). The database starts empty. Create an incident and reload to check persistence. **Try sample data** opens an isolated demo. Rebuild after frontend edits and restart Node after server changes.

## Design

- **React** renders the dashboard and editor. The browser uses fetch with same-origin JSON requests. esbuild produces the self-contained HTML. Refresh fetches saved changes and a 15-second timer updates the displayed deadlines.
- **Node.js and Express** serve the compiled client and API. The server validates input independently. Shared rules in `src/workflow.js` and `src/incident.js` also drive the offline demo.
- **MongoDB** stores one document per incident, including its newest-first activity history. A conditional write matches both ID and version so a second editor cannot silently overwrite the first. A conflict returns HTTP 409. Close the editor and refresh before retrying.
- **Resolution targets** are 1, 4, 12 and 24 hours for Critical, High, Medium and Low. Reprioritising preserves the original reporting time. Resolution requires a note. Resolved incidents are read-only except for confirmed deletion.

| Request | Behaviour |
| --- | --- |
| GET /api/incidents | List newest reports first |
| POST /api/incidents | Create an Open incident, return 201 |
| PUT /api/incidents/:id | Submit editable fields, current version and optional note |
| DELETE /api/incidents/:id?version=N | Delete only the selected revision, return 204 |

Example POST body

```json
{
  "title": "Payment requests time out",
  "service": "Checkout",
  "owner": "Priya",
  "description": "Customers cannot confirm card payments.",
  "priority": "Critical",
  "status": "Open"
}
```

## Testing

- `npm test` runs 14 checks covering validation, SLA calculations, React rendering, version conflicts and HTTP error handling. Express tests use a simulated collection to exercise failures deterministically.
- `npm run test:db` starts a temporary HTTP server against a real MongoDB collection with a unique name. Two simultaneous edits must return one success and one conflict. The test checks the saved history and deletion, then drops its collection. Use a development database with collection creation and deletion permissions.
- `npm run demo` rebuilds the client and refreshes the checked-in interactive demo.

### Manual checks

Open the same incident in two tabs. Save a change in the first and submit the older form in the second. The second should offer to reload the list. Copy any unsaved notes before confirming. Try a blank resolution note and check that the incident remains in Monitoring.

## Code0 development experience

I used the CodeZero VS Code extension with OpenRouter for three reviews. Codex assisted with implementation, independent checks against the source and test execution.

| Activity | Code0 feedback | Verification and outcome |
| --- | --- | --- |
| API errors and editor recovery | The client dropped HTTP status codes and the editor offered no recovery action. | Traced the error through src/data.js and src/Editor.jsx. The server already suggested a refresh. The client now retains the status and offers a confirmed reload on HTTP 409. Server failures and database errors return distinct, sanitised messages. |
| MongoDB and server startup | Review the version checks, startup diagnostics and HTTP listen failures. | Checked the createdAt index against the sort and tested two competing writes. Kept the conditional version check. Added startup stage and error code reporting, plus bounded HTTP shutdown. Starting a second server on the same port produced EADDRINUSE and exited with code 1. |
| Validation and SLA tests | Missing versions looked like stale edits, late resolutions were hard to identify, and malformed requests lacked coverage. | Reproduced the original 409 for a missing version. Added tests for 400 versus 409, invalid DELETE versions, malformed JSON and oversized requests. Resolved rows now show on-time or late outcomes without adding closed incidents to the active overdue count. |

## Limitations

This is a local single-workspace tool. Owners are text labels. There is no authentication, pagination or push notification service. Keep the API on localhost. Changes made in other tabs appear after refresh. The offline demo resets on reload. Automated rendering checks cover the dashboard and locked editor. A manual browser walkthrough remains outstanding.
