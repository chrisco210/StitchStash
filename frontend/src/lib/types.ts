// Document shapes stored in the library. Fields marked optional may be
// missing on documents written by the original claude.ai app.

export const STATUSES = ['Wishlist', 'Not started', 'In progress', 'Needs finishing', 'Finished'] as const;
export type Status = (typeof STATUSES)[number];

export interface PatternThread {
  brand: string;
  code: string;
  name: string;
  qty: number;
}

export interface Pattern {
  id: string;
  kind: 'pattern';
  name: string;
  designer?: string;
  status?: Status;
  mesh?: string;
  notes?: string;
  threads?: PatternThread[];
  assetId?: string;
  coverId?: string;
  fileName?: string;
  fileType?: string;
  created?: number;
}

export interface Thread {
  id: string;
  kind: 'thread';
  brand: string;
  code: string;
  name?: string;
  color?: string;
  qty: number;
  created?: number;
}

export type FolderFit = 'contain' | 'cover';

export interface Folder {
  id: string;
  kind: 'folder';
  key: string;
  coverId?: string;
  fit?: FolderFit | '';
  bg?: string;
}

export type Doc = Pattern | Thread | Folder;

type WithoutId<D> = D extends Doc ? Omit<D, 'id'> : never;
/** A document without its id, as written to the store. */
export type DocData = WithoutId<Doc>;

export type StashMap = Map<string, Thread>;
