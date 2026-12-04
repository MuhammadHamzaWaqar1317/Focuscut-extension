import React from 'react';
import ReactDOM from 'react-dom/client';
import '@/assets/tailwind.css';
import App from './App';
import { AppShell } from '@/components/AppShell';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppShell>
      <App />
    </AppShell>
  </React.StrictMode>,
);
