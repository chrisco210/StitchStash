import { useEffect, useRef } from 'react';
import { key } from '../lib/domain';
import type { EditorRow } from '../lib/readThreads';
import type { StashMap } from '../lib/types';
import { BRAND_LIST_ID } from './Datalists';

interface Props {
  rows: EditorRow[];
  stash: StashMap;
  onChange: (rows: EditorRow[]) => void;
}

function StashStatus({ row, stash }: { row: EditorRow; stash: StashMap }) {
  if (!row.brand && !row.code) return null;
  const have = +(stash.get(key(row.brand, row.code))?.qty || 0);
  const need = +row.qty || 1;
  return have >= need ? (
    <span className="have">In stash ({have})</span>
  ) : (
    <span className="short">
      Need {need - have} more{have ? ` — you have ${have}` : ''}
    </span>
  );
}

/** The editable list of threads a pattern calls for, with how each compares to the stash. */
export function ThreadRowsEditor({ rows, stash, onChange }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const focusNew = useRef(false);

  useEffect(() => {
    if (!focusNew.current) return;
    focusNew.current = false;
    const inputs = list.current?.querySelectorAll<HTMLInputElement>('.trow:last-of-type input');
    (inputs?.[1] || inputs?.[0])?.focus();
  }, [rows.length]);

  const edit = (i: number, field: keyof EditorRow, value: string) =>
    onChange(rows.map((r, j) => (j === i ? { ...r, [field]: value } : r)));

  const add = () => {
    focusNew.current = true;
    onChange([...rows, { brand: rows.at(-1)?.brand || '', code: '', name: '', qty: 1 }]);
  };

  return (
    <div>
      <div className="thead">
        <h3>Threads this pattern uses</h3>
        <button type="button" className="sm" onClick={add}>
          + Thread
        </button>
      </div>
      <div className="rows" ref={list}>
        {rows.length ? (
          rows.map((r, i) => (
            <div className={'trow' + (r._new ? ' new' : '')} key={i}>
              <input placeholder="Brand" list={BRAND_LIST_ID} aria-label="Brand" value={r.brand} onChange={(e) => edit(i, 'brand', e.target.value)} />
              <input placeholder="No." aria-label="Color number" value={r.code} onChange={(e) => edit(i, 'code', e.target.value)} />
              <input className="nm" placeholder="Color name / where used" aria-label="Color name" value={r.name} onChange={(e) => edit(i, 'name', e.target.value)} />
              <input type="number" min="1" inputMode="numeric" aria-label="Quantity" value={r.qty || 1} onChange={(e) => edit(i, 'qty', e.target.value)} />
              <button type="button" className="ghost sm" aria-label="Remove thread" onClick={() => onChange(rows.filter((_, j) => j !== i))}>
                ✕
              </button>
              <div className="st">
                <StashStatus row={r} stash={stash} />
              </div>
            </div>
          ))
        ) : (
          <p className="meta plain">No threads yet — add each fiber the stitch guide calls for.</p>
        )}
      </div>
    </div>
  );
}
