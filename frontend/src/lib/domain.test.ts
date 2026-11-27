import { describe, expect, it } from 'vitest';
import {
  bulkAdd,
  comparePatterns,
  coverAssetId,
  fid,
  groupFolders,
  hex,
  key,
  matchesPattern,
  missingThreads,
  nid,
  parseBulkLine,
  patternStatus,
  readyCount,
  readyGroups,
  shoppingList,
  shoppingText,
  stashMap,
  statusLabel,
} from './domain';
import type { Pattern, Thread } from './types';

const pat = (over: Partial<Pattern> = {}): Pattern => ({
  id: over.id ?? 'p-' + Math.random().toString(36).slice(2),
  kind: 'pattern',
  name: 'Pattern',
  status: 'Not started',
  threads: [],
  ...over,
});
const thr = (brand: string, code: string, qty: number, over: Partial<Thread> = {}): Thread => ({
  id: over.id ?? `t-${brand}-${code}`,
  kind: 'thread',
  brand,
  code,
  qty,
  ...over,
});

describe('key', () => {
  it('matches brand and number ignoring case and surrounding spaces', () => {
    expect(key(' DMC ', '310')).toBe(key('dmc', ' 310'));
    expect(key('DMC', '310')).not.toBe(key('DMC', '3100'));
  });
});

describe('fid', () => {
  // Values computed with the hash from the original index.html, so existing
  // folder documents keep their ids.
  it.each([
    ['', 'f-45h-0'],
    ['kirk & bradley', 'f-69fv4t-14'],
    ['melissa shirley designs', 'f-1tu46c8-23'],
    ['über ✂️ studio', 'f-1vasxwx-14'],
  ])('fid(%j) is %s', (k, expected) => {
    expect(fid(k)).toBe(expected);
  });
});

describe('small helpers', () => {
  it('nid starts with the prefix and is unique', () => {
    const a = nid('p');
    expect(a).toMatch(/^p-/);
    expect(nid('p')).not.toBe(a);
  });
  it('hex accepts only #rrggbb', () => {
    expect(hex('#A1b2C3')).toBe('#A1b2C3');
    expect(hex('#abc')).toBe('');
    expect(hex('red')).toBe('');
    expect(hex(undefined)).toBe('');
  });
  it('statusLabel uses the friendly names', () => {
    expect(statusLabel('In progress')).toBe('Stitching');
    expect(statusLabel('Needs finishing')).toBe('Needs finishing');
    expect(statusLabel('Wishlist')).toBe('Wishlist');
    expect(statusLabel(undefined)).toBe('Not started');
  });
  it('coverAssetId prefers the cover, then an image pattern file', () => {
    expect(coverAssetId(pat({ coverId: 'c', assetId: 'a', fileType: 'image/png' }))).toBe('c');
    expect(coverAssetId(pat({ assetId: 'a', fileType: 'image/png' }))).toBe('a');
    expect(coverAssetId(pat({ assetId: 'a', fileType: 'application/pdf' }))).toBe('');
  });
});

describe('groupFolders', () => {
  it('groups by designer ignoring case, keeping the first spelling', () => {
    const f = groupFolders([
      pat({ designer: 'Kirk & Bradley' }),
      pat({ designer: 'kirk & bradley ' }),
      pat({ designer: '' }),
    ]);
    expect(f.get('kirk & bradley')?.name).toBe('Kirk & Bradley');
    expect(f.get('kirk & bradley')?.list).toHaveLength(2);
    expect(f.get('')?.name).toBe('No designer');
  });
});

describe('thread coverage', () => {
  const stash = stashMap([thr('DMC', '310', 2), thr('Silk & Ivory', '01', 1)]);
  const p = pat({
    threads: [
      { brand: 'dmc', code: '310', name: 'Black', qty: 2 },
      { brand: 'Silk & Ivory', code: '01', name: 'Snow', qty: 3 },
      { brand: 'Splendor', code: 'S800', name: '', qty: 1 },
      { brand: '', code: '', name: 'blank row', qty: 1 },
    ],
  });

  it('patternStatus counts threads the stash fully covers', () => {
    expect(patternStatus(p, stash)).toEqual({ ready: 1, total: 3 });
  });

  it('missingThreads reports how much is short', () => {
    const m = missingThreads(p, stash);
    expect(m.map((x) => [x.thread.code, x.have, x.need])).toEqual([
      ['01', 1, 3],
      ['S800', 0, 1],
    ]);
  });
});

describe('shoppingList', () => {
  const stash = stashMap([thr('DMC', '310', 1, { color: '#000000' })]);
  const a = pat({ name: 'A', status: 'In progress', threads: [{ brand: 'DMC', code: '310', name: 'Black', qty: 2 }] });
  const b = pat({ name: 'B', status: 'Not started', threads: [{ brand: 'dmc', code: '310', name: '', qty: 1 }] });
  const w = pat({ name: 'W', status: 'Wishlist', threads: [{ brand: 'Appleton', code: '991', name: '', qty: 1 }] });
  const f = pat({ name: 'F', status: 'Finished', threads: [{ brand: 'Bravo!', code: '1', name: '', qty: 4 }] });
  const nf = pat({ name: 'NF', status: 'Needs finishing', threads: [{ brand: 'Entice', code: '2', name: '', qty: 4 }] });

  it('adds up needs across active patterns and subtracts the stash', () => {
    const list = shoppingList([a, b, w, f, nf], stash, false);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ brand: 'DMC', code: '310', name: 'Black', qty: 3, have: 1, buy: 2, color: '#000000' });
    expect(list[0].patterns).toEqual(['A', 'B']);
  });

  it('includes wishlist patterns only when asked', () => {
    expect(shoppingList([w], stash, false)).toHaveLength(0);
    expect(shoppingList([w], stash, true).map((n) => n.code)).toEqual(['991']);
  });

  it('sorts by brand, then by number in numeric order', () => {
    const p = pat({
      status: 'In progress',
      threads: [
        { brand: 'DMC', code: '10', name: '', qty: 1 },
        { brand: 'DMC', code: '9', name: '', qty: 1 },
        { brand: 'Appleton', code: '1', name: '', qty: 1 },
      ],
    });
    expect(shoppingList([p], new Map(), false).map((n) => n.brand + n.code)).toEqual(['Appleton1', 'DMC9', 'DMC10']);
  });

  it('shoppingText formats one line per thread', () => {
    const list = shoppingList([a], stash, false);
    expect(shoppingText(list)).toBe('DMC 310 (Black) — buy 1');
  });
});

