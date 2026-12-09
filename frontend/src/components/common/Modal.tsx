import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FiX } from 'react-icons/fi';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}

export default function Modal({ open, onClose, title, children, footer, width = 520 }: Props) {
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open) bodyRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [open, title]);

  if (!open) return null;

  return createPortal(
    <div className="ui-modalOverlay" onMouseDown={onClose}>
      <div
        className="ui-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ maxWidth: width }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="ui-modalHead">
          <h2>{title}</h2>
          <button className="ui-iconBtn" onClick={onClose} aria-label="Close dialog" type="button">
            <FiX />
          </button>
        </div>
        <div ref={bodyRef} className="ui-modalBody">
          {children}
        </div>
        {footer ? <div className="ui-modalFooter">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}
