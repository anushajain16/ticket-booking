import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar.jsx'

export default function AppLayout() {
  // Keyed by path so each page plays its entrance when you navigate to it
  // (not when only the filters in the query string change).
  const { pathname } = useLocation()
  return (
    <div className="flex min-h-svh flex-col">
      <a href="#main" className="skip-link">Skip to content</a>
      <Navbar />
      <main id="main" className="flex-1 scroll-mt-24 pb-24 pt-4 sm:pb-32">
        <div key={pathname} className="page-in">
          <Outlet />
        </div>
      </main>
      <footer className="on-dark bg-black py-8 text-sm text-[#c9c8c2]">
        <div className="frame flex flex-wrap items-center justify-between gap-3">
          <span className="font-display text-xl font-extrabold tracking-[-0.05em] text-white">
            admit<span className="text-signal">.</span>
          </span>
          <span>Cancel any booking until the event starts.</span>
        </div>
      </footer>
    </div>
  )
}