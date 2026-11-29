import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { receivedApplicationsService, type ReceivedApplications } from '../services/applications/receivedApplications'
import { projectsService } from '../services/projects'
import { loginAs, renderAt } from './helpers'

const pending: ReceivedApplications = {
  roleCounts: [{ roleId: 'role-1', name: 'Desarrollador Frontend', count: 1 }],
  total: 1,
  vacancies: 2,
  page: 1,
  limit: 50,
  items: [{
    id: 'application-1',
    roleId: 'role-1',
    role: 'Desarrollador Frontend',
    status: 'pendiente',
    isNew: true,
    matchPercent: 0,
    note: 'Quiero colaborar',
    createdAt: new Date().toISOString(),
    applicant: { id: 'user-2', name: 'Antonio Torres', initials: 'AT', skills: [] },
  }],
}

describe('HU26: aceptar candidato', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('acepta al pulsar el botón sin abrir una confirmación del navegador', async () => {
    vi.spyOn(projectsService, 'getProject').mockResolvedValue(null)
    vi.spyOn(receivedApplicationsService, 'list')
      .mockResolvedValueOnce(pending)
      .mockResolvedValueOnce({ ...pending, items: [], total: 0 })
    const accept = vi.spyOn(receivedApplicationsService, 'accept').mockResolvedValue(undefined)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const auth = await loginAs('user1@ideamatch.com')

    renderAt('/app/proyecto/project-1/postulaciones', auth)
    fireEvent.click(await screen.findByRole('button', { name: 'Aceptar candidato' }))

    await waitFor(() => expect(accept).toHaveBeenCalledWith('application-1'))
    expect(confirm).not.toHaveBeenCalled()
    expect(await screen.findByText('Candidato aceptado e incorporado al equipo.')).toBeInTheDocument()
  })
})
