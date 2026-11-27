import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Modal } from '../components/Modal';

type Confirm = (message: string, detail?: string) => Promise<boolean>;
const ConfirmContext = createContext<Confirm>(async () => false);

interface Pending {
  message: string;
  detail: string;
  resolve: (ok: boolean) => void;
}

/** Provides `useConfirm()`, a promise-based "Delete?" dialog. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = useCallback<Confirm>(
    (message, detail = '') => new Promise((resolve) => setPending({ message, detail, resolve })),
    [],
  );
  const answer = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && (
        <Modal
          bare
          className="confirm"
          title={pending.message}
          onClose={() => answer(false)}
          onSubmit={() => answer(true)}
          footer={
            <>
              <span />
              <button type="button" className="ghost" onClick={() => answer(false)}>
                Keep it
              </button>
              <button className="danger">Delete</button>
            </>
          }
        >
          <p className="meta plain">{pending.detail}</p>
        </Modal>
      )}
    </ConfirmContext.Provider>
  );
}

export const useConfirm = () => useContext(ConfirmContext);
