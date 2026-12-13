// Client-side checks mirror the server's rules so people get fast feedback,
// but they never replace server validation: the API is the source of truth.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const validateEmail = (value) => {
  if (!value.trim()) return 'Enter your email.'
  return EMAIL.test(value.trim()) ? '' : 'Enter a valid email, like name@example.com.'
}

// bcrypt limits passwords to 72 BYTES, which is fewer than 72 characters for some scripts.
export const validateNewPassword = (value) => {
  if (value.length < 8) return 'Use at least 8 characters.'
  if (new TextEncoder().encode(value).length > 72) return 'Use at most 72 bytes (shorter if it has emoji or non-Latin letters).'
  return ''
}

export const hasErrors = (errors) => Object.values(errors).some(Boolean)

/** After a failed submit, move focus to the first invalid control. */
export function focusFirstInvalid(formElement) {
  setTimeout(() => formElement?.querySelector('[aria-invalid="true"]')?.focus(), 0)
}