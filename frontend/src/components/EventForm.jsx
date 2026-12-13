import { useRef, useState } from 'react'
import Modal from './Modal.jsx'
import Field from './Field.jsx'
import { Spinner } from './Spinner.jsx'
import { createEvent, updateEvent } from '../api/events.js'
import { getErrorMessage, getFieldErrors, getStatus } from '../api/errors.js'
import { CATEGORIES } from '../lib/events.js'
import { fromLocalInputValue, toLocalInputValue } from '../lib/format.js'
import { focusFirstInvalid, hasErrors } from '../lib/validation.js'
import { openPicker } from '../lib/dom.js'
import DatePicker from './DatePicker.jsx'
import { ChevronDown } from 'lucide-react'

const EMPTY = { code: '', name: '', venue: '', category: 'concert', starts_at: '', ticket_price: '', seats_available: '' }

const fromEvent = (event) => ({
  code: event.code, name: event.name, venue: event.venue, category: event.category,
  starts_at: toLocalInputValue(event.starts_at),
  ticket_price: String(event.ticket_price), seats_available: String(event.seats_available),
})

function validate(v) {
  const errors = {}
  if (!v.code.trim()) errors.code = 'Enter a code, like CONF-2026.'
  if (!v.name.trim()) errors.name = 'Enter the event name.'
  if (!v.venue.trim()) errors.venue = 'Enter the venue.'
  if (!v.starts_at || Number.isNaN(new Date(v.starts_at).getTime())) errors.starts_at = 'Choose a start date and time.'
  if (!/^\d+(\.\d{1,2})?$/.test(v.ticket_price.trim())) errors.ticket_price = 'Enter a price of 0 or more, with up to 2 decimals.'
  if (!/^\d+$/.test(v.seats_available.trim())) errors.seats_available = 'Enter a whole number of seats, 0 or more.'
  return errors
}

const DEFAULT_TIME = '19:00'

/**
 * Date (custom calendar) + time (native time field), combined into the
 * "YYYY-MM-DDTHH:mm" local string the form already uses. It reports '' until
 * both halves are set, so the form's "Choose a start date and time" check still applies.
 * Picking a date with no time yet fills in 7 pm, which can be changed.
 */
function StartsAtInput({ value, onChange, ...fieldProps }) {
  const [date, setDate] = useState(value.slice(0, 10))
  const [time, setTime] = useState(value.slice(11, 16))
  const emit = (d, t) => onChange(d && t ? `${d}T${t}` : '')

  return (
    <div className="flex gap-2">
      <DatePicker
        {...fieldProps} value={date} placeholder="Pick a date" className="input min-w-0 flex-1 !pr-3"
        onChange={(d) => {
          const t = time || DEFAULT_TIME
          setDate(d)
          setTime(t)
          emit(d, t)
        }}
      />
      <input
        type="time" aria-label="Start time" value={time} onClick={openPicker}
        aria-invalid={fieldProps['aria-invalid']}
        onChange={(e) => { setTime(e.target.value); emit(date, e.target.value) }}
        className="input date-field w-[10.5rem] flex-none !px-3"
      />
    </div>
  )
}

/**
 * Create or edit an event. PUT replaces the whole event on the server, so edits
 * send EVERY field. datetime-local has no timezone, so it is converted to an
 * ISO string with an offset before sending (the API rejects naive datetimes).
 */
export default function EventForm({ event, onClose, onSaved }) {
  const editing = Boolean(event)
  const formRef = useRef(null)
  const [values, setValues] = useState(editing ? fromEvent(event) : EMPTY)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (name) => (e) => setValues((v) => ({ ...v, [name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    const next = validate(values)
    setErrors(next)
    setServerError('')
    if (hasErrors(next)) return focusFirstInvalid(formRef.current)

    const payload = {
      code: values.code.trim(),
      name: values.name.trim(),
      venue: values.venue.trim(),
      category: values.category,
      starts_at: fromLocalInputValue(values.starts_at),
      ticket_price: Number(values.ticket_price),
      seats_available: Number(values.seats_available),
    }

    setBusy(true)
    try {
      const saved = editing ? await updateEvent(event.id, payload) : await createEvent(payload)
      onSaved(saved, editing)
    } catch (err) {
      if (getStatus(err) === 409) setErrors({ code: getErrorMessage(err) })
      else {
        const fields = getFieldErrors(err)
        if (hasErrors(fields)) setErrors(fields)
        else setServerError(getErrorMessage(err))
      }
      if (getStatus(err) === 409 || hasErrors(getFieldErrors(err))) focusFirstInvalid(formRef.current)
      setBusy(false)
    }
  }

  return (
    <Modal title={editing ? 'Edit event' : 'New event'} onClose={onClose} dismissible={!busy} wide>
      <form ref={formRef} onSubmit={onSubmit} noValidate className="grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Event name" error={errors.name} className="sm:col-span-2">
            {(p) => <input {...p} name="name" data-autofocus autoComplete="off" value={values.name} onChange={set('name')} className="input" />}
          </Field>
          <Field label="Code" error={errors.code} hint="Must be unique. Saved in capitals.">
            {(p) => <input {...p} name="code" autoComplete="off" spellCheck={false} placeholder="CONF-2026…" value={values.code} onChange={set('code')} className="input" />}
          </Field>
          <Field label="Category" error={errors.category}>
            {(p) => (
              <div className="relative">
                <select {...p} name="category" value={values.category} onChange={set('category')} className="input">
                  {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
                <ChevronDown size={18} aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
              </div>
            )}
          </Field>
          <Field label="Venue" error={errors.venue} className="sm:col-span-2">
            {(p) => <input {...p} name="venue" autoComplete="off" value={values.venue} onChange={set('venue')} className="input" />}
          </Field>
          <Field label="Starts at" error={errors.starts_at} hint="In your local time." className="sm:col-span-2">
            {(p) => (
              <StartsAtInput
                {...p} value={values.starts_at}
                onChange={(starts_at) => setValues((v) => ({ ...v, starts_at }))}
              />
            )}
          </Field>
          <Field label="Ticket price" error={errors.ticket_price}>
            {(p) => <input {...p} name="ticket_price" inputMode="decimal" autoComplete="off" placeholder="499.00…" value={values.ticket_price} onChange={set('ticket_price')} className="input num" />}
          </Field>
          <Field label="Seats available" error={errors.seats_available} hint={editing ? 'Sets the exact number of seats left. To add more, use Add seats.' : undefined}>
            {(p) => <input {...p} name="seats_available" inputMode="numeric" autoComplete="off" placeholder="100…" value={values.seats_available} onChange={set('seats_available')} className="input num" />}
          </Field>
        </div>

        {serverError && <p role="alert" className="rounded-2xl bg-alert-soft px-4 py-3.5 font-semibold text-alert">{serverError}</p>}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-soft">Cancel</button>
          <button type="submit" disabled={busy} className="btn btn-ink min-w-40">
            {busy ? <><Spinner /> Saving…</> : editing ? 'Save changes' : 'Create event'}
          </button>
        </div>
      </form>
    </Modal>
  )
}