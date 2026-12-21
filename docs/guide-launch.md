# One-time guide launch notices

Each request covers one guide in one language. The public form only queues requests. The release command is private to the operator and never runs on deployment. No guide is enabled for launch by this change.

## Single opt-in and abuse checks

The reader requests one message in one click. No confirmation email goes out. An address could be mistyped or entered by someone else, so this is an unverified request. Never treat it as proof of identity, account access or permission for further mail. The launch copy explains why it arrived and how to disregard it.

The form accepts up to 30 attempts per network address in each ten-minute window. Shared networks share that allowance. Repeats count equally to keep signup status private. Missing network information stops intake. Each guide has space for 10,000 requests. At capacity, both new and repeat requests show an error. Other guides remain open.

Before dispatch, check aggregate counts by day and language in D1. Investigate spikes and complaints, hold suspicious requests for review and exclude unverified batches that look automated. Remove unwanted records privately. If a guide is abandoned, close intake and delete its pending requests. Revisit address confirmation if abuse becomes a problem.

## Preview

Run from the site repository with Node.js 24.2 or newer. Use exactly one of `daily`, `front-desk` or `show-sell`.

```sh
node scripts/guide-launch.mjs daily
node --test scripts/guide-launch.test.mjs
```

The first command prints both versions without looking up recipients. The tests use a local in-memory database and simulated HTTP responses. No credentials are required.

## Prepare one release

1. Finish the paid guide. Verify pricing, checkout and customer access in both languages. Replace both signup forms with working purchase links. Add `data-guide-available="daily"` to those links, substituting the correct guide slug. The operator command checks both live pages for this marker and for removal of `id="guide-notice"` before touching the queue.
2. Reconcile earlier explicit email requests for the selected guide with the queue in the private production database. Use the original language and one row per address and guide. Exclude inquiries, worksheet downloads and newsletter signups. Do not import test data.
3. Honor withdrawals received at support@keegoid.com. Pause any launch first. In a private, parameterized D1 session, delete the matching `guide_requests` row using `WHERE guide = ? AND email = ?`. Check for an in-flight send if already claimed. Never put addresses in shell history, public logs or this repository.
4. Provide `CLOUDFLARE_ACCOUNT_ID` and an authorized D1 token in `CLOUDFLARE_API_TOKEN` to the operator process. The command selects only `keegoid-guide-notices-production`. Supply a dedicated short-lived Gmail OAuth access token in `KEEGOID_GUIDE_GMAIL_ACCESS_TOKEN` with the [profile](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users/getProfile) and [send](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/send) scopes (`gmail.metadata` and `gmail.send`). It must belong to the primary work mailbox `keegan@keegoid.com`. Keep these credentials out of Pages, the repository and other services.
5. Verify the mail authorization and delivery with an isolated test recipient before a real launch. Check provider limits and approve the release message, recipient scope and sender before sending.

## Dispatch and recovery

Only after launch approval, run `node scripts/guide-launch.mjs daily --send` with the approved slug. The command closes intake for that guide, then claims one unclaimed request at a time. It sends one private email per recipient. A Gmail message ID indicates acceptance. Inbox delivery remains unconfirmed. The command removes accepted rows and leaves other guides untouched.

A failure stops the run. A claimed row remains on hold if delivery is uncertain, cleanup failed or the address was skipped. Never clear claims in bulk. Compare held rows to the work mailbox’s Sent folder privately. Delete confirmed deliveries, test rows and withdrawals. Only clear `claimed_at` for a specific request after confirming that no message went out and that the request is still valid. A repeat command skips held rows and processes the remaining requests. Keep the guide closed after launch.
