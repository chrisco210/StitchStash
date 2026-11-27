import { useMemo, useState } from 'react';
import { Datalists } from './components/Datalists';
import { Header, type Tab } from './components/Header';
import { PatternDialog } from './dialogs/PatternDialog';
import type { Backend } from './lib/backend';
import { isWip, readyCount, shoppingList } from './lib/domain';
import { ConfirmProvider } from './state/Confirm';
import { LibraryProvider, useLibrary } from './state/LibraryContext';
import { ToastProvider } from './state/Toast';
import { useHashRoute, type View } from './state/useHashRoute';
import { PatternsView } from './views/PatternsView';
import { ReadyView } from './views/ReadyView';
import { ShoppingView } from './views/ShoppingView';
import { StashView } from './views/StashView';
import type { OpenPattern } from './views/types';
import { WipView } from './views/WipView';

export function App() {
  const view = useHashRoute();
  const { patterns, threads, stash, note } = useLibrary();
  // These two filters also change the header counts, so they live here.
  const [shopWishlist, setShopWishlist] = useState(false);
  const [readyWishlist, setReadyWishlist] = useState(true);
  const [editing, setEditing] = useState<{ id?: string; designer?: string } | null>(null);

  const shopping = useMemo(() => shoppingList(patterns, stash, shopWishlist), [patterns, stash, shopWishlist]);
  const designers = useMemo(() => [...new Set(patterns.map((p) => p.designer || '').filter(Boolean))], [patterns]);
  const tabs: Tab[] = [
    { view: 'patterns', label: 'Patterns', count: patterns.length },
    { view: 'wip', label: 'WIP', count: patterns.filter(isWip).length },
    { view: 'ready', label: 'Ready to stitch', count: readyCount(patterns, stash, readyWishlist) },
    { view: 'stash', label: 'Thread stash', count: threads.length },
    { view: 'shopping', label: 'Shopping list', count: shopping.length },
  ];
  const openPattern: OpenPattern = (id, designer) => setEditing({ id, designer });
  const section = (v: View) => ({ hidden: view !== v, 'aria-label': tabs.find((t) => t.view === v)!.label });

  return (
    <>
      <Header
        patterns={patterns.length}
        threadsOnHand={threads.reduce((a, t) => a + (+t.qty || 0), 0)}
        toBuy={shopping.reduce((a, n) => a + n.buy, 0)}
        tabs={tabs}
        current={view}
      />
      <main className="band">
        {note && <div className="banner">{note}</div>}
        <section {...section('patterns')}>
          <PatternsView onOpenPattern={openPattern} />
        </section>
        <section {...section('wip')}>
          <WipView onOpenPattern={openPattern} />
        </section>
        <section {...section('ready')}>
          <ReadyView onOpenPattern={openPattern} includeWishlist={readyWishlist} onIncludeWishlist={setReadyWishlist} />
        </section>
        <section {...section('stash')}>
          <StashView />
        </section>
        <section {...section('shopping')}>
          <ShoppingView list={shopping} includeWishlist={shopWishlist} onIncludeWishlist={setShopWishlist} />
        </section>
      </main>
      {editing && <PatternDialog patternId={editing.id} defaultDesigner={editing.designer} onClose={() => setEditing(null)} />}
      <Datalists designers={designers} />
    </>
  );
}

/** The app with its providers. */
export function Root({ backend }: { backend: Backend }) {
  return (
    <ToastProvider>
      <LibraryProvider backend={backend}>
        <ConfirmProvider>
          <App />
        </ConfirmProvider>
      </LibraryProvider>
    </ToastProvider>
  );
}
