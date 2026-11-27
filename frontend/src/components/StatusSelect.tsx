import type { Status } from '../lib/types';

const OPTIONS: { value: Status; label: string }[] = [
  { value: 'Wishlist', label: 'Wishlist' },
  { value: 'Not started', label: 'Not started' },
  { value: 'In progress', label: 'Stitching' },
  { value: 'Needs finishing', label: 'Stitched – needs finishing' },
  { value: 'Finished', label: 'Finished' },
];

interface StatusSelectProps {
  value: string;
  onChange: (value: string) => void;
  /** Adds an "All statuses" option with an empty value, for filtering. */
  allOption?: boolean;
  className?: string;
  'aria-label'?: string;
}

export function StatusSelect({ value, onChange, allOption, className, ...rest }: StatusSelectProps) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={className} aria-label={rest['aria-label']}>
      {allOption && <option value="">All statuses</option>}
      {OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
