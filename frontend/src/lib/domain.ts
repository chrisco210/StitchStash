// Pure library logic ported from the original index.html. Nothing here
// touches the DOM or the backend, so it is unit-tested directly.
import type { Pattern, PatternThread, Status, StashMap, Thread } from './types';

/** Threads match by brand + number, ignoring case and surrounding spaces. */
export const key = (brand: unknown, code: unknown) =>
  String(brand || '').trim().toLowerCase() + '|' + String(code || '').trim().toLowerCase();

export const nid = (prefix: string) =>
  prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Folder document id for a designer key. Must stay identical to the original hash. */
export const fid = (k: string) => {
  let h = 5381;
  for (const c of k) h = ((h * 33) ^ c.codePointAt(0)!) >>> 0;
  return 'f-' + h.toString(36) + '-' + k.length;
};

export const hex = (c: string | undefined | null) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c! : '');

export const statusLabel = (s: Status | undefined) =>
  ({ 'In progress': 'Stitching', 'Needs finishing': 'Needs finishing' } as Record<string, string>)[s || ''] ||
  s ||
  'Not started';

export const isWip = (p: Pattern) => p.status === 'In progress' || p.status === 'Needs finishing';
export const isPdf = (type: string | undefined, name: string | undefined) =>
  /pdf/.test(type || '') || /\.pdf$/i.test(name || '');

/** Asset to show as a pattern's picture: its cover, or the pattern file if it is an image. */
export const coverAssetId = (p: Pattern) =>
  p.coverId ? p.coverId : p.assetId && /^image\//.test(p.fileType || '') ? p.assetId : '';

export const stashMap = (threads: Thread[]): StashMap => {
  const m: StashMap = new Map();
  for (const t of threads) m.set(key(t.brand, t.code), t);
  return m;
};

export const folderKey = (p: Pattern) => String(p.designer || '').trim().toLowerCase();

export interface FolderGroup {
  name: string;
  list: Pattern[];
}

export function groupFolders(patterns: Pattern[]) {
  const m = new Map<string, FolderGroup>();
  for (const p of patterns) {
    const k = folderKey(p);
    if (!m.has(k)) m.set(k, { name: k ? String(p.designer).trim() : 'No designer', list: [] });
    m.get(k)!.list.push(p);
  }
  return m;
}

const listed = (p: Pattern) => (p.threads || []).filter((t) => t.brand || t.code);
const onHand = (stash: StashMap, t: PatternThread) => +(stash.get(key(t.brand, t.code))?.qty || 0);
const needed = (t: PatternThread) => +t.qty || 1;

export function patternStatus(p: Pattern, stash: StashMap) {
  const ts = listed(p);
  let ready = 0;
  for (const t of ts) if (onHand(stash, t) >= needed(t)) ready++;
  return { ready, total: ts.length };
}

export interface Missing {
  thread: PatternThread;
  have: number;
  need: number;
}

export const missingThreads = (p: Pattern, stash: StashMap): Missing[] =>
  listed(p)
    .map((t) => ({ thread: t, have: onHand(stash, t), need: needed(t) }))
    .filter((m) => m.have < m.need);

export interface ShoppingItem {
  k: string;
  brand: string;
  code: string;
  name: string;
  qty: number;
  have: number;
  buy: number;
  color?: string;
  patterns: string[];
}

export function shoppingList(patterns: Pattern[], stash: StashMap, includeWishlist: boolean): ShoppingItem[] {
  const need = new Map<string, Omit<ShoppingItem, 'k' | 'have' | 'buy' | 'color'>>();
  for (const p of patterns) {
    if (p.status === 'Finished' || p.status === 'Needs finishing' || (p.status === 'Wishlist' && !includeWishlist)) continue;
    for (const t of p.threads || []) {
      if (!t.brand && !t.code) continue;
      const k = key(t.brand, t.code);
      const n = need.get(k) || { brand: t.brand.trim(), code: t.code.trim(), name: t.name, qty: 0, patterns: [] };
      n.qty += needed(t);
      if (!n.name && t.name) n.name = t.name;
      n.patterns.push(p.name);
      need.set(k, n);
    }
  }
  const out: ShoppingItem[] = [];
  for (const [k, n] of need) {
    const s = stash.get(k);
    const have = +(s?.qty || 0);
    if (n.qty > have) out.push({ ...n, k, have, buy: n.qty - have, color: s?.color });
  }
  return out.sort(
    (a, b) => a.brand.localeCompare(b.brand) || a.code.localeCompare(b.code, undefined, { numeric: true }),
  );
}

export const shoppingText = (list: ShoppingItem[]) =>
  list.map((n) => `${n.brand} ${n.code}${n.name ? ' (' + n.name + ')' : ''} — buy ${n.buy}`).join('\n');

const STATUS_ORDER: Record<string, number> = {
  'In progress': 0,
  'Needs finishing': 1,
  'Not started': 2,
  Wishlist: 3,
  Finished: 4,
};

export const comparePatterns = (a: Pattern, b: Pattern) =>
  (STATUS_ORDER[a.status || ''] ?? 9) - (STATUS_ORDER[b.status || ''] ?? 9) || a.name.localeCompare(b.name);

/** `query` must already be trimmed and lowercased. */
export const matchesPattern = (p: Pattern, query: string, status: string) =>
  (!status || p.status === status) &&
  (!query ||
    [p.name, p.designer, p.notes, ...(p.threads || []).map((t) => t.brand + ' ' + t.code + ' ' + t.name)]
      .join(' ')
      .toLowerCase()
      .includes(query));

const startable = (p: Pattern, includeWishlist: boolean) =>
  p.status !== 'Finished' && p.status !== 'Needs finishing' && (includeWishlist || p.status !== 'Wishlist');

/** Patterns the stash fully covers, ones missing one or two threads, and how many list no threads. */
export function readyGroups(patterns: Pattern[], stash: StashMap, includeWishlist: boolean, query: string) {
  const info = patterns
    .filter((p) => startable(p, includeWishlist) && (!query || [p.name, p.designer].join(' ').toLowerCase().includes(query)))
    .map((p) => ({ pattern: p, total: listed(p).length, missing: missingThreads(p, stash) }));
  const ready = info.filter((x) => x.total && !x.missing.length).map((x) => x.pattern).sort(comparePatterns);
  const almost = info
    .filter((x) => x.total && x.missing.length && x.missing.length <= 2)
    .sort((a, b) => a.missing.length - b.missing.length || comparePatterns(a.pattern, b.pattern));
  const unlisted = info.filter((x) => !x.total).length;
  return { ready, almost, unlisted };
}

export const readyCount = (patterns: Pattern[], stash: StashMap, includeWishlist: boolean) =>
  patterns.filter((p) => {
    if (!startable(p, includeWishlist)) return false;
    const ts = listed(p);
    return ts.length > 0 && ts.every((t) => onHand(stash, t) >= needed(t));
  }).length;

/**
 * One pasted line: "brand, number, color name, quantity" (comma or tab).
 * Quantity rules match the original app: a bare number in the third column is the quantity.
 */
export function parseBulkLine(line: string): PatternThread | null {
  const p = line.split(/[,\t]/).map((s) => s.trim());
  if (p.length < 2 || !p[0] || !p[1]) return null;
  const thirdIsText = isNaN(parseInt(p[2]));
  const qty = Math.max(0, parseInt(p[3] ?? p[2]) || (thirdIsText ? 1 : 0));
  return { brand: p[0], code: p[1], name: thirdIsText ? p[2] || '' : '', qty };
}

/** Writes to apply for a pasted list. Threads already in the stash get the quantity added. */
export function bulkAdd(text: string, stash: StashMap, now: () => number = Date.now) {
  const sm: StashMap = new Map(stash);
  const writes: [string, Thread][] = [];
  let count = 0;
  for (const line of text.split(/\n/)) {
    const t = parseBulkLine(line);
    if (!t) continue;
    const k = key(t.brand, t.code);
    const ex = sm.get(k);
    const d: Thread = ex
      ? { ...ex, qty: (+ex.qty || 0) + t.qty }
      : { id: nid('t'), kind: 'thread', brand: t.brand, code: t.code, name: t.name, color: '#cccccc', qty: t.qty, created: now() };
    sm.set(k, d);
    writes.push([d.id, d]);
    count++;
  }
  return { writes, count };
}
