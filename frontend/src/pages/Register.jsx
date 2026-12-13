import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { getErrorMessage, getFieldErrors, getStatus } from '../api/errors.js'
import AuthLayout from '../components/AuthLayout.jsx'
import Field from '../components/Field.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import { Spinner } from '../components/Spinner.jsx'
import { focusFirstInvalid, hasErrors, validateEmail, validateNewPassword } from '../lib/validation.js'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const formRef = useRef(null)
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (name) => (e) => setValues((v) => ({ ...v, [name]: e.target.value }))

  async function onSubmit(e) {
    e.preventDefault()
    const next = {
      name: values.name.trim() ? '' : 'Enter your name.',
      email: validateEmail(values.email),
      password: validateNewPassword(values.password),
    }
    setErrors(next)
    setServerError('')
    if (hasErrors(next)) return focusFirstInvalid(formRef.current)

    setBusy(true)
    try {
      await register({ name: values.name.trim(), email: values.email.trim(), password: values.password })
      navigate('/', { replace: true })
    } catch (error) {
      if (getStatus(error) === 409) {
        setErrors({ email: 'An account with this email already exists. Try signing in instead.' })
        focusFirstInvalid(formRef.current)
      } else {
        const fields = getFieldErrors(error)
        if (Object.keys(fields).length) {
          setErrors(fields)
          focusFirstInvalid(formRef.current)
        } else {
          setServerError(getErrorMessage(error))
        }
      }
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      lede="It takes a minute, then you can book your first event."
      footer={<>Already registered? <Link to="/login" className="font-semibold text-black">Sign in</Link></>}
    >
      <form ref={formRef} onSubmit={onSubmit} noValidate className="grid gap-5 rounded-[30px] bg-paper p-6 sm:p-8">
        <Field label="Name" error={errors.name}>
          {(p) => <input {...p} name="name" autoComplete="name" placeholder="Your full name…" value={values.name} onChange={set('name')} className="input" />}
        </Field>
        <Field label="Email" error={errors.email}>
          {(p) => (
            <input {...p} name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false}
              placeholder="name@example.com…" value={values.email} onChange={set('email')} className="input" />
          )}
        </Field>
        <Field label="Password" error={errors.password} hint="At least 8 characters.">
          {(p) => <PasswordInput {...p} value={values.password} onChange={set('password')} autoComplete="new-password" />}
        </Field>
        {serverError && (
          <p role="alert" className="rounded-2xl bg-alert-soft px-4 py-3.5 font-semibold text-alert">{serverError}</p>
        )}
        <button type="submit" disabled={busy} className="btn btn-ink btn-block min-h-[60px]">
          {busy ? <><Spinner /> Creating account…</> : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  )
}