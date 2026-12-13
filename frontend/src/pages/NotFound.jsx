import { Link } from 'react-router-dom'
import { Wordmark } from '../components/Navbar.jsx'

export default function NotFound() {
  return (
    <main id="main" className="frame grid min-h-svh content-center justify-items-start gap-6">
      <Wordmark />
      <h1 className="font-display text-[clamp(64px,12vw,160px)] font-extrabold leading-[.85] tracking-[-0.065em]">No page here</h1>
      <p className="max-w-[44ch] text-lg text-ink-2">The link may be old or mistyped. Head back to the events list to find what you were after.</p>
      <Link to="/" className="btn btn-ink">Back to events</Link>
    </main>
  )
}