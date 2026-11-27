import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';

interface ModalProps {
  title: ReactNode;
  onClose: () => void;
  onSubmit?: () => void;
  footer: ReactNode;
  children?: ReactNode;
  /** Put the title in the body with no Close button, as in the delete confirmation. */
  bare?: boolean;
  className?: string;
}

/**
 * A native modal <dialog> wrapping a form. It opens when mounted, so callers
 * render it only while it should be open and get fresh form state each time.
 */
export function Modal({ title, onClose, onSubmit, footer, children, bare, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal?.();
    return () => {
      if (d?.open) d.close?.();
    };
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };

  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <form method="dialog" onSubmit={submit}>
        {!bare && (
          <div className="dh">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="ghost sm" onClick={onClose}>
              Close
            </button>
          </div>
        )}
        <div className="db">
          {bare && <h2 id={titleId}>{title}</h2>}
          {children}
        </div>
        <div className="df">{footer}</div>
      </form>
    </dialog>
  );
}
