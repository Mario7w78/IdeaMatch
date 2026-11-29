import { afterEach, describe, expect, it, vi } from 'vitest'
import { HttpProjectToolsService } from './httpProjectToolsService'

afterEach(() => vi.unstubAllGlobals())

describe('[HU42] Herramientas contra el backend', () => {
  it('consulta, vincula y desvincula una herramienta con las rutas del proyecto', async () => {
    const tool = {
      id: 7,
      tool: 'github',
      url: 'https://github.com/equipo/ecoruta',
      linkedAt: '2026-11-28T10:00:00Z',
      webhook: { url: 'https://api.example/api/webhooks/github/7', secret: 'secreto' },
    }
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ tools: [tool], canManage: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ tool }), { status: 201 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', request)
    const service = new HttpProjectToolsService()

    expect(await service.list('4')).toMatchObject([{ id: '7', tool: 'github', webhook: tool.webhook }])
    expect(await service.link('4', ` ${tool.url} `)).toMatchObject({ id: '7', url: tool.url })
    await service.unlink('4', '7')

    expect(request.mock.calls.map(([url, options]) => [url, options.method])).toEqual([
      ['/api/projects/4/tools', 'GET'],
      ['/api/projects/4/tools', 'POST'],
      ['/api/projects/4/tools/7', 'DELETE'],
    ])
    expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({ url: tool.url })
  })

  it('traduce el rechazo de una URL no admitida', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ code: 'INVALID_TOOL_URL', message: 'Solo se admiten enlaces de GitHub, Figma o Trello' }), { status: 400 }),
    ))

    await expect(new HttpProjectToolsService().link('4', 'https://gitlab.com/equipo/repo'))
      .rejects.toMatchObject({ code: 'INVALID_URL' })
  })
})
