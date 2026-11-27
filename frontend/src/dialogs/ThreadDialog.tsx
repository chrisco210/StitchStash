import { useState } from 'react';
import { BRAND_LIST_ID } from '../components/Datalists';
import { Modal } from '../components/Modal';
import { hex, key, nid } from '../lib/domain';
import type { Thread } from '../lib/types';
import { useConfirm } from '../state/Confirm';
import { useLibrary } from '../state/LibraryContext';
import { useToast } from '../state/Toast';

/** Add a thread to the stash, or edit one when `threadId` is set. */
export function ThreadDialog({ threadId, onClose }: { threadId?: string; onClose: () => void }) {
  const { library, items, stash } = useLibrary();
  const toast = useToast();
  const confirm = useConfirm();
  const t = threadId ? (items.get(threadId) as Thread | undefined) : undefined;
  const [brand, setBrand] = useState(t?.brand || '');
  const [code, setCode] = useState(t?.code || '');
  const [name, setName] = useState(t?.name || '');
  const [color, setColor] = useState(hex(t?.color) || '#b84a7a');
  const [qty, setQty] = useState(String(t?.qty ?? 1));

  const submit = () => {
    const b = brand.trim();
    const c = code.trim();
    if (!b || !c) return;
    // Adding a thread that's already in the stash updates that one instead.
    const dup = stash.get(key(b, c));
    const id = threadId || dup?.id;
    const old = id ? (items.get(id) as Thread | undefined) : undefined;
    library.save(id || nid('t'), {
      kind: 'thread',
      brand: b,
      code: c,
      name: name.trim(),
      color,
      qty: Math.max(0, +qty || 0),
      created: old?.created || Date.now(),
    });
    onClose();
    toast(!threadId && dup ? 'Already in stash — updated it' : 'Thread saved');
  };

  const remove = async () => {
    if (!t) return;
    onClose();
    if (await confirm(`Remove ${t.brand} ${t.code}?`, 'It comes off your stash list.')) {
      library.remove(t.id);
      toast('Thread removed');
    }
  };

  return (
    <Modal
      title={threadId ? 'Edit thread' : 'Add thread'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          {t && (
            <button type="button" className="danger" onClick={remove}>
              Delete
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="pri">Save thread</button>
        </>
      }
    >
      <div className="f2">
        <label>
          Brand
          <input list={BRAND_LIST_ID} required value={brand} onChange={(e) => setBrand(e.target.value)} />
        </label>
        <label>
          Color number
          <input required value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
      </div>
      <div className="f2">
        <label>
          Color name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Swatch
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        </label>
      </div>
      <label>
        On hand (cards / skeins)
        <input type="number" min="0" step="1" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
      </label>
    </Modal>
  );
}
