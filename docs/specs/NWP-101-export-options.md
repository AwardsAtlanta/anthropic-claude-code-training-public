# SPEC · NWP-101 — Payments export: choose columns and scope

> Written before any code. Generated with `/spec`, then edited by a human.
> Load it as context when you build: `@docs/specs/NWP-101-export-options.md`

**Ticket:** [NWP-101](../tickets/NWP-101.md)
**Author:** Chuck (Awards Atlanta), with Claude Code
**Status:** done

## Problem

Ops exports payments several times a day, and every file carries every column, including the card last four. Anything going to a merchant is cleaned by hand first: 3–4 hours a month for Dana's team, plus a near-miss where an unedited file almost went to the wrong merchant. Ops needs to choose the columns and the scope before downloading.

## Current state

All paths are under `build-battle/merchant-console/src/`.

- `app/payments/page.tsx:68-76`: the Export button is a plain `<a>` to `/api/payments/export` that carries the page's query string. There is no dialog.
- `app/api/payments/export/route.ts:11-25`: `GET` calls `parseFilters`, then `filterPayments`, then `sortPayments`, then `toCsv(rows)` with no column list. It already runs on the server and does **not** paginate, so the "current page only" risk in the ticket notes does not exist today. It must stay that way.
- `data/queries.ts:18-36`: `parseFilters` is the allowlist pattern to copy (status, sort and direction fall back to safe defaults). `filterPayments` at line 45 is the one query builder.
- `lib/csv.ts:13-24`: `EXPORT_COLUMNS` is the fixed set of 10 columns, `last4` included. `toCsv(payments, columns)` at line 58 **already accepts a column list**. `exportFilename()` at line 69 always returns `payments-YYYY-MM-DD.csv`.
- `lib/csv.ts:51-54`: `amount` is formatted once by `formatMoney` (`lib/money.ts:15`), and `currency` is its own column. That acceptance criterion is already met; keep it.
- `lib/csv.test.ts`: 9 tests, including "writes only the requested columns, in the order given" (line 32).
- `page.tsx:45`: `queryPayments` already returns `total` for the current filter, so the row count can be computed on the server and passed to the dialog.
- **Does not match the code:** `.claude/rules/components.md` says `src/components/` has a Dialog. It doesn't. `components/Drawer.tsx` is the existing Radix Dialog primitive (title, focus trap, Escape) and is what this plan uses. There is no Checkbox component either.
- **Spotted, not fixed here:** `page.tsx:36-44` rebuilds filters by hand instead of calling `parseFilters`. `queries.ts:81` sorts amounts as strings.

## Domain rules

| Rule | Source | What breaks if ignored |
| --- | --- | --- |
| "Column names arrive from the client, so **validate them server-side**." | Ticket notes | Arbitrary input reaches the serializer and the filename |
| "Anything from the client … is checked against an allowlist before it reaches a query, a filename, or the store." | `merchant-console/CLAUDE.md` | Same; also covers scope and the filename |
| "Payment filtering goes through the builder behind `GET /api/payments`. A second implementation is a bug." | `merchant-console/CLAUDE.md` | Two filter paths drift; the export disagrees with the table |
| "Money is integer minor units … Format once, at the edge, next to its currency code." | `merchant-console/CLAUDE.md` | Amount cells double-formatted or float-rounded |
| "Return the same error shape everywhere … a body with a message safe to show a user." | `.claude/rules/api-routes.md` | The dialog can't show a useful error |
| "Dialogs and forms must be operable … every input has a label, the dialog has an accessible name … Escape closes it." | `.claude/rules/components.md` | Fails accessibility review |

## Approach

