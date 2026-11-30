# Crossly for Airtable

[![CI](https://github.com/crossly-dev/crossly-airtable/actions/workflows/ci.yml/badge.svg)](https://github.com/crossly-dev/crossly-airtable/actions/workflows/ci.yml)

An [Airtable extension](https://airtable.com/developers/extensions) for [Crossly](https://crossly.net), the
crosslisting platform for resellers. Keep your inventory in Airtable and:

- **List on marketplaces.** Send records to eBay, Poshmark, Mercari, Depop, Etsy, Crossly Shop and every other
  marketplace connected to your Crossly account, in one click.
- **Add to inventory.** Send records to your Crossly inventory without publishing anything.
- **Sync back.** Write each listing's status, the marketplaces it is live on, and links to every marketplace
  listing back into your base, plus the reason when a marketplace rejected it.

You choose the table, the view, and which field holds the title, price, photos and the rest. Nothing about your
base is hard-coded.

## Using it

1. In Crossly, open **Settings → API & webhooks → Personal access tokens** and create a token with the scopes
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

Marketplace listing copy, reviewer instructions and the example base are in [MARKETPLACE.md](MARKETPLACE.md).

## Support

support@crossly.net · [API docs](https://crossly.net/docs) · [Privacy](https://crossly.net/legal/privacy) ·
[Terms](https://crossly.net/legal/terms)

MIT licensed.

## Links

- [Create a free Crossly account](https://crossly.net/register)
- [API quickstart](https://crossly.net/docs/api-quickstart)
- [All Crossly developer tools](https://github.com/crossly-dev)
