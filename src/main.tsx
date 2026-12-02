import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import './index.css'
import Home, { JoinPage } from './pages/Home'
import Account from './pages/Account'
import CloudSync from './net/CloudSync'
import HostPage from './games/master-master/ui/HostPage'
import PhonePage from './games/master-master/ui/PhonePage'
import RulesPage from './games/master-master/ui/RulesPage'
import SettingsPage from './games/master-master/ui/SettingsPage'

// every page in the app
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      {/* mirrors settings and saved games to the account when signed in */}
      <CloudSync />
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
    </BrowserRouter>
  </StrictMode>,
)
