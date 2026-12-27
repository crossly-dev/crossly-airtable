<p align="center">
  <a href="https://crossly.net"><img src="https://crossly.net/logo.png" alt="Crossly" height="64"></a>
</p>
<h1 align="center">Crossly for Airtable</h1>
<p align="center">Airtable extension for Crossly: list records from your base on every connected marketplace and sync status and links back, for resellers.</p>
<p align="center">
  <a href="https://crossly.net"><img src="https://raw.githubusercontent.com/crossly-dev/.github/main/badges/official-integration.svg" alt="Official Crossly integration" height="28"></a><br>
  <a href="https://github.com/crossly-dev/crossly-airtable/actions/workflows/ci.yml"><img src="https://github.com/crossly-dev/crossly-airtable/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/crossly-dev/crossly-airtable/blob/main/LICENSE"><img src="https://img.shields.io/github/license/crossly-dev/crossly-airtable" alt="License"></a>
</p>
<p align="center">
  <a href="https://crossly.net/docs">Docs</a> ·
  <a href="https://crossly.net/docs/api-quickstart">Guide</a> ·
  <a href="https://crossly.net/register">Free account</a> ·
  <a href="https://github.com/crossly-dev">All Crossly repos</a>
</p>

## Quick start

1. In Crossly, open **Settings → API & developers → Personal Access Tokens** and create a token with the scopes
   `inventory:write`, `listings:read`, `listings:write` and `accounts:read`.
2. In your base, add the extension, paste the token and click **Connect**. The token is saved in your browser only,
   never in the base. Each collaborator connects their own Crossly account.
3. Pick the table (and optionally a view), then map the fields:

   | Crossly reads | Field types that work |
   | --- | --- |
   | Title (required) | any text field |
   | Price (required to list) | number, currency, or text like `$45.00` |
   | Photos | attachments, or URL/text fields with one link per line |
   | Condition | single select or text: New, NWT, Like new, Used, Good, Fair, Poor, Refurbished… |
   | Tags, Color | multiple select, or comma-separated text |
   | Description, Quantity, SKU, Brand, Size, Cost, Notes | the obvious types |

   | Crossly writes | Notes |
   | --- | --- |
   | Crossly listing ID | Keeps a record from being listed twice; Sync reads it. Map this one. |
   | Crossly item ID | Written by Add to inventory. |
   | Status, Live on, Links, Last error | Text fields (Links works best as long text). |

4. Select rows (or use the whole view), pick marketplaces, and click **List**. Click **Sync** any time to refresh.

Sending is safe to repeat. A record that already has a Crossly ID is skipped, and each request carries an
idempotency key plus a reference to the record, so a retry or a double click never creates a second listing.

## Overview

An [Airtable extension](https://airtable.com/developers/extensions) for [Crossly](https://crossly.net), the
crosslisting platform for resellers. Keep your inventory in Airtable and:

- **List on marketplaces.** Send records to eBay, Poshmark, Mercari, Depop, Etsy, Crossly Shop and every other
  marketplace connected to your Crossly account, in one click.
- **Add to inventory.** Send records to your Crossly inventory without publishing anything.
- **Sync back.** Write each listing's status, the marketplaces it is live on, and links to every marketplace
  listing back into your base, plus the reason when a marketplace rejected it.

You choose the table, the view, and which field holds the title, price, photos and the rest. Nothing about your
base is hard-coded.

## Development

```bash
npm ci
npm run check          # typecheck + tests + production bundle
```

To run it inside a base, create an extension in Airtable (**Extensions → Add an extension → Build a custom
extension**), copy `.block/remote.example.json` to `.block/remote.json` with its `baseId`/`blockId`, then:

```bash
npm install -g @airtable/blocks-cli
block set-api-key      # an Airtable personal access token with the block:manage scope
block run              # live-reloading development build
```

The pure logic (field mapping, the API client, sync summaries) lives in `frontend/mapping.ts` and
`frontend/crossly.ts` and is unit-tested in `test/`. The UI is the thin layer in `frontend/*.tsx`.

## Releasing

`.github/workflows/release.yml` runs `block release` on every `v*` tag (and `block submit` by hand, for a
Marketplace review). It needs the `AIRTABLE_API_KEY` secret (`block:manage` scope) and the `AIRTABLE_BASE_ID` and
`AIRTABLE_BLOCK_ID` variables in the repository settings. Without them it checks and bundles only.

Marketplace listing copy, reviewer instructions and the example base are in [MARKETPLACE.md](https://github.com/crossly-dev/crossly-airtable/blob/main/MARKETPLACE.md).

## Support

support@crossly.net · [API docs](https://crossly.net/docs) · [Privacy](https://crossly.net/legal/privacy) ·
[Terms](https://crossly.net/legal/terms)

MIT licensed.

## Links

- [Create a free Crossly account](https://crossly.net/register)
- [API quickstart](https://crossly.net/docs/api-quickstart)
- [All Crossly developer tools](https://github.com/crossly-dev)

---

<p align="center">
  <a href="https://crossly.net"><img src="https://raw.githubusercontent.com/crossly-dev/.github/main/badges/crossly.svg" alt="Crossly"></a>
</p>
<p align="center">
  <b>Crossly</b>: list once, sell everywhere.<br>
  <a href="https://crossly.net">Website</a> · <a href="https://crossly.net/docs">API docs</a> · <a href="https://github.com/crossly-dev/crossly-sdk">SDK</a> · <a href="https://github.com/crossly-dev/crossly-cli">CLI</a> · <a href="https://github.com/crossly-dev/crossly-mcp">MCP</a> · <a href="https://github.com/crossly-dev">All repos</a>
</p>
