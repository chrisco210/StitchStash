import type { View } from '../state/useHashRoute';

export interface Tab {
  view: View;
  label: string;
  count: number;
}

interface HeaderProps {
  patterns: number;
  threadsOnHand: number;
  toBuy: number;
  tabs: Tab[];
  current: View;
}

function Mesh() {
  return (
    <svg className="mesh" aria-hidden="true">
      <defs>
        <pattern id="m" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M0 0H14M0 0V14" stroke="#fff" strokeWidth="2" />
          <path d="M3 11L11 3" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".5" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#m)" />
    </svg>
  );
}

/** The plum band with the title, library totals and the section tabs. */
export function Header({ patterns, threadsOnHand, toBuy, tabs, current }: HeaderProps) {
  const stats: [number, string][] = [
    [patterns, 'patterns'],
    [threadsOnHand, 'threads on hand'],
    [toBuy, 'to buy'],
  ];
  return (
    <header className="band">
      <Mesh />
      <div className="hrow">
        <div>
          <h1>Stitch Stash</h1>
          <p>Your needlepoint patterns, thread stash and shopping list in one place.</p>
        </div>
        <div className="stats">
          {stats.map(([n, label]) => (
            <div key={label}>
              <b>{n}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
      <nav aria-label="Sections">
        {tabs.map((t) => (
          <a key={t.view} href={'#' + t.view} aria-current={t.view === current}>
            {t.label}
            <i>{t.count || ''}</i>
          </a>
        ))}
      </nav>
    </header>
  );
}
