# Airtable Marketplace submission kit

Everything the listing form (opened by `block submit`) asks for. Copy each block as-is.

## Listing

**Name:** Crossly

**Tagline (short description):** List your Airtable inventory on eBay, Poshmark, Mercari and more, and sync status back.

**Description:**

> Crossly is the crosslisting platform for resellers: list an item once and sell it on every marketplace you use.
> This extension connects your Airtable base to your Crossly account.
>
> - **List on marketplaces:** send selected records, or a whole view, to eBay, Poshmark, Mercari, Depop, Etsy,
>   Crossly Shop and every other marketplace connected to your Crossly account.
> - **Add to inventory:** send records to Crossly as inventory items without publishing them.
> - **Sync back:** write each listing's status, the marketplaces it is live on, and a link to every marketplace
>   listing into your base, plus the reason when a marketplace rejects a listing.
>
> You map your own fields: title, description, price, quantity, SKU, brand, condition, size, color, photos
> (attachments or links), tags, cost and notes. Sending is safe to repeat: records that were already sent are
> skipped, and retries never create duplicate listings.
>
> Your Crossly access token is stored in your browser only, never in the base, so each collaborator connects their
> own account.

**Category:** Commerce / Sales (or "Product & inventory management", whichever the form offers)

**Logo:** https://crossly.net/logo.png (export a square PNG at the size the form asks for)

**Developer / company:** Crossly · https://crossly.net

**Support email:** support@crossly.net

**Privacy policy:** https://crossly.net/legal/privacy

**Terms of service:** https://crossly.net/legal/terms

**Source code:** https://github.com/crossly-dev/crossly-airtable

## Instructions for reviewers

> 1. Open the example base (link below) and add the Crossly extension.
> 2. Paste the review token (sent with this submission; it belongs to a Crossly sandbox account, so nothing is
>    really published) and click **Connect**.
> 3. Settings are already filled in for the "Items" table. Click **Done**.
> 4. Select the "Vintage Levi's trucker jacket" row, leave **List on marketplaces** and **Crossly Shop** selected, and click
>    **List 1 record**. The record's Crossly listing ID, Status and Links fields fill in.
> 5. Click **Sync**. Status and Live on update from Crossly.
> 6. Switch to **Add to inventory**, select "Handmade stoneware mug set" and click **Add 1 record**. Its Crossly item ID fills
>    in.
>
> Sign up for your own account at https://crossly.net. API reference: https://crossly.net/docs.

## Status

Submitted for Marketplace review on 2026-11-30 (`block submit` from v0.1.0, submission `recnQDuoRss1l40Gt`, listing form
filled). Extension `blkvEdHW4HJ8kJKsv` lives in the example base "Crossly inventory (example)" (`appIbVrPy8DO0XOLk`);
the repo variables `AIRTABLE_BASE_ID` / `AIRTABLE_BLOCK_ID` and the `airtable` environment secret `AIRTABLE_API_KEY`
point at it.

The review token is a live personal access token on a dedicated Crossly review account (the sandbox at
sandbox.crossly.net was down, and the extension always calls https://crossly.net/api, which refuses `test`
tokens). Add to inventory works end to end with it; List reports the account's unfinished Crossly Shop setup
(no payout account), which the reviewer instructions explain.

To ship an update: tag `v*` (runs `block release`), then run the Release workflow with `submit` (or `block submit`
locally) for a new review.
