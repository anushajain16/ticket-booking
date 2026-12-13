import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { FullPageSpinner } from './Spinner.jsx'
import EmptyState from './EmptyState.jsx'
import { redirectTarget } from '../lib/navigation.js'

/*
  Client-side guards are UX only: they save people a pointless screen.
  The server enforces every permission (401/403) regardless of what the UI shows.
*/

export function ProtectedRoute() {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <FullPageSpinner />
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}

export function GuestRoute() {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <FullPageSpinner />
  // Signed-in users bounce off /login and /register. Honour the page they were originally
  // after (set by ProtectedRoute), otherwise this redirect would race the login handler and drop it.
  if (user) return <Navigate to={redirectTarget(location.state?.from)} replace />
  return <Outlet />
}

export function AdminRoute() {
  const { isAdmin } = useAuth()
  if (!isAdmin) {
    return (
      <div className="frame pt-10">
        <EmptyState
          icon={ShieldAlert}
          title="This page is for admins"
          action={<Link to="/" className="btn btn-ink">Back to events</Link>}
        >
          Your account can browse and book events. Ask an admin if you need to manage them.
        </EmptyState>
      </div>
    )
  }
  return <Outlet />
}