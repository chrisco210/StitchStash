import { useState } from 'react';
import { Modal } from '../components/Modal';
import { bulkAdd } from '../lib/domain';
import { useLibrary } from '../state/LibraryContext';
import { useToast } from '../state/Toast';

/** Paste many threads at once, one per line. */
export function BulkDialog({ onClose }: { onClose: () => void }) {
  const { library, stash } = useLibrary();
  const toast = useToast();
  const [text, setText] = useState('');

  const submit = () => {
    const { writes, count } = bulkAdd(text, stash);
    for (const [id, d] of writes) library.save(id, d);
    onClose();
    toast(count ? `Added ${count} thread${count > 1 ? 's' : ''}` : 'No lines read — use brand, number, name, qty');
  };

  return (
    <Modal
      title="Paste a thread list"
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <span />
          <button className="pri">Add to stash</button>
        </>
      }
    >
      <p className="meta plain" id="bulk-help">
        One thread per line: brand, number, color name, quantity. Threads already in your stash get the quantity added.
      </p>
      <textarea
        rows={8}
        aria-label="Thread list"
        aria-describedby="bulk-help"
        placeholder={'DMC, 310, Black, 2\nSilk & Ivory, 01, Snow, 1\nKreinik #12, 002, Gold, 1'}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </Modal>
  );
}
