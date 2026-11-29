import { apiRequest } from '../http/apiClient'
import { realtime } from '../http/realtime'
import type { AppNotification, NotificationService, NotificationsPage } from './types'

/** Tipos del backend que el front conoce con otro nombre. */
const TYPE_ALIASES: Record<string, string> = { new_application: 'application_received' }

type ApiNotification = AppNotification & { message?: string }

/** Unifica el tipo y conserva el texto del backend (`message`) para los tipos sin texto propio. */
export function normalizeNotification(n: ApiNotification): AppNotification {
  const { message, ...rest } = n
  return {
    ...rest,
    id: String(n.id),
    type: TYPE_ALIASES[n.type] ?? n.type,
    payload: { ...(message ? { message } : {}), ...(n.payload ?? {}) },
  }
}

/** [HU31-FE] [HU32-FE] [HU34-FE] Notificaciones contra el backend real. */
export const httpNotificationService: NotificationService = {
  list: async (query = {}) => {
    const page = await apiRequest<NotificationsPage>('/notifications', {
      query: { unreadOnly: query.unreadOnly ? 'true' : undefined },
    })
    return { ...page, items: page.items.map(normalizeNotification) }
  },

  markRead: (id) => apiRequest<void>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }),

  markAllRead: () => apiRequest<void>('/notifications/read-all', { method: 'POST' }),

  subscribe: (listener) =>
    realtime.subscribe((msg) => {
      if (msg.type !== 'notification:new') return
      const n = (msg.data as { notification?: AppNotification } | null)?.notification
      if (n && typeof n.id !== 'undefined') listener(normalizeNotification(n))
    }),

  onStatus: (listener) => realtime.onStatus(listener),
}
