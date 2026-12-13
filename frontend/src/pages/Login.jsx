import { useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { redirectTarget } from '../lib/navigation.js'
import { useAuth } from '../context/AuthContext.jsx'
import { getErrorMessage } from '../api/errors.js'
import AuthLayout from '../components/AuthLayout.jsx'
import Field from '../components/Field.jsx'
import PasswordInput from '../components/PasswordInput.jsx'
import { Spinner } from '../components/Spinner.jsx'
import { focusFirstInvalid, hasErrors, validateEmail } from '../lib/validation.js'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const formRef = useRef(null)
  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (name) => (e) => setValues((v) => ({ ...v, [name]: e.target.value }))
  const destination = redirectTarget(location.state?.from)

  async function onSubmit(e) {
    e.preventDefault()
    const next = {
      email: validateEmail(values.email),
      password: values.password ? '' : 'Enter your password.',
    }
    setErrors(next)
    setServerError('')
    if (hasErrors(next)) return focusFirstInvalid(formRef.current)

    setBusy(true)
    try {
      await login(values.email.trim(), values.password)
      navigate(destination, { replace: true })
    } catch (error) {
      setServerError(getErrorMessage(error))
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      lede="Sign in to book seats and manage your tickets."
      footer={<>New here? <Link to="/register" className="font-semibold text-black">Create an account</Link></>}
    >
      <form ref={formRef} onSubmit={onSubmit} noValidate className="grid gap-5 rounded-[30px] bg-paper p-6 sm:p-8">
        <Field label="Email" error={errors.email}>
          {(p) => (
            <input {...p} name="email" type="email" inputMode="email" autoComplete="email" spellCheck={false}
              placeholder="name@example.com…" value={values.email} onChange={set('email')} className="input" />
          )}
        </Field>
        <Field label="Password" error={errors.password}>
          {(p) => <PasswordInput {...p} value={values.password} onChange={set('password')} autoComplete="current-password" />}
        </Field>
        {serverError && (
          <p role="alert" className="rounded-2xl bg-alert-soft px-4 py-3.5 font-semibold text-alert">{serverError}</p>
        )}
        <button type="submit" disabled={busy} className="btn btn-ink btn-block min-h-[60px]">
          {busy ? <><Spinner /> Signing in…</> : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  )
}