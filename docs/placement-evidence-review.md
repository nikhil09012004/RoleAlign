# Local placement evidence review

Activate the project virtual environment and run the API from the repository root on a trusted workstation with `python -m uvicorn app.api:app --app-dir . --host 127.0.0.1 --port 8022 --no-proxy-headers`.
Keep the frontend on loopback too. Do not expose this mode behind a reverse proxy or port forward.
Configure its process environment with `RESUMEX_REVIEW_MODE=local`,
`RESUMEX_REVIEWER_ID` (your reviewer identifier), and `RESUMEX_REVIEW_TOKEN`
(a randomly generated secret of at least 32 characters). Keep the secret out of
frontend environment variables, URLs and source control. Open the development
frontend at `/#placement-review` and enter the token in the reviewer form. The
browser keeps it in memory for the current page. The server derives the reviewer
identity from its own configuration.

The review routes require loopback, reject forwarding headers, and require a matching bearer token. Disabled mode
returns 404. This is a single-operator local workflow. A shared deployment needs
real user authentication, reviewer authorization, and TLS.

Reviews target the assigned company-specific roles in the picker. The internal
view also shows their unresolved observations. Unresolved interpretations and
ambiguous ownership can be rejected or held for clarification. Every approval requires a matching skill and strength in the verified citation.
Supported wording includes a direct assertion or an explicit skills heading with a single named item.
A complete, explicitly qualified OR statement must name exactly the original branches.
Ambiguous, illustrative and conflicting wording requires clarification. The reviewer sees the reason
for a held choice. History remains visible when an earlier approval lacks verified support.
A successful approval records the exact source quotation alongside both strengths.

The first save initializes `outputs/placement_review/approval-ledger-v1.sqlite3`.
This is a separate SQLite ledger with append-only decisions and optimistic
revision checks. Back up the closed database file, or export the full JSON
history with the authenticated `GET /api/placement/review/export` route.
The export includes schema, count, last revision and SHA-256 of the canonical
backup payload. Restore into a new file only with
`python -m app.placement_review_store backup.json path/to/new-ledger.sqlite3`.
The command verifies compatibility, checksum, and round-trip history before
publishing the new ledger. Keep the original as a backup and stop the API before
switching files. SHA-256 detects corruption. It does not authenticate a backup
obtained from an untrusted sender.
Keep exports private because they contain reviewer identities and notes.

The student preview shows evidence approvals and recalculates readiness.
Every branch of a displayed alternative must be approved to count the group.
Scoring remains disabled in Stage 2 even when three required criteria qualify.

The exact Phase F build manifest identifies the publication and pins the verified
evidence files. For an intentional new publication, use the separately approved
Phase F build workflow to publish a consistent manifest and content set, then
restart the API to load the new snapshot. Verify its publication ID in the
reviewer view before reviewing again. Decisions from old publications, including
legacy schema v1 events, remain visible but require fresh review to count.
Schema v1 ledgers migrate in place on the first successful new decision by
updating SQLite's schema marker. Prior event payloads remain unchanged.
