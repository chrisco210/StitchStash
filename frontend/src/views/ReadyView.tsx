import { useState } from 'react';
import { CheckLabel } from '../components/CheckLabel';
import { EmptyState } from '../components/EmptyState';
import { Group } from '../components/Group';
import { MissingList } from '../components/MissingList';
import { PatternGrid, PatternTile, TileActions } from '../components/PatternCard';
import { SearchBox } from '../components/SearchBox';
import { readyGroups } from '../lib/domain';
import { useLibrary } from '../state/LibraryContext';
import type { OpenPattern } from './types';
import { useSetStatus } from './useSetStatus';

interface Props {
  onOpenPattern: OpenPattern;
  includeWishlist: boolean;
  onIncludeWishlist: (v: boolean) => void;
}

/** Patterns the stash already covers, and ones missing only a thread or two. */
export function ReadyView({ onOpenPattern, includeWishlist, onIncludeWishlist }: Props) {
  const { patterns, stash } = useLibrary();
  const setStatus = useSetStatus();
  const [query, setQuery] = useState('');
  const { ready, almost, unlisted } = readyGroups(patterns, stash, includeWishlist, query.trim().toLowerCase());

  return (
    <>
      <div className="bar">
        <SearchBox label="Search ready patterns" placeholder="Search patterns or designers" value={query} onChange={setQuery} />
        <CheckLabel label="Include wishlist" checked={includeWishlist} onChange={onIncludeWishlist} />
      </div>
      {!patterns.length ? (
        <EmptyState title="No patterns yet">
          Add patterns with their thread lists, and the ones you can start from your stash show up here.
        </EmptyState>
      ) : (
        <>
          <Group title="Ready to stitch" count={ready.length} sub="Every thread these patterns call for is in your stash.">
            {ready.length ? (
              <PatternGrid>
                {ready.map((p) => (
                  <PatternTile key={p.id} pattern={p} stash={stash} onOpen={onOpenPattern}>
                    {p.status !== 'In progress' ? (
                      <TileActions>
                        <button className="sm pri" onClick={() => setStatus(p, 'In progress')}>
                          Start stitching
                        </button>
                      </TileActions>
                    ) : (
                      <TileActions quiet>Already on the needle</TileActions>
                    )}
                  </PatternTile>
                ))}
              </PatternGrid>
            ) : (
              <EmptyState compact>
                Nothing is fully covered by your stash yet{almost.length ? ' — see what’s close below' : ''}.
              </EmptyState>
            )}
          </Group>
          {almost.length > 0 && (
            <Group title="Almost there" sub="Missing just one or two threads.">
              <PatternGrid>
                {almost.map((x) => (
                  <PatternTile key={x.pattern.id} pattern={x.pattern} stash={stash} onOpen={onOpenPattern}>
                    <MissingList missing={x.missing} />
                  </PatternTile>
                ))}
              </PatternGrid>
            </Group>
          )}
          {unlisted > 0 && (
            <p className="meta group-top">
              {unlisted} pattern{unlisted > 1 ? 's have' : ' has'} no threads listed yet, so {unlisted > 1 ? 'they aren’t' : 'it isn’t'} counted
              here. Open {unlisted > 1 ? 'them' : 'it'} and add the threads, or use Read threads from pattern.
            </p>
          )}
        </>
      )}
    </>
  );
}
