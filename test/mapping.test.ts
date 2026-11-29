import { describe, expect, it } from 'vitest';
import {
  buildInventoryItem,
  buildListing,
  type Cell,
  type CellReader,
  idOf,
  type InputKey,
  normalizeCondition,
  readImages,
  readList,
  readNumber,
  summarizeListing,
} from '../frontend/mapping';

const text = (t: string): Cell => ({ raw: t, text: t });
const reader =
  (cells: Partial<Record<InputKey, Cell>>): CellReader =>
  (key) =>
    cells[key];

describe('reading cells', () => {
  it('reads numbers from number cells and from formatted text', () => {
    expect(readNumber({ raw: 12.5, text: '$12.50' })).toBe(12.5);
    expect(readNumber(text('$1,299.00'))).toBe(1299);
    expect(readNumber(text('free'))).toBeUndefined();
    expect(readNumber(undefined)).toBeUndefined();
  });

  it('takes photo urls from attachments in order, or from links in text', () => {
    const attachments = [{ url: 'https://dl.airtable.com/a.jpg' }, { url: 'https://dl.airtable.com/b.jpg' }];
    expect(readImages({ raw: attachments, text: 'a.jpg, b.jpg' })).toEqual([
      'https://dl.airtable.com/a.jpg',
      'https://dl.airtable.com/b.jpg',
    ]);
    expect(readImages(text('https://x.test/1.png, https://x.test/2.png\nnot-a-link'))).toEqual([
      'https://x.test/1.png',
      'https://x.test/2.png',
    ]);
  });

  it('reads multiple selects by name and falls back to comma-separated text', () => {
    expect(readList({ raw: [{ id: 'sel1', name: 'vintage' }, { id: 'sel2', name: 'denim' }], text: '' })).toEqual([
      'vintage',
      'denim',
    ]);
    expect(readList(text('red, blue ,,green'))).toEqual(['red', 'blue', 'green']);
  });

  it('understands the condition words resellers use', () => {
    expect(normalizeCondition('New with tags')).toBe('new');
    expect(normalizeCondition('NWT')).toBe('new');
    expect(normalizeCondition('Like New')).toBe('like_new');
    expect(normalizeCondition('used')).toBe('good');
    expect(normalizeCondition('For parts')).toBe('poor');
    expect(normalizeCondition('meh')).toBeUndefined();
  });
});

describe('building requests', () => {
  const cells = {
    title: text('Levi 501 jeans'),
    description: text('Straight leg, 32x30'),
    price: { raw: 45, text: '$45.00' },
    quantity: { raw: 2.4, text: '2.4' },
    sku: text('LEV-501-32'),
    condition: text('NWT'),
    images: { raw: [{ url: 'https://dl.airtable.com/a.jpg' }], text: '' },
    tags: { raw: [{ name: 'denim' }], text: 'denim' },
    cost: { raw: 12.34, text: '12.34' },
  } satisfies Partial<Record<InputKey, Cell>>;

  it('lists on the chosen platforms with a reference id that makes a resend return the same listing', () => {
    const built = buildListing(reader(cells), ['ebay', 'poshmark'], 'airtable:app1:rec1');
    expect(built).toEqual({
      ok: true,
      warnings: [],
      body: {
        platforms: ['ebay', 'poshmark'],
        clientReferenceId: 'airtable:app1:rec1',
        createInventoryItem: true,
        inventoryItemQuantity: 2,
        condition: 'new',
        data: {
          title: 'Levi 501 jeans',
          description: 'Straight leg, 32x30',
          price: 45,
          images: ['https://dl.airtable.com/a.jpg'],
          tags: ['denim'],
        },
      },
    });
  });

  it('refuses to list without a title, a positive price or a marketplace', () => {
    expect(buildListing(reader({ ...cells, title: text(' ') }), ['ebay'], 'r')).toEqual({
      ok: false,
      problem: 'The title is empty.',
    });
    expect(buildListing(reader({ ...cells, price: { raw: 0, text: '0' } }), ['ebay'], 'r').ok).toBe(false);
    expect(buildListing(reader(cells), [], 'r')).toEqual({ ok: false, problem: 'Pick at least one marketplace.' });
  });

  it('adds to inventory without a price, with cost in cents', () => {
    const built = buildInventoryItem(reader({ ...cells, price: undefined }));
    expect(built.ok && built.body).toEqual({
      defaultTitle: 'Levi 501 jeans',
      sku: 'LEV-501-32',
      quantity: 2,
      condition: 'new',
      tags: ['denim'],
      images: ['https://dl.airtable.com/a.jpg'],
      costBasisCents: 1234,
    });
  });

  it('leaves out an unknown condition and says so', () => {
    const built = buildInventoryItem(reader({ title: text('Mug'), condition: text('pristine-ish') }));
    expect(built.ok && built.body).toEqual({ defaultTitle: 'Mug' });
    expect(built.ok && built.warnings[0]).toMatch(/Condition "pristine-ish"/);
  });
});

describe('sync back', () => {
  const names = (id: string) => ({ ebay: 'eBay', poshmark: 'Poshmark', mercari: 'Mercari' })[id] ?? id;

  it('writes status, the live marketplaces, every link and the failures', () => {
    expect(
      summarizeListing(
        {
          id: 'lst_1',
          status: 'active',
          platformListings: [
            { platform: 'ebay', status: 'active', platformListingUrl: 'https://ebay.com/itm/1' },
            { platform: 'poshmark', status: 'Active', platformListingUrl: 'https://poshmark.com/listing/2' },
            { platform: 'mercari', status: 'error', errorMessage: 'Session expired' },
          ],
        },
        names,
      ),
    ).toEqual({
      listingId: 'lst_1',
      status: 'active',
      liveOn: 'eBay, Poshmark',
      links:
        'Crossly: https://crossly.net/listings/lst_1\neBay: https://ebay.com/itm/1\nPoshmark: https://poshmark.com/listing/2',
      error: 'Mercari: Session expired',
    });
  });

  it('clears live-on and error when nothing is live and nothing failed', () => {
    const w = summarizeListing({ id: 'lst_2', status: 'sold', platformListings: [] }, names);
    expect(w.liveOn).toBeNull();
    expect(w.error).toBeNull();
  });

  it('finds the id wherever the create response puts it', () => {
    expect(idOf({ listing: { id: 'lst_9' }, jobs: [] }, 'listing')).toBe('lst_9');
    expect(idOf({ data: { id: 'inv_1' } })).toBe('inv_1');
    expect(idOf({ id: 'inv_2' })).toBe('inv_2');
    expect(idOf({ category: null })).toBeUndefined();
  });
});
