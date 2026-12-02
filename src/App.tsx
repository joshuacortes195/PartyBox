import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import Home, { JoinPage } from './pages/Home'
import CloudSync from './net/CloudSync'

// each screen loads only when it's opened so the home page stays light
const Account = lazy(() => import('./pages/Account'))
const HostPage = lazy(() => import('./games/master-master/ui/HostPage'))
const PhonePage = lazy(() => import('./games/master-master/ui/PhonePage'))
const RulesPage = lazy(() => import('./games/master-master/ui/RulesPage'))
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
        {/* ponytail: phones always get the master master controller, pick by snapshot.gameId once there's a second game */}
        <Route path="/play/:code" element={<PhonePage />} />
        <Route path="/games/master-master/host" element={<HostPage />} />
        <Route path="/games/master-master/rules" element={<RulesPage />} />
        <Route path="/games/master-master/settings" element={<SettingsPage />} />
        <Route path="/settings" element={<Navigate to="/games/master-master/settings" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
