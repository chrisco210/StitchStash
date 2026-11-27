import { coverAssetId, hex, type FolderGroup } from '../lib/domain';
import type { Folder } from '../lib/types';
import { useFileUrl } from '../state/LibraryContext';

interface FolderImageProps {
  src: string;
  fit?: string;
  bg?: string;
  alt?: string;
}

/** A designer folder's chosen image, shown whole (logos) or filling the tile. */
export function FolderImage({ src, fit, bg, alt = '' }: FolderImageProps) {
  const cls = fit === 'contain' ? 'contain' : 'cover';
  const color = hex(bg);
  return <img src={src} alt={alt} loading="lazy" className={'fimg ' + cls} style={color ? { background: color } : undefined} />;
}

function FolderIcon({ letter }: { letter: string }) {
  return (
    <svg className="folder" viewBox="0 0 120 90" aria-hidden="true">
      <path d="M8 18a6 6 0 0 1 6-6h30l8 9h54a6 6 0 0 1 6 6v49a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" fill="var(--plum)" />
      <path d="M8 32h104v44a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" fill="var(--plum)" opacity=".75" />
      <text x="60" y="66" textAnchor="middle" fontFamily="DM Serif Display,serif" fontSize="26" fill="#fff">
        {letter}
      </text>
    </svg>
  );
}

interface FolderCardProps {
  folder: FolderGroup;
  /** How many patterns match the status filter, or undefined when there is no filter. */
  shown?: number;
  meta?: Folder;
  canEditImage: boolean;
  onOpen: () => void;
  onEditImage: () => void;
}

/**
 * One designer folder. The picture is the folder's own image if set, else a
 * mosaic of up to four pattern covers, else a folder icon with the initial.
 */
export function FolderCard({ folder, shown, meta, canEditImage, onOpen, onEditImage }: FolderCardProps) {
  const fileUrl = useFileUrl();
  const own = meta?.coverId;
  const covers = own ? [] : folder.list.map(coverAssetId).filter(Boolean).slice(0, 4);
  const wip = folder.list.filter((p) => p.status === 'In progress' || p.status === 'Needs finishing').length;
  const n = folder.list.length;
  const bg = hex(meta?.bg);
  return (
    <div className="fwrap">
      <button type="button" className="card" onClick={onOpen}>
        <div className="thumb" style={bg && !own ? { background: bg } : undefined}>
          {own ? (
            <FolderImage src={fileUrl(own)} fit={meta?.fit} bg={meta?.bg} />
          ) : covers.length ? (
            <div className={'mosaic n' + covers.length}>
              {covers.map((id) => (
                <img key={id} src={fileUrl(id)} alt="" loading="lazy" />
              ))}
            </div>
          ) : (
            <FolderIcon letter={(folder.name[0] || '?').toUpperCase()} />
          )}
        </div>
        <div className="body">
          <h3>{folder.name}</h3>
          <div className="meta">
            {shown !== undefined ? `${shown} of ` : ''}
            {n} pattern{n > 1 ? 's' : ''}
            {wip ? ` · ${wip} in progress` : ''}
          </div>
        </div>
      </button>
      {canEditImage && (
        <button type="button" className="fedit sm" aria-label={`Edit image for ${folder.name}`} onClick={onEditImage}>
          Edit image
        </button>
      )}
    </div>
  );
}
