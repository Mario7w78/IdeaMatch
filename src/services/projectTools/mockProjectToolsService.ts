import {
  ProjectToolsError,
  TOOL_URL_ERROR,
  parseToolUrl,
  type LinkedTool,
  type ProjectToolsService,
} from './types'

const STORAGE_KEY = 'ideamatch_mock_project_tools_v1'

/** Implementación simulada (localStorage). No genera webhooks: eso lo hace el backend. */
export class MockProjectToolsService implements ProjectToolsService {
  private load(): Record<string, LinkedTool[]> {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, LinkedTool[]>
    } catch {
      return {}
    }
  }

  private save(data: Record<string, LinkedTool[]>) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  }

  async list(projectId: string): Promise<LinkedTool[]> {
    return this.load()[projectId] ?? []
  }

  async link(projectId: string, value: string): Promise<LinkedTool> {
    const parsed = parseToolUrl(value)
    if (!parsed) throw new ProjectToolsError('INVALID_URL', TOOL_URL_ERROR)
    const data = this.load()
    if (Object.values(data).some((list) => list.some((t) => t.url === parsed.url))) {
      throw new ProjectToolsError('ALREADY_LINKED', 'Ese enlace ya está vinculado a un proyecto')
    }
    const tool: LinkedTool = { id: crypto.randomUUID(), ...parsed, linkedAt: new Date().toISOString() }
    data[projectId] = [...(data[projectId] ?? []), tool]
    this.save(data)
    return tool
  }

  async unlink(projectId: string, toolId: string): Promise<void> {
    const data = this.load()
    data[projectId] = (data[projectId] ?? []).filter((t) => t.id !== toolId)
    this.save(data)
  }
}