describe('matching and sorting', () => {
  it('matchesPattern searches name, designer, notes and threads', () => {
    const p = pat({ name: 'Santa', designer: 'Kirk', notes: 'gift', threads: [{ brand: 'DMC', code: '310', name: 'Black', qty: 1 }] });
    expect(matchesPattern(p, 'santa', '')).toBe(true);
    expect(matchesPattern(p, 'dmc 310', '')).toBe(true);
    expect(matchesPattern(p, 'gift', 'Not started')).toBe(true);
    expect(matchesPattern(p, 'gift', 'Finished')).toBe(false);
    expect(matchesPattern(p, 'nope', '')).toBe(false);
  });

  it('comparePatterns puts stitching first, finished last, then by name', () => {
    const ps = [
      pat({ name: 'Z', status: 'Finished' }),
      pat({ name: 'B', status: 'Wishlist' }),
      pat({ name: 'A', status: 'Wishlist' }),
      pat({ name: 'C', status: 'In progress' }),
    ];
    expect(ps.sort(comparePatterns).map((p) => p.name)).toEqual(['C', 'A', 'B', 'Z']);
  });
});

describe('readyGroups', () => {
  const stash = stashMap([thr('DMC', '1', 1), thr('DMC', '2', 1)]);
  const t = (code: string) => ({ brand: 'DMC', code, name: '', qty: 1 });
  const ready = pat({ name: 'Ready', threads: [t('1'), t('2')] });
  const close = pat({ name: 'Close', threads: [t('1'), t('3')] });
  const far = pat({ name: 'Far', threads: [t('3'), t('4'), t('5')] });
  const none = pat({ name: 'None', threads: [] });
  const wish = pat({ name: 'Wish', status: 'Wishlist', threads: [t('1')] });
  const done = pat({ name: 'Done', status: 'Finished', threads: [t('1')] });
  const all = [ready, close, far, none, wish, done];

  it('splits patterns into ready, almost there and unlisted', () => {
    const g = readyGroups(all, stash, true, '');
    expect(g.ready.map((p) => p.name)).toEqual(['Ready', 'Wish']);
    expect(g.almost.map((x) => x.pattern.name)).toEqual(['Close']);
    expect(g.unlisted).toBe(1);
  });

  it('can leave out wishlist patterns and filter by search', () => {
    expect(readyGroups(all, stash, false, '').ready.map((p) => p.name)).toEqual(['Ready']);
    expect(readyGroups(all, stash, true, 'wish').ready.map((p) => p.name)).toEqual(['Wish']);
  });

  it('readyCount ignores the search', () => {
    expect(readyCount(all, stash, true)).toBe(2);
    expect(readyCount(all, stash, false)).toBe(1);
  });
});

describe('parseBulkLine', () => {
  it.each([
    ['DMC, 310, Black, 2', { brand: 'DMC', code: '310', name: 'Black', qty: 2 }],
    ['Silk & Ivory\t01\tSnow\t1', { brand: 'Silk & Ivory', code: '01', name: 'Snow', qty: 1 }],
    ['DMC, 310, 3', { brand: 'DMC', code: '310', name: '', qty: 3 }],
    ['DMC, 310', { brand: 'DMC', code: '310', name: '', qty: 1 }],
    ['DMC, 310, Black', { brand: 'DMC', code: '310', name: 'Black', qty: 1 }],
  ])('parses %j', (line, expected) => {
    expect(parseBulkLine(line)).toEqual(expected);
  });

  it.each(['', 'DMC', ', 310', 'DMC,'])('skips %j', (line) => {
    expect(parseBulkLine(line)).toBeNull();
  });
});

describe('bulkAdd', () => {
  it('adds to existing threads and creates new ones, merging repeats', () => {
    const existing = thr('DMC', '310', 1, { id: 't-old', name: 'Black', color: '#000000' });
    const { writes, count } = bulkAdd('dmc, 310, Black, 2\nAppleton, 991, Red, 1\nAppleton, 991, Red, 2\njunk', stashMap([existing]), () => 1000);
    expect(count).toBe(3);
    expect(writes[0]).toEqual(['t-old', { ...existing, qty: 3 }]);
    const [newId, first] = writes[1];
    expect(first).toMatchObject({ kind: 'thread', brand: 'Appleton', code: '991', name: 'Red', qty: 1, color: '#cccccc', created: 1000 });
    expect(writes[2][0]).toBe(newId);
    expect(writes[2][1]).toMatchObject({ qty: 3 });
  });
});
