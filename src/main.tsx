import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './styles.css';
import { configured } from './lib/supabase';
import Booking from './pages/Booking';
import Login from './pages/Login';
import Shell from './office/Shell';
import Register from './office/Register';
import Counter from './office/Counter';
import Receipt from './office/Receipt';
import Dashboard from './office/Dashboard';
import Prints from './office/Prints';
import SettingsPage from './office/SettingsPage';
import Devotees from './office/Devotees';

function NotConfigured() {
  return (
    <main className="wrap narrow page">
      <h1>ಇನ್ನೂ ಸಂಪರ್ಕ ಆಗಿಲ್ಲ</h1>
      <p>ಈ app ಅನ್ನು Supabase ಗೆ ಸಂಪರ್ಕಿಸಬೇಕು. <code>config.js</code> ಫೈಲ್ ತೆರೆದು Supabase ನ Project URL ಮತ್ತು anon public key ಅಂಟಿಸಿ, ಮತ್ತೆ upload ಮಾಡಿ.</p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {!configured ? <NotConfigured /> : (
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Booking />} />
          <Route path="/login" element={<Login />} />
          <Route path="/office" element={<Shell />}>
            <Route index element={<Register />} />
            <Route path="new" element={<Counter />} />
            <Route path="receipt/:id" element={<Receipt />} />
            <Route path="print" element={<Prints />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="devotees" element={<Devotees />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    )}
  </StrictMode>,
);
