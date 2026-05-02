/**
 * Optional global “all notifications” slide-over. Admin (and layouts that wrap this provider)
 * can call openPanel() from the bell’s “Show all” instead of routing away.
 */
import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import NotificationsSidePanel from '../components/NotificationsSidePanel'

const NotificationPanelContext = createContext(null)

export function NotificationPanelProvider({ children }) {
  const [open, setOpen] = useState(false)
  const openPanel = useCallback(() => setOpen(true), [])
  const closePanel = useCallback(() => setOpen(false), [])

  const value = useMemo(
    () => ({ openPanel, closePanel, isOpen: open }),
    [open, openPanel, closePanel]
  )

  return (
    <NotificationPanelContext.Provider value={value}>
      {children}
      <NotificationsSidePanel open={open} onClose={closePanel} />
    </NotificationPanelContext.Provider>
  )
}

export function useNotificationPanel() {
  return useContext(NotificationPanelContext)
}
