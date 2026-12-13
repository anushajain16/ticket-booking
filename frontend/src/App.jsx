import { Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout.jsx'
import { AdminRoute, GuestRoute, ProtectedRoute } from './components/RouteGuards.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Dashboard from './pages/Dashboard.jsx'
import MyBookings from './pages/MyBookings.jsx'
import AdminEvents from './pages/AdminEvents.jsx'
import NotFound from './pages/NotFound.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="bookings" element={<MyBookings />} />
          <Route element={<AdminRoute />}>
            <Route path="admin" element={<AdminEvents />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}