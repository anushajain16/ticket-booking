import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { LogOut, Menu, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { initials } from '../lib/format.js'

export function Wordmark({ className = '' }) {
  return (
    <Link to="/" className={`font-display text-[28px] font-extrabold leading-none tracking-[-0.055em] text-black no-underline ${className}`}>
      admit<span className="text-signal">.</span>
    </Link>
  )
}

const linkClass = ({ isActive }) =>
  `block rounded-full px-[15px] py-2.5 text-[15px] no-underline transition-colors ${
    isActive ? 'bg-sand font-semibold text-black' : 'font-medium text-ink-2 hover:bg-sand hover:text-black'
  }`

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth()
  const { pathname } = useLocation()
  // The menu counts as open only on the page it was opened from, so navigating closes it.
  const [openPath, setOpenPath] = useState(null)
  const open = openPath === pathname

  const links = (
    <>
      <NavLink to="/" end className={linkClass}>Events</NavLink>
      <NavLink to="/bookings" className={linkClass}>My bookings</NavLink>
      {isAdmin && <NavLink to="/admin" className={linkClass}>Manage events</NavLink>}
    </>
  )

  return (
    <header className="sticky top-0 z-30 bg-white pt-[env(safe-area-inset-top)]">
      <div className="frame flex min-h-[76px] items-center gap-7">
        <Wordmark />
        <nav aria-label="Main" className="hidden flex-1 items-center gap-0.5 md:flex">{links}</nav>

        <div className="ml-auto hidden items-center gap-2 rounded-full bg-sand p-1 md:flex">
          <span className="flex items-center gap-2.5 pr-2 text-[15px] font-semibold">
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-black text-sm text-white">
              {initials(user?.name)}
            </span>
            <span className="max-w-[14ch] truncate">{user?.name}</span>
          </span>
          <button type="button" onClick={logout} className="btn btn-sm btn-light">
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
        </div>

        <button
          type="button"
          className="btn btn-soft ml-auto size-[46px] min-h-0 !p-0 md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpenPath(open ? null : pathname)}
        >
          {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="frame grid gap-1 pb-5 md:hidden">
          <nav aria-label="Main" className="grid gap-1 [&_a]:text-lg">{links}</nav>
          <div className="mt-3 flex items-center justify-between gap-3 rounded-3xl bg-sand p-3 pl-4">
            <span className="min-w-0 truncate font-semibold">{user?.name}</span>
            <button type="button" onClick={logout} className="btn btn-sm btn-light">
              <LogOut size={16} aria-hidden="true" /> Sign out
            </button>
          </div>
        </div>
      )}
    </header>
  )
}