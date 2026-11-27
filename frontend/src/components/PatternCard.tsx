import type { ReactNode } from 'react';
import { coverAssetId, patternStatus } from '../lib/domain';
import type { Pattern, StashMap } from '../lib/types';
import { useFileUrl } from '../state/LibraryContext';
import { StatusPill } from './StatusPill';

interface PatternCardProps {
  pattern: Pattern;
  stash: StashMap;
  onOpen: (id: string) => void;
}

/** The clickable card for one pattern: picture, designer, status and thread coverage. */
export function PatternCard({ pattern: p, stash, onOpen }: PatternCardProps) {
  const fileUrl = useFileUrl();
  const { ready, total } = patternStatus(p, stash);
  const cover = coverAssetId(p);
  return (
    <button type="button" className="card" onClick={() => onOpen(p.id)}>
      <div className="thumb">
        {cover ? (
          <img src={fileUrl(cover)} alt="" loading="lazy" />
        ) : (
          <div className="doc">
            {p.assetId ? 'PDF pattern' : 'No file yet'}
            <div className="meta">{p.fileName || ''}</div>
          </div>
        )}
      </div>
      <div className="body">
        <h3>{p.name}</h3>
        <div className="meta">
          {p.designer || 'Designer not set'}
          {p.mesh ? ' · ' + p.mesh + ' mesh' : ''}
        </div>
        <div>
          <StatusPill status={p.status} />
        </div>
        {total ? (
          <>
            <div className="meter">
              <i style={{ width: Math.round((ready / total) * 100) + '%' }} />
            </div>
            <div className="meta">
              {ready} of {total} threads in stash
            </div>
          </>
        ) : (
          <div className="meta">No threads listed</div>
        )}
      </div>
    </button>
  );
}

interface PatternTileProps extends PatternCardProps {
  children?: ReactNode;
}

/** A pattern card with extra content below it, such as missing threads or action buttons. */
export function PatternTile({ children, ...card }: PatternTileProps) {
  return (
    <div className="almost">
      <PatternCard {...card} />
      {children}
    </div>
  );
}

export function TileActions({ children, quiet }: { children: ReactNode; quiet?: boolean }) {
  return <div className={'acts' + (quiet ? ' meta' : '')}>{children}</div>;
}

export function PatternGrid({ children }: { children: ReactNode }) {
  return <div className="grid">{children}</div>;
}
