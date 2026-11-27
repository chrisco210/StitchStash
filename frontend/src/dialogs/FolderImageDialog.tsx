import { useEffect, useRef, useState } from 'react';
import { FolderImage } from '../components/FolderCard';
import { Modal } from '../components/Modal';
import { SegmentedControl } from '../components/SegmentedControl';
import { fid, groupFolders, hex } from '../lib/domain';
import type { FolderFit } from '../lib/types';
import { useLibrary } from '../state/LibraryContext';
import { useToast } from '../state/Toast';

const SWATCHES = ['#ffffff', '#f6e4ec', '#fbf3e2', '#e3eef6', '#7a1f4f', '#221b26'];
const DARK = new Set(['#7a1f4f', '#221b26']);
const INTRO = 'Use the designer’s logo, a favorite canvas, or any photo.';

/** Choose a designer folder's image, how it fits, and its background color. */
export function FolderImageDialog({ folderKey, onClose }: { folderKey: string; onClose: () => void }) {
  const { library, backend, patterns, folderMeta } = useLibrary();
  const toast = useToast();
  const folder = groupFolders(patterns).get(folderKey);
  const meta = folderMeta(folderKey);
  const [picked, setPicked] = useState<{ blob: Blob; url: string } | null>(null);
  const [removed, setRemoved] = useState(false);
  // Logos look best whole; photos look best filling the tile.
  const [fit, setFit] = useState<FolderFit>(meta?.fit ? (meta.fit === 'cover' ? 'cover' : 'contain') : meta?.coverId ? 'cover' : 'contain');
  const [bg, setBg] = useState(hex(meta?.bg) || '#ffffff');
  const [msg, setMsg] = useState(INTRO);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (picked) URL.revokeObjectURL(picked.url);
  }, [picked]);

  const src = picked?.url || (!removed && meta?.coverId ? backend.fileUrl(meta.coverId) : '');

  const choose = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 20 * 1024 * 1024) {
      setMsg('That image is over 20 MB.');
      return;
    }
    setPicked({ blob: f, url: URL.createObjectURL(f) });
    setRemoved(false);
    if (/png|svg|gif|webp/.test(f.type)) setFit('contain');
    setMsg('Looks good? Tap Save.');
  };

  const submit = async () => {
    let coverId = removed ? '' : meta?.coverId || '';
    if (picked) {
      if (!backend.assets) {
        toast('Uploads aren’t available here');
        return;
      }
      setBusy(true);
      try {
        coverId = (await backend.assets.upload(picked.blob)).id;
      } catch {
        setMsg('Upload failed — try again.');
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    if (meta?.coverId && meta.coverId !== coverId && backend.assets) backend.assets.delete(meta.coverId).catch(() => {});
    library.save(fid(folderKey), { kind: 'folder', key: folderKey, coverId, fit, bg });
    onClose();
    toast('Folder image saved');
  };

  return (
    <Modal
      title={folder?.name || 'Folder image'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <span />
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="pri" disabled={busy}>
            {busy ? 'Uploading…' : 'Save'}
          </button>
        </>
      }
    >
      <div className="coverrow">
        <div className="fprev" style={{ background: bg }}>
          {src ? (
            <FolderImage src={src} fit={fit} bg={bg} alt="Folder image preview" />
          ) : (
            <span className="meta" style={DARK.has(bg) ? { color: '#fff' } : undefined}>
              No image
            </span>
          )}
        </div>
        <div className="covbtns col">
          <button type="button" className="pri sm" onClick={() => input.current?.click()}>
            {src ? 'Change image' : 'Choose image'}
          </button>
          {src && (
            <button
              type="button"
              className="ghost sm"
              onClick={() => {
                setPicked(null);
                setRemoved(true);
              }}
            >
              Remove image
            </button>
          )}
          <span className="meta">{msg}</span>
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        data-testid="folder-image-input"
        onChange={(e) => {
          choose(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <div>
        <div className="lbl gap">How it fits</div>
        <SegmentedControl
          label="Image fit"
          value={fit}
          onChange={setFit}
          options={[
            { value: 'contain', label: 'Show whole image (best for logos)' },
            { value: 'cover', label: 'Fill the tile' },
          ]}
        />
      </div>
      <div>
        <div className="lbl gap">Background color</div>
        <div className="swatches">
          {SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              className="sw"
              style={{ background: c }}
              aria-label={`Background ${c}`}
              aria-pressed={c === bg}
              onClick={() => setBg(c)}
            />
          ))}
          <input type="color" value={bg} aria-label="Custom background color" onChange={(e) => setBg(hex(e.target.value) || '#ffffff')} />
        </div>
      </div>
    </Modal>
  );
}
