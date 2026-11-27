import type { Folder, Pattern, Thread } from '../lib/types';

let n = 0;
export const pattern = (over: Partial<Pattern> = {}): Pattern => ({
  id: over.id ?? `p-${++n}`,
  kind: 'pattern',
  name: 'Pattern',
  designer: '',
  status: 'Not started',
  mesh: '',
  notes: '',
  threads: [],
  created: 1,
  ...over,
});

export const thread = (brand: string, code: string, qty: number, over: Partial<Thread> = {}): Thread => ({
  id: over.id ?? `t-${brand}-${code}`.replace(/\W+/g, '-'),
  kind: 'thread',
  brand,
  code,
  name: '',
  color: '#cccccc',
  qty,
  created: 1,
  ...over,
});

export const folder = (over: Partial<Folder> & { id: string; key: string }): Folder => ({ kind: 'folder', ...over });

export const need = (brand: string, code: string, qty = 1, name = '') => ({ brand, code, name, qty });
