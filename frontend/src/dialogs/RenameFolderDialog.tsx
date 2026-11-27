import { useState } from 'react';
import { DESIGNER_LIST_ID } from '../components/Datalists';
import { Modal } from '../components/Modal';
import { fid, groupFolders } from '../lib/domain';
import { useLibrary } from '../state/LibraryContext';
import { useToast } from '../state/Toast';

interface Props {
  folderKey: string;
  onClose: () => void;
  onRenamed: (newKey: string) => void;
}

/** Renames a designer folder by changing the designer on each of its patterns. */
export function RenameFolderDialog({ folderKey, onClose, onRenamed }: Props) {
  const { library, backend, patterns, folderMeta } = useLibrary();
  const toast = useToast();
  const folder = groupFolders(patterns).get(folderKey);
  const [name, setName] = useState(folder?.name || '');

  const submit = () => {
    const nn = name.trim();
    if (!nn || !folder) return;
    const nk = nn.toLowerCase();
    for (const p of folder.list) if (p.designer !== nn) library.save(p.id, { ...p, designer: nn });
    // Move the folder image to the new name, unless the target folder already has its own.
    const om = folderMeta(folderKey);
    if (om && nk !== folderKey) {
      if (!folderMeta(nk)) library.save(fid(nk), { kind: 'folder', key: nk, coverId: om.coverId, fit: om.fit || '', bg: om.bg || '' });
      else if (backend.assets && om.coverId) backend.assets.delete(om.coverId).catch(() => {});
      library.remove(om.id);
    }
    onRenamed(nk);
    onClose();
    toast('Folder renamed');
  };

  return (
    <Modal
      title="Rename folder"
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <span />
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="pri">Rename</button>
        </>
      }
    >
      <label>
        Designer name
        <input required list={DESIGNER_LIST_ID} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <p className="meta plain">Updates the designer on every pattern in this folder. Using another folder’s name merges them.</p>
    </Modal>
  );
}
