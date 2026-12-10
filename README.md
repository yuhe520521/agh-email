# Email workbench

## What this is

A mailbox workbench for the AGH Harness. It reads and writes mail across several accounts at once: IMAP, POP3 and SMTP accounts, Google and Outlook OAuth sign-in, AgentMail API inboxes, one-click server auto-discovery, a local contacts book with pinyin autocomplete, drafts that never send themselves, scheduled delivery, attachment handling and folder housekeeping.

The package exposes the mailbox as AGH tools, so the assistant can list, read, search, draft, reply and send mail while every outgoing message still passes the review rules you set.

## Installation

```bash
agh package add agh-email
```

Restart the workbench after installing so the new tools appear.

## Configuration

Accounts are read from the `AGH_EMAIL_ACCOUNTS` environment variable. It holds either an array of account objects or an object with an `accounts` array. Each account uses these fields:

- `name` — the account label used by every tool, for example `work`.
- `user` — the mailbox address.
- `password` — the app password or authorization code for password accounts.
- `authKind` — `password` or `oauth2`.
- `imap` — `{ host, port, secure }` for the receiving server.
- `smtp` — `{ host, port, secure }` for the sending server.
- `pop3` — optional `{ host, port, secure }` when the account cannot use IMAP.
- `apiKey` — for API inboxes instead of a password.
- `proxy` — optional proxy URL used for this account.

New accounts can be filled in by hand, or you can point the account at a provider preset and let the server auto-discovery probe the offline provider table, MX records, SRV records, Autoconfig and the ISPDB database before falling back to manual endpoints.

Local state lives next to the workbench profile: the contacts database, saved drafts, scheduled jobs and OAuth tokens are kept on this machine only.

## Getting an API Key / Signing in

Password accounts need an app password from the mail provider, not the normal login password — enable two-step verification first, then create a dedicated authorization code.

Google accounts need your own desktop OAuth application; Outlook accounts can use device code sign-in or browser sign-in with a registered application. AgentMail inboxes need the regional API key from the inbox settings page, together with the inbox address. OAuth tokens and API keys stay in local account configuration and are never written into the tool calls.

## Usage

- `email_list`, `email_read`, `email_search`, `email_watch` — triage a mailbox: folder trees, unread filters, date ranges, paging and raw envelope headers.
- `email_draft`, `email_reply` — prepare a reply or a new message. A draft is only stored locally; nothing leaves the machine until you confirm it.
- `email_send`, `email_schedule` — deliver immediately or queue a confirmed draft for a later time.
- `email_mark`, `email_folders`, `email_folder_create`, `email_folder_rename`, `email_folder_delete`, `email_folder_purge` — flag, move and maintain folders.
- `email_attachment` — download one attachment into the conversation workspace and return its local path.
- `email_health` — list the configured accounts, their endpoints and their sign-in state.

Relative attachment and body-file paths are resolved against the current conversation workspace. Reply drafts keep the original account, subject and thread; create a new message when you need a different sender or subject. Scheduled delivery only runs while the workbench is running.

## Permissions and safety

Outgoing mail is the sensitive part, so the package keeps it explicit: send and reply tools follow the recipient deny rules first, then the preview confirmation, and a draft that was reviewed but not confirmed is never submitted automatically. A missing receipt never triggers a retry.

Read-only tools do not change mail state. Folder removal and purge are destructive and need a separate confirmation step; a purge stores a snapshot first so an accidental clear can be spotted. HTML mail is rendered without executing scripts, and remote tracking images are blocked by default with a banner that lets you load them for one message.

Credentials, OAuth tokens and the local contacts database stay on this machine. The tools never print a password or API key back to you, and attachment downloads are capped per file.

## Troubleshooting

- A tool says no account is configured: check that `AGH_EMAIL_ACCOUNTS` is set and contains a valid JSON array with at least one named account.
- A tool says no mail backend is available: install the mail protocol dependencies in the workbench, or run the tool on a machine that has the mailbox service reachable.
- Sign-in fails for an OAuth account: clear the stored token for that address and sign in again; a token issued for a different address is rejected on purpose.
- Auto-discovery finds nothing: the domain may not publish SRV or Autoconfig records, so enter the IMAP and SMTP endpoints manually.
- A scheduled message did not go out: scheduled delivery needs the workbench to stay open, and a submitted draft is never retried on its own — check the Sent folder first.
