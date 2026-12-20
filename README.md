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
npm install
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

## Tests and limitations

Six automated checks passed with `npm test` equivalent Node test commands. They cover input validation, SLA boundaries, lifecycle rules, stale edits, Express responses with a simulated collection and React rendering. The rendering test caught an extra minute in overdue durations. Elapsed overdue minutes now round down.

The separate database test passed against local MongoDB 8.0.4. It creates a temporary collection, sends real HTTP requests, checks that only one of two competing edits succeeds and verifies deletion. It needs permission to create and drop that temporary collection.

This is a local single-workspace tool. Owners are text labels. There is no authentication, paging or push notification service. Keep the API on localhost. Browser interaction and a clean install from the npm registry still need verification. The development build used locally available packages.

## AI development experience

Codex assisted with implementation, tests and documentation. Code0 activities are pending. The following are planned checks, not completed usage claims.

| Task | Code0 contribution | Independent verification | Outcome |
| --- | --- | --- | --- |
| Review lifecycle validation | Pending | Try skipping Monitoring and resolving without a note | Pending |
| Review concurrent edits | Pending | Run the database test and inspect the 200 and 409 responses | Pending |
| Review SLA time display | Pending | Compare the overdue row to its report time and test the deadline boundary | Pending |
