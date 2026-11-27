import type { ReactNode } from 'react';

interface EmptyStateProps {
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}

/** The dashed box shown when a list has nothing in it. */
export function EmptyState({ title, children, action, compact }: EmptyStateProps) {
  return (
    <div className={'empty' + (compact ? ' compact' : '')}>
      {title && <h2>{title}</h2>}
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
