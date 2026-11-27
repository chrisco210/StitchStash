import { hex } from '../lib/domain';

/** A round thread swatch. Falls back to `fallback` when the color isn't #rrggbb. */
export function Spool({ color, fallback = '#ccc' }: { color?: string; fallback?: string }) {
  return <span className="spool" style={{ background: hex(color) || fallback }} />;
}