The export stays a server-side `GET`. The dialog sends `columns` (repeated, one per chosen column) and `scope` (`current` or `all`). `lib/csv.ts` gains the column contract: a `DEFAULT_EXPORT_COLUMNS` list (every column except `last4`) and a `parseExportColumns` validator. The validator keeps only allowlisted names, keeps the requested order, drops duplicates, and reports an error when nothing valid remains. The route rejects an empty or unknown column list with a 400 and a `{ error }` message, and rejects an unknown `scope` the same way. For `scope=all` it calls `filterPayments` with no filters; for `current` it uses `parseFilters` as today. `exportFilename` takes a scope label built only from allowlisted values (see the open question). `page.tsx` computes both row counts with the existing builder and renders a client `ExportDialog` built on `Drawer`. The dialog has column checkboxes (last four off), a scope choice showing each count, and Download, which is disabled when no column is checked.

**Considered and rejected:** building the CSV in the browser from the rows already loaded. It exports only the current page of 20, which is exactly the bug the ticket warns about, and it would put card data handling in the client. Also rejected: adding a new `Dialog` primitive. `Drawer` already is one, and the rules say to use what is here.

## File map

| File | Add or change | Why |
| --- | --- | --- |
| `src/lib/csv.ts` | Change | `DEFAULT_EXPORT_COLUMNS`, `parseExportColumns`, a scope-aware `exportFilename` |
| `src/app/api/payments/export/route.ts` | Change | Validate `columns` and `scope`, return 400 on bad input, pass columns to `toCsv` |
| `src/app/payments/export-dialog.tsx` | Add | Client dialog on `Drawer`: columns, scope with row counts, Download |
| `src/app/payments/page.tsx` | Change | Replace the Export link with the dialog; pass both counts and the current query |
| `src/lib/csv.test.ts` | Change | Tests for the column subset and order, last four off by default, empty selection, filename |

## Plan

1. **Column contract in `lib/csv.ts`.** Done when: `npm test` still passes (the 9 existing tests unchanged).
2. **Route validation.** Done when, against the running dev server: `columns=id&columns=amount` returns those two columns in that order; no columns or `columns=password` returns 400 with a message; `scope=all` returns every payment; the `content-disposition` filename shows the scope.
3. **Export dialog.** Done when: on `/payments?status=disputed` the dialog opens from Export, last four starts unchecked, both row counts show, unchecking everything disables Download, Escape closes it and focus returns to Export.
4. **Tests.** Run `npm test` (baseline), add the new cases to `src/lib/csv.test.ts`, and run `npm test` again. Done when all pass.

## Verification

| Acceptance criterion | How it is proven |
| --- | --- |
| Choose columns; last four off by default | Test: the default list excludes `last4`. Test: a subset comes back in the requested order. Manual: the box starts unchecked |
| Scope current or all; current is default; row count visible | Manual: both counts in the dialog match the table's "N payments" and the overview total. Route check: `scope=all` row count |
| Filename reflects scope and date | Test on `exportFilename` with a scope. Route check: the `content-disposition` header |
| Minor units internally, formatted once, currency in its own column | Existing tests at `csv.test.ts:32-41` stay green; no change to `cell()` |
| Empty selection disables Download, no empty file | Test: `parseExportColumns` with an empty list returns an error. Route returns 400. Manual: button disabled |
| Server-side validation | Test: unknown names are rejected. Route check: `columns=password` returns 400 |

## Risks

- A scope label built from client input could inject into `content-disposition`. Only allowlisted status values and the fixed words `all` and `filtered` reach the filename; search text never does.
- Changing the default columns changes what an old bookmarked export link returns. The route now requires `columns`, so an old link gets a clear 400 instead of a silent file with last four in it.

## Out of scope

- Fixing the string comparison in `sortPayments` (`queries.ts:81`) and the hand-built filters in `page.tsx:36-44`. Both are worth their own tickets.
- Date-range filters (`from`/`to`) in the UI; the dialog passes along whatever the URL already has.
- Persisting a user's column choices between visits.

## Open questions

- **Filename for the current scope.** Recommendation: `payments-<status>-<date>.csv` when a status filter is set (matches the ticket's `payments-disputed-…` example), `payments-filtered-<date>.csv` for a merchant or search filter with no status, and `payments-all-<date>.csv` for all payments. The date is today in UTC, as `exportFilename` does now.
