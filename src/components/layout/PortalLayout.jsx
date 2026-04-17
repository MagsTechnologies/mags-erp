import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'

export default function PortalLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="flex flex-1">
        <Outlet />
      </div>
    </div>
  )
}
