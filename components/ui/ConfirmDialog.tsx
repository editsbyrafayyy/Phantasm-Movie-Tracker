'use client';

import Modal from '@/components/ui/Modal';
import HoldButton from '@/components/ui/HoldButton';

interface ConfirmDialogProps {
  title:     string;
  body:      string;
  confirmLabel?: string;
  /** For deletes that can't be undone: the button has to be held down. */
  hold?:     boolean;
  busy?:     boolean;
  onConfirm: () => void;
  onCancel:  () => void;
}

/** Destructive confirmation. Mount conditionally; Cancel gets initial focus. */
export default function ConfirmDialog({
  title,
  body,
  confirmLabel = 'Confirm',
  hold = false,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal title={title} onClose={onCancel} size="sm" className="confirm-dialog">
      <p className="dialog-body">{body}</p>
      <div className="dialog-actions">
        <button type="button" className="btn-secondary" onClick={onCancel} data-autofocus>
          Cancel
        </button>
        {hold ? (
          <HoldButton label={confirmLabel} onDone={onConfirm} disabled={busy} />
        ) : (
          <button type="button" className="btn-danger" onClick={onConfirm} disabled={busy}>
            {confirmLabel}
          </button>
        )}
      </div>
    </Modal>
  );
}
