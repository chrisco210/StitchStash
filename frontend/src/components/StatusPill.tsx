import { statusLabel } from '../lib/domain';
import type { Status } from '../lib/types';

const CLASS: Partial<Record<Status, string>> = { 'In progress': 'ip', 'Needs finishing': 'nf', Finished: 'fin' };

export function StatusPill({ status }: { status?: Status }) {
  return <span className={'pill' + (status && CLASS[status] ? ' ' + CLASS[status] : '')}>{statusLabel(status)}</span>;
}
