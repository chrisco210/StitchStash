import { CheckLabel } from '../components/CheckLabel';
import { EmptyState } from '../components/EmptyState';
import { Group } from '../components/Group';
import { ListRow } from '../components/ListRow';
import { nid, shoppingText, type ShoppingItem } from '../lib/domain';
import { useLibrary } from '../state/LibraryContext';
import { useToast } from '../state/Toast';

interface Props {
  list: ShoppingItem[];
  includeWishlist: boolean;
  onIncludeWishlist: (v: boolean) => void;
}

/** Threads active patterns need beyond what's in the stash, grouped by brand. */
export function ShoppingView({ list, includeWishlist, onIncludeWishlist }: Props) {
  const { library, stash, patterns } = useLibrary();
  const toast = useToast();

  const bought = (n: ShoppingItem) => {
    const ex = stash.get(n.k);
    if (ex) library.save(ex.id, { ...ex, qty: (+ex.qty || 0) + n.buy });
    else
      library.save(nid('t'), { kind: 'thread', brand: n.brand, code: n.code, name: n.name || '', color: '#cccccc', qty: n.buy, created: Date.now() });
    toast(`${n.brand} ${n.code} added to stash`);
  };

  const copy = async () => {
    if (!list.length) {
      toast('Nothing to buy');
      return;
    }
    try {
      await navigator.clipboard.writeText(shoppingText(list));
      toast('Shopping list copied');
    } catch {
      toast('Copy was blocked by the browser');
    }
  };

  const groups = new Map<string, ShoppingItem[]>();
  for (const n of list) groups.set(n.brand, [...(groups.get(n.brand) || []), n]);

  return (
    <>
      <div className="bar">
        <CheckLabel label="Include wishlist patterns" checked={includeWishlist} onChange={onIncludeWishlist} />
        <span className="spacer" />
        <button className="ghost" onClick={copy}>
          Copy list
        </button>
      </div>
      {!list.length ? (
        <EmptyState title="Nothing to buy">
          {patterns.length
            ? 'Your stash covers every active pattern.'
            : 'Add patterns with their thread lists and anything you’re missing shows up here.'}
        </EmptyState>
      ) : (
        [...groups].map(([brand, items]) => (
          <Group key={brand} title={brand}>
            <div className="rows">
              {items.map((n) => (
                <ListRow
                  key={n.k}
                  color={n.color}
                  fallbackColor="var(--line)"
                  actions={
                    <button className="sm pri" onClick={() => bought(n)}>
                      Bought it
                    </button>
                  }
                >
                  <div>
                    <b>{n.code}</b> <span className="meta">{n.name || ''}</span>
                    <div className="meta">
                      Buy {n.buy} · need {n.qty}, have {n.have} · for {[...new Set(n.patterns)].join(', ')}
                    </div>
                  </div>
                </ListRow>
              ))}
            </div>
          </Group>
        ))
      )}
    </>
  );
}
