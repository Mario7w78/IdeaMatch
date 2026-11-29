import { describe, expect, it } from 'vitest'
import { normalizeNotification } from './httpNotificationService'
import { notificationText } from './format'

describe('[HU31][HU32] Notificaciones del backend', () => {
  it('escenario feliz: new_application se muestra como nueva postulación con el rol', () => {
    const n = normalizeNotification({
      id: '7',
      type: 'new_application',
      payload: { roleName: 'Frontend developer', projectName: 'EcoRuta' },
      read: false,
      createdAt: '2026-11-27T10:00:00Z',
    })
    expect(n.type).toBe('application_received')
    expect(notificationText(n)).toBe('Tienes una nueva postulación para el rol Frontend developer')
  })

  it('escenario alterno: un tipo sin texto propio usa el mensaje del backend', () => {
    const n = normalizeNotification({
      id: 8,
      type: 'project_status_changed',
      message: 'El proyecto SegurAI fue pausado',
      payload: {},
      read: true,
      createdAt: '2026-11-20T10:00:00Z',
    } as never)
    expect(n.id).toBe('8')
    expect(notificationText(n)).toBe('El proyecto SegurAI fue pausado')
  })
})
