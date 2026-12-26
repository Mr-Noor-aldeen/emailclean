# Clean an email list

> Part of a set of thirty-six small tools for spreadsheet files: https://mr-noor-aldeen.github.io/csv-tools/

A list of addresses from a CRM, a spreadsheet, a pile of business cards typed up by someone in a hurry. It has duplicates in three spellings, addresses with a stray comma on the end, one `info@` per company, and at least one `@gmial.com`.

This page sorts it out and tells you what it did.

https://mr-noor-aldeen.github.io/emailclean/

Part of a set of thirty-six small tools for spreadsheet files: https://mr-noor-aldeen.github.io/csv-tools/

## What it does

- Reads anything separated by commas, semicolons, spaces or line breaks, including `Name <address@example.com>` and `mailto:` prefixes.
- Drops entries that are not addresses, with the reason for each one: no `@`, two `@`, a space inside, a domain with no dot, a dot in the wrong place.
- Removes duplicates the way mail providers see them: `a.na@gmail.com` and `ana@gmail.com` are one mailbox, and `ana+news@example.com` is the same person as `ana@example.com`.
- Flags role mailboxes (`info@`, `sales@`, `support@` and the rest) because they are shared inboxes that rarely answer.
- Flags domains that are one letter away from a big provider, with the likely fix.
- Downloads the clean list, or a full report showing every entry and what happened to it.

## What it does not do

It does not check whether a mailbox exists. Only a delivery attempt can tell you that, and this page never sends anything anywhere.

## Runs offline

One page, two scripts, no dependencies, no network calls. Open `index.html` from disk and it works.

## Checks

```
node test.js
```

Thirty checks over parsing, validation, duplicate handling, role detection, typo suggestions, the report, and the invisible direction marks an address picks up when it is copied out of Arabic text.
