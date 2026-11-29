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
> 4. Select the "Vintage denim jacket" row, leave **List on marketplaces** and **Crossly Shop** selected, and click
>    **List 1 record**. The record's Crossly listing ID, Status and Links fields fill in.
> 5. Click **Sync**. Status and Live on update from Crossly.
> 6. Switch to **Add to inventory**, select "Ceramic mug set" and click **Add 1 record**. Its Crossly item ID fills
>    in.
>
> Sign up for your own account at https://crossly.net. API reference: https://crossly.net/docs.

## Still to do by hand (needs an Airtable account)

1. **Create the extension.** In any base: Extensions → Add an extension → Build a custom extension. Note the `app…`
   base ID and `blk…` block ID.
2. **Repo settings:** secret `AIRTABLE_API_KEY` (personal access token, `block:manage` scope), variables
   `AIRTABLE_BASE_ID` and `AIRTABLE_BLOCK_ID`. Then run the Release workflow (`release`).
3. **Example base:** create a base, import `example-base/items.csv` as a table named "Items", add text fields
   Crossly listing ID, Crossly item ID, Status, Live on (single line) and Links, Last error (long text), add the
   extension and map the fields. Share it with a read-only link for the reviewers.
4. **Review token:** create a test token in the Crossly sandbox (https://crossly.net/docs/api-sandbox) with the
   scopes inventory:write, listings:read, listings:write, accounts:read.
5. **Screenshots:** the settings screen, the send screen with marketplaces picked, and the base after a sync.
6. **Walkthrough video (1–2 min):** connect, map, list, sync.
7. **Submit:** run the Release workflow with `submit` (or `block submit` locally) and fill in the form with the
   copy above.
