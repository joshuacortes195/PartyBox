import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import Home, { JoinPage } from './pages/Home'
import CloudSync from './net/CloudSync'

// each screen loads only when it's opened so the home page stays light
const Account = lazy(() => import('./pages/Account'))
const HostPage = lazy(() => import('./platform/HostPage'))
const PhonePage = lazy(() => import('./platform/PhonePage'))
const RulesRoute = lazy(() => import('./platform/RulesRoute'))
const SettingsPage = lazy(() => import('./games/master-master/ui/SettingsPage'))

// every page in the app
export default function App() {
  return (
    <BrowserRouter>
      {/* mirrors settings and saved games to the account when signed in */}
      <CloudSync />
      <Suspense fallback={<div className="min-h-screen bg-night" />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/play" element={<JoinPage />} />
        <Route path="/account" element={<Account />} />
        {/* phones find out which game they're in from the host */}
        <Route path="/play/:code" element={<PhonePage />} />
        <Route path="/games/:id/host" element={<HostPage />} />
        <Route path="/games/:id/rules" element={<RulesRoute />} />
        <Route path="/games/master-master/settings" element={<SettingsPage />} />
        <Route path="/settings" element={<Navigate to="/games/master-master/settings" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
