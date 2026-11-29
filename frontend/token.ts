/**
 * The Crossly access token lives in this browser only, per Airtable user, never in the base.
 *
 * An extension's globalConfig is shared with every collaborator on the base, so a token kept there could be read
 * by anyone the base is shared with. Each collaborator pastes their own token instead; it stays in this
 * extension's own browser storage, keyed by their Airtable user id.
 */
const storageKey = (userId: string | null | undefined) => `crossly.token.${userId ?? 'anonymous'}`;

export function loadToken(userId: string | null | undefined): string {
  try {
    return window.localStorage.getItem(storageKey(userId)) ?? '';
  } catch {
    return ''; // storage blocked (private window, strict settings): the user pastes the token again
  }
}

export function saveToken(userId: string | null | undefined, token: string): void {
  try {
    if (token) window.localStorage.setItem(storageKey(userId), token);
    else window.localStorage.removeItem(storageKey(userId));
  } catch {
    // storage blocked: the token works for this session only, which the settings screen says
  }
}
