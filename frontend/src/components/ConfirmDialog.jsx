import Modal from './Modal.jsx'
import { Spinner } from './Spinner.jsx'

/** Destructive actions always ask first. `busy` locks the dialog while the request runs. */
export default function ConfirmDialog({
  title, message, confirmLabel, busyLabel = 'Working…', cancelLabel = 'Keep it', busy = false, error, onConfirm, onClose,
}) {
  return (
    <Modal title={title} description={message} onClose={onClose} dismissible={!busy}>
      {error && (
        <p role="alert" className="mb-4 rounded-2xl bg-alert-soft px-4 py-3.5 font-semibold text-alert">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} disabled={busy} className="btn btn-soft" data-autofocus>
          {cancelLabel}
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} className="btn btn-danger">
          {busy ? (
            <>
              <Spinner /> {busyLabel}
            </>
          ) : (
            confirmLabel
          )}
        </button>
      </div>
    </Modal>
  )
}