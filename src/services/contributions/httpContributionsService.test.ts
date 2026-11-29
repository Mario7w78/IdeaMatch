import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpContributionsService } from './httpContributionsService'

afterEach(() => vi.unstubAllGlobals())

describe('[HU43] Contribuciones contra el backend', () => {
  it('HU41 muestra solo las contribuciones validadas devueltas para el usuario', async () => {
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify([
      { id: 8, project: { id: 4, name: 'EcoRuta' }, creatorId: 1, tool: 'github', summary: 'Pull request aceptado', url: 'https://github.com/equipo/ecoruta/pull/8', actorEmail: null, actorName: 'Colaborador', collaborator: { id: 2, name: 'Ana' }, status: 'validada', receivedAt: '2026-11-28T10:00:00Z', reviewedAt: '2026-11-28T11:00:00Z' },
    ]), { status: 200 }))
    vi.stubGlobal('fetch', request)

    const [contribution] = await new HttpContributionsService().listValidatedForUser('2')

    expect(request.mock.calls[0][0]).toMatch(/\/api\/users\/2\/contributions$/)
    expect(contribution).toMatchObject({ id: '8', projectId: '4', collaboratorId: '2', status: 'validated', actorEmail: '' })
  })

  it('escenario alterno: pide y traduce las «No asociadas»', async () => {
    const request = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          { id: 3, project: { id: 1, name: 'EcoRuta' }, creatorId: 2, tool: 'trello', summary: 'Tarjeta', url: null, actorEmail: null, actorName: 'Ext', collaborator: null, status: 'no_asociada', receivedAt: '2026-11-28T10:00:00Z', reviewedAt: null },
        ]),
        { status: 200 },
      ),
    )
    vi.stubGlobal('fetch', request)
    const [c] = await new HttpContributionsService().listForCreator('2', 'unassociated')
    expect(request.mock.calls[0][0]).toMatch(/\/api\/me\/contributions\?status=no_asociada$/)
    expect(c).toMatchObject({ id: '3', status: 'unassociated', actorEmail: '', actorName: 'Ext' })
    expect(c.collaboratorId).toBeUndefined()
  })

  it('traduce el conflicto al validar una no asociada', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ code: 'NOT_ASSOCIATED', message: 'No se puede' }), { status: 409 })))
    await expect(new HttpContributionsService().validate('3')).rejects.toMatchObject({ code: 'NOT_ASSOCIATED' })
  })
})
