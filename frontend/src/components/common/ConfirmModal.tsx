import Button from './Button';
import Modal from './Modal';

interface Props {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  /** Kept for older call sites; no longer shown. */
  icon?: string;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  /** Kept for older call sites; no longer used. */
  cancelDanger?: boolean;
}

export default function ConfirmModal({ open, onClose, onConfirm, title, message, confirmLabel, danger = true }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      width={440}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} type="button">
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} type="button">
            {confirmLabel ?? (danger ? 'Remove' : 'Confirm')}
          </Button>
        </>
      }
    >
      <p style={{ margin: 0 }}>{message}</p>
      {danger ? (
        <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--ui-ink-3)' }}>This can't be undone from here.</p>
      ) : null}
    </Modal>
  );
}
