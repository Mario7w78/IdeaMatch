import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tokenStore } from '../services/http/apiClient'
import { loginAs, renderAt } from './helpers'

vi.mock('../services/reports', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/reports')>()
  const { HttpReportsService } = await import('../services/reports/httpReportsService')
  const http = new HttpReportsService()
  return {
    ...actual,
    reportsService: {
      listReports: (status?: Parameters<typeof actual.reportsService.listReports>[0]) =>
        actual.reportsService.listReports(status),
      createReport: (input: Parameters<typeof actual.reportsService.createReport>[0]) => http.createReport(input),
      suspendProject: (reportId: string, adminId: string) => actual.reportsService.suspendProject(reportId, adminId),
      dismissReport: (reportId: string, adminId: string) => actual.reportsService.dismissReport(reportId, adminId),
      isProjectSuspended: (projectId: string) => actual.reportsService.isProjectSuspended(projectId),
      reset: () => actual.reportsService.reset(),
    },
  }
})

interface Call {
  url: string
  method: string
  auth: string | null
  body: unknown
}

let calls: Call[] = []

function mockFetch(status: number, json: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      const headers = init.headers as Record<string, string>
      calls.push({
        url,
        method: init.method ?? 'GET',
        auth: headers.Authorization ?? null,
        body: init.body ? JSON.parse(init.body as string) : undefined,
      })
      return new Response(JSON.stringify(json), { status })
    }),
  )
}

beforeEach(() => {
  localStorage.clear()
  calls = []
  tokenStore.set('jwt-user')
})

afterEach(() => vi.unstubAllGlobals())

describe('HU39-FE · Report form against the HTTP service', () => {
  it('shows the exact duplicate message when the backend answers 409 ALREADY_REPORTED', async () => {
    mockFetch(409, { code: 'ALREADY_REPORTED', message: 'Ya reportaste este proyecto' })
    const auth = await loginAs('admin@ideamatch.com')
    const user = userEvent.setup()
    renderAt('/admin/reports', auth)

    await user.click(await screen.findByRole('button', { name: /reportar publicación/i }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/motivo detallado/i), 'Reporte duplicado')
    await user.click(within(dialog).getByRole('button', { name: /enviar reporte/i }))

    expect(
      await within(dialog).findByText('Ya registraste un reporte para esta publicación'),
    ).toBeInTheDocument()
    expect(calls[0]).toMatchObject({
      url: '/api/projects/proj-demo-report/reports',
      method: 'POST',
      auth: 'Bearer jwt-user',
      body: { reason: 'spam', description: 'Reporte duplicado' },
    })
  })

  it('opens the report form from the project detail page with the current project id', async () => {
    mockFetch(201, {
      report: {
        id: 9,
        projectId: 'proj-agroconecta',
        reason: 'spam',
        description: 'Contenido que no cumple las normas',
        status: 'abierto',
        createdAt: '2026-11-30',
      },
    })
    const auth = await loginAs('admin@ideamatch.com')
    const user = userEvent.setup()
    renderAt('/app/proyecto/proj-agroconecta', auth)

    await user.click(await screen.findByRole('button', { name: 'Reportar publicación' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/motivo detallado/i), 'Contenido que no cumple las normas')
    await user.click(within(dialog).getByRole('button', { name: /enviar reporte/i }))

    await waitFor(() => expect(calls).toHaveLength(1))
    expect(calls[0]).toMatchObject({
      url: '/api/projects/proj-agroconecta/reports',
      method: 'POST',
      auth: 'Bearer jwt-user',
    })
    expect(calls[0].body).toEqual({ reason: 'spam', description: 'Contenido que no cumple las normas' })
  })

  it('shows the exact empty-reason message when the backend answers 400 VALIDATION', async () => {
    mockFetch(400, {
      code: 'VALIDATION',
      message: 'Datos inválidos',
      details: { fieldErrors: { description: ['Describe el problema'] } },
    })
    const auth = await loginAs('admin@ideamatch.com')
    const user = userEvent.setup()
    renderAt('/app/proyecto/proj-agroconecta', auth)

    await user.click(await screen.findByRole('button', { name: 'Reportar publicación' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/motivo detallado/i), 'Motivo rechazado por el servidor')
    await user.click(within(dialog).getByRole('button', { name: /enviar reporte/i }))

    expect(await within(dialog).findByText('Proporcione un motivo')).toBeInTheDocument()
  })
})
