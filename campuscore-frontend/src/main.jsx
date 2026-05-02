import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './auth/AuthContext.jsx'
import { NotificationPanelProvider } from './context/NotificationPanelContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <NotificationPanelProvider>
          <App />
        </NotificationPanelProvider>
      </BrowserRouter>
    </AuthProvider>
  </StrictMode>,
)

