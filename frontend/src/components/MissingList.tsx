import type { Missing } from '../lib/domain';

/** "Still need:" with each short thread and how many more to buy. */
export function MissingList({ missing }: { missing: Missing[] }) {
  if (!missing.length) return null;
  return (
    <div className="miss">
      <b>Still need:</b>
      {missing.map((m, i) => (
        <div key={i}>
          {m.thread.brand} {m.thread.code}
          {m.thread.name && (
            <>
              {' '}
              <span className="meta">{m.thread.name}</span>
            </>
          )}{' '}
          — {m.need - m.have}
          {m.have ? ' more' : ''}
        </div>
      ))}
    </div>
  );
}
