import { useEffect, useState } from 'react';

export const VIEWS = ['patterns', 'wip', 'ready', 'stash', 'shopping'] as const;
export type View = (typeof VIEWS)[number];

const read = (): View => {
  const v = (location.hash || '#patterns').slice(1);
  return (VIEWS as readonly string[]).includes(v) ? (v as View) : 'patterns';
};

/** The current tab, taken from the URL hash (#patterns, #stash, ...). */
export function useHashRoute(): View {
  const [view, setView] = useState(read);
  useEffect(() => {
    const onChange = () => setView(read());
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  return view;
}
