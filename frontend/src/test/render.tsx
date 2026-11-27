import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { memoryBackend, type Backend, type Sampler } from '../lib/backend';
import type { Doc } from '../lib/types';
import { ConfirmProvider } from '../state/Confirm';
import { LibraryProvider } from '../state/LibraryContext';
import { ToastProvider } from '../state/Toast';

interface Options {
  docs?: Doc[];
  assets?: boolean;
  sampler?: Sampler | null;
  backend?: Backend;
}

/** Renders `ui` inside the app's providers with an in-memory backend. */
export function renderWithLibrary(ui: ReactElement, opts: Options = {}) {
  const mem = memoryBackend({ docs: opts.docs, assets: opts.assets, sampler: opts.sampler });
  const backend = opts.backend ?? mem.backend;
  const user = userEvent.setup();
  const result = render(
    <ToastProvider>
      <LibraryProvider backend={backend}>
        <ConfirmProvider>{ui}</ConfirmProvider>
      </LibraryProvider>
    </ToastProvider>,
  );
  return { ...result, user, docs: mem.docs, files: mem.files, backend };
}
