import type { ReactNode } from 'react';
import { Spool } from './Spool';

interface ListRowProps {
  color?: string;
  fallbackColor?: string;
  children: ReactNode;
  actions?: ReactNode;
}

/** A spool, a label and actions on the right. Used by the stash and shopping lists. */
export function ListRow({ color, fallbackColor, children, actions }: ListRowProps) {
  return (
    <div className="row">
      <Spool color={color} fallback={fallbackColor} />
      {children}
      <div className="qty">{actions}</div>
    </div>
  );
}
