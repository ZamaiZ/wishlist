import { Navigate, Route, Routes } from 'react-router-dom'
import { Guard } from './features/auth/Guard'
import { Login } from './features/auth/Login'
import { NewPassword } from './features/auth/NewPassword'
import { Register } from './features/auth/Register'
import { ItemsPage } from './features/items/ItemsPage'
import { OverviewPage } from './features/overview/OverviewPage'
import { AppShell } from './shell/AppShell'

export default function App() {
  return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/registro" element={<Register />} />
        <Route path="/nova-senha" element={<NewPassword />} />
        <Route
          element={
            <Guard>
              <AppShell />
            </Guard>
          }
        >
          <Route path="/" element={<OverviewPage />} />
          <Route path="/desejos" element={<ItemsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
  )
}
