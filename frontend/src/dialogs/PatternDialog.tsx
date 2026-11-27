import { useEffect, useRef, useState } from 'react';
import { CoverPicker } from '../components/CoverPicker';
import { DESIGNER_LIST_ID } from '../components/Datalists';
import { Modal } from '../components/Modal';
import { StatusSelect } from '../components/StatusSelect';
import { ThreadRowsEditor } from '../components/ThreadRowsEditor';
import { coverAssetId, isPdf, nid } from '../lib/domain';
import { openPdf, renderPage } from '../lib/pdf';
import { mergeSuggestions, READ_ERRORS, READ_FALLBACK, READ_INTRO, readThreads, type EditorRow } from '../lib/readThreads';
import type { Pattern, Status } from '../lib/types';
import { useConfirm } from '../state/Confirm';
import { useLibrary } from '../state/LibraryContext';
import { useToast } from '../state/Toast';

const MAX_BYTES = 20 * 1024 * 1024;
const COVER_INTRO = 'Shown on the pattern card and its folder.';

interface Cover {
  blob: Blob | null;
  url: string;
  remove: boolean;
}

interface Props {
  /** The pattern to edit. Leave unset to add a new one. */
  patternId?: string;
  /** Designer for a new pattern, such as the folder it was added from. */
  defaultDesigner?: string;
  onClose: () => void;
}

export function PatternDialog({ patternId, defaultDesigner = '', onClose }: Props) {
  const { library, backend, items, threads, stash } = useLibrary();
  const { assets, sampler, fileUrl } = backend;
  const toast = useToast();
  const confirm = useConfirm();
  const p = patternId ? (items.get(patternId) as Pattern | undefined) : undefined;

  const [name, setName] = useState(p?.name || '');
  const [designer, setDesigner] = useState(p ? p.designer || '' : defaultDesigner);
  const [status, setStatus] = useState<string>(p?.status || 'Not started');
  const [mesh, setMesh] = useState(p?.mesh || '');
  const [notes, setNotes] = useState(p?.notes || '');
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<EditorRow[]>(() => (p?.threads || []).map((t) => ({ ...t })));
  const [cover, setCover] = useState<Cover>({ blob: null, url: '', remove: false });
  const [coverMsg, setCoverMsg] = useState(COVER_INTRO);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [saving, setSaving] = useState('');
  const [readMsg, setReadMsg] = useState(READ_INTRO);
  const [reading, setReading] = useState(false);
  const [readBlocked, setReadBlocked] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const readCtl = useRef<AbortController | null>(null);

  // Closing the editor stops a read in progress and frees the cover preview.
  useEffect(() => () => readCtl.current?.abort(), []);
  useEffect(() => () => {
    if (cover.url) URL.revokeObjectURL(cover.url);
  }, [cover.url]);

  const setNewCover = (blob: Blob, msg = 'New cover — tap Save pattern to keep it.') => {
    setCover({ blob, url: URL.createObjectURL(blob), remove: false });
    setCoverMsg(msg);
  };

  const coverSrc = cover.url || (!cover.remove && p?.coverId ? fileUrl(p.coverId) : '');
  const fallback = !coverSrc && !cover.remove && p && coverAssetId(p) ? fileUrl(coverAssetId(p)) : '';
  const pdfNow = file ? isPdf(file.type, file.name) : !!(p?.assetId && isPdf(p.fileType, p.fileName));

  /** The chosen file, or the saved one fetched from storage. */
  async function patternBlob() {
    if (file) return { blob: file as Blob, type: file.type, name: file.name };
    if (p?.assetId) {
      const r = await fetch(fileUrl(p.assetId)).catch(() => null);
      if (!r || !r.ok) throw { code: 'fetch' };
      const blob = await r.blob();
      return { blob, type: p.fileType || blob.type, name: p.fileName || '' };
    }
    return null;
  }

  const coverFromPdf = async () => {
    setPdfBusy(true);
    setCoverMsg('Making a cover from page 1…');
    try {
      const f = await patternBlob();
      if (!f) throw { code: 'fetch' };
      const img = await renderPage(await openPdf(f.blob), 1);
      if (!img) throw { code: 'pdf' };
      setNewCover(img, 'Page 1 will be the cover — tap Save pattern to keep it.');
    } catch (e) {
      const code = (e as { code?: string })?.code;
      setCoverMsg(
        code === 'pdf_lib'
          ? 'The PDF reader couldn’t load. Check your connection.'
          : code === 'fetch'
            ? 'Couldn’t open the saved PDF. Choose the file again above.'
            : 'That PDF couldn’t be turned into a cover.',
      );
    } finally {
      setPdfBusy(false);
    }
  };

  const read = async () => {
    if (!sampler) return;
    setReading(true);
    const ctl = new AbortController();
    readCtl.current = ctl;
    try {
      setReadMsg('Opening the pattern…');
      const f = await patternBlob();
      if (!f) {
        setReadMsg('Choose the pattern file above first.');
        return;
      }
      const brands = [...new Set([...threads.map((t) => t.brand), ...rows.map((r) => r.brand)].filter(Boolean))].slice(0, 60);
      const res = await readThreads({ ...f, brands, sampler, signal: ctl.signal, onStatus: setReadMsg });
      if (res.message) {
        setReadMsg(res.message);
        return;
      }
      const merged = mergeSuggestions(rows, res.reply);
      setRows(merged.rows);
      setReadMsg(merged.message);
    } catch (e) {
      const code = ctl.signal.aborted ? 'cancelled' : (e as { code?: string })?.code || '';
      setReadMsg(READ_ERRORS[code] || READ_FALLBACK);
      if (code === 'not_granted' || code === 'sampling_disabled') setReadBlocked(true);
    } finally {
      setReading(false);
      readCtl.current = null;
    }
  };

  const submit = async () => {
    const n = name.trim();
    if (!n) {
      nameInput.current?.focus();
      return;
    }
    const id = patternId || nid('p');
    const data: Omit<Pattern, 'id'> = {
      kind: 'pattern',
      name: n,
      designer: designer.trim(),
      status: status as Status,
      mesh,
      notes,
      threads: rows
        .filter((r) => r.brand || r.code || r.name)
        .map((r) => ({
          brand: String(r.brand || '').trim(),
          code: String(r.code || '').trim(),
          name: String(r.name || '').trim(),
          qty: Math.max(1, +r.qty || 1),
        })),
      coverId: p?.coverId || '',
      assetId: p?.assetId || '',
      fileName: p?.fileName || '',
      fileType: p?.fileType || '',
      created: p?.created || Date.now(),
    };
    if (file && assets) {
      if (file.size > MAX_BYTES) {
        toast('That file is over 20 MB — try a smaller export');
        return;
      }
      setSaving('Uploading…');
      try {
        const a = await assets.upload(file);
        data.assetId = a.id;
        data.fileName = file.name;
        data.fileType = a.contentType || file.type;
        if (p?.assetId && p.assetId !== a.id) assets.delete(p.assetId).catch(() => {});
      } catch {
        toast('Upload failed — the pattern was not saved');
        setSaving('');
        return;
      }
    }
    if (cover.blob && assets) {
      setSaving('Uploading cover…');
      try {
        const a = await assets.upload(cover.blob);
        data.coverId = a.id;
        if (p?.coverId) assets.delete(p.coverId).catch(() => {});
      } catch {
        toast('Cover photo upload failed — the pattern was not saved');
        setSaving('');
        return;
      }
    } else if (cover.remove) {
      data.coverId = '';
      if (p?.coverId && assets) assets.delete(p.coverId).catch(() => {});
    }
    library.save(id, data);
    onClose();
    toast('Pattern saved');
  };

  const remove = async () => {
    if (!p) return;
    onClose();
    const ok = await confirm(`Delete “${p.name}”?`, p.assetId ? 'This also removes the uploaded file. It can’t be undone.' : 'This can’t be undone.');
    if (!ok) return;
    if (assets) {
      if (p.assetId) assets.delete(p.assetId).catch(() => {});
      if (p.coverId) assets.delete(p.coverId).catch(() => {});
    }
    library.remove(p.id);
    toast('Pattern deleted');
  };

  const saved = p?.assetId ? fileUrl(p.assetId) : '';

  return (
    <Modal
      title={p ? p.name : 'New pattern'}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          {p && (
            <button type="button" className="danger" onClick={remove}>
              Delete
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="pri" disabled={!!saving}>
            {saving || 'Save pattern'}
          </button>
        </>
      }
    >
      {saved &&
        (/^image\//.test(p?.fileType || '') ? (
          <div>
            <div className="preview">
              <img src={saved} alt="Pattern image" />
            </div>
            <a className="btn ghost" href={saved} target="_blank" rel="noopener">
              Open full size
            </a>
          </div>
        ) : (
          <div>
            <div className="preview">
              <iframe src={saved} title="Pattern PDF" />
            </div>
            <a className="btn pri" href={saved} target="_blank" rel="noopener">
              Open PDF full screen
            </a>{' '}
            <span className="meta">{p?.fileName || ''}</span>
          </div>
        ))}
      <div className="f2">
        <label>
          Pattern name
          <input ref={nameInput} required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Designer
          <input list={DESIGNER_LIST_ID} value={designer} onChange={(e) => setDesigner(e.target.value)} />
        </label>
      </div>
      <div className="f2">
        <label>
          Status
          <StatusSelect value={status} onChange={setStatus} />
        </label>
        <label>
          Mesh
          <select value={mesh} onChange={(e) => setMesh(e.target.value)}>
            <option value="">—</option>
            <option>10</option>
            <option>13</option>
            <option>18</option>
            <option>Other</option>
          </select>
        </label>
      </div>
      <label>
        Pattern file (PDF or photo)
        <input type="file" accept="application/pdf,image/*" disabled={!assets} onChange={(e) => setFile(e.target.files?.[0] || null)} />
      </label>
      <CoverPicker
        src={coverSrc}
        fallbackSrc={fallback}
        canUpload={!!assets}
        canUsePdf={pdfNow}
        pdfBusy={pdfBusy}
        message={coverMsg}
        onPick={(f) => (f.size > MAX_BYTES ? toast('That photo is over 20 MB') : setNewCover(f))}
        onUsePdf={coverFromPdf}
        onRemove={() => {
          setCover({ blob: null, url: '', remove: true });
          setCoverMsg('Cover removed — tap Save pattern to keep the change.');
        }}
      />
      {sampler && (
        <div className="readbox">
          {!readBlocked && (
            <button type="button" className="pri" disabled={reading} onClick={read}>
              Read threads from pattern
            </button>
          )}
          <span className="meta" role="status">
            {readMsg}
          </span>
          {reading && (
            <button type="button" className="ghost sm" onClick={() => readCtl.current?.abort()}>
              Stop
            </button>
          )}
        </div>
      )}
      <ThreadRowsEditor rows={rows} stash={stash} onChange={setRows} />
      <label>
        Notes
        <textarea placeholder="Stitch guide, where you bought it, finishing ideas…" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
    </Modal>
  );
}
