import type { ReactNode } from 'react';

interface GroupProps {
  title: ReactNode;
  count?: number;
  sub?: ReactNode;
  children: ReactNode;
}

/** A titled section of a view, with an optional count and description. */
export function Group({ title, count, sub, children }: GroupProps) {
  return (
    <div className="group">
      <h2>
        {title}
        {count ? (
          <>
            {' '}
            <span className="meta count">{count}</span>
          </>
        ) : null}
      </h2>
      {sub && <p className="meta sub">{sub}</p>}
      {children}
    </div>
  );
}
