import { useState } from 'react'
import Modal from './Modal.jsx'
import Field from './Field.jsx'
import { Spinner } from './Spinner.jsx'
import { addSeats } from '../api/events.js'
import { getErrorMessage } from '../api/errors.js'
import { plural } from '../lib/format.js'

const MAX = 1_000_000

export default function AddSeatsModal({ event, onClose, onSaved }) {
  const [raw, setRaw] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)

  const n = Number(raw)
  const valid = /^\d+$/.test(raw.trim()) && n >= 1 && n <= MAX

  async function onSubmit(e) {
    e.preventDefault()
    if (!valid) return setFieldError(`Enter a whole number from 1 to ${MAX.toLocaleString()}.`)
    setBusy(true)
    setServerError('')
    try {
      const updated = await addSeats(event.id, n)
      onSaved(updated, n)
    } catch (err) {
      setServerError(getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal title="Add seats" description={event.name} onClose={onClose} dismissible={!busy}>
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        <Field label="Seats to add" error={fieldError} hint={`Currently ${plural(event.seats_available, 'seat')} available.`}>
          {(p) => (
            <input
              {...p} name="seats" data-autofocus inputMode="numeric" autoComplete="off" placeholder="50…"
              value={raw} onChange={(e) => { setRaw(e.target.value); setFieldError('') }} className="input num"
            />
          )}
        </Field>
        {valid && (
          <p className="num rounded-2xl bg-paper px-4 py-3 text-[15px]" aria-live="polite">
            {event.seats_available.toLocaleString()} → <strong>{(event.seats_available + n).toLocaleString()}</strong> seats
          </p>
        )}
        {serverError && <p role="alert" className="rounded-2xl bg-alert-soft px-4 py-3.5 font-semibold text-alert">{serverError}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-soft">Cancel</button>
          <button type="submit" disabled={busy} className="btn btn-ink min-w-36">
            {busy ? <><Spinner /> Adding…</> : 'Add seats'}
          </button>
        </div>
      </form>
    </Modal>
  )
}