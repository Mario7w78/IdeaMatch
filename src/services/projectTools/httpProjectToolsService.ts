import { ApiError, apiRequest } from '../http/apiClient'
import { ProjectToolsError, type LinkedTool, type ProjectToolsService } from './types'

type ApiTool = Omit<LinkedTool, 'id'> & { id: string | number }

const toTool = (t: ApiTool): LinkedTool => ({ ...t, id: String(t.id) })

const ERRORS: Record<string, ProjectToolsError['code']> = {
  INVALID_TOOL_URL: 'INVALID_URL',
  TOOL_ALREADY_LINKED: 'ALREADY_LINKED',
  NOT_OWNER: 'FORBIDDEN',
  NOT_MEMBER: 'FORBIDDEN',
  TOOL_NOT_FOUND: 'NOT_FOUND',
}

function rethrow(err: unknown): never {
  if (err instanceof ApiError && ERRORS[err.code]) throw new ProjectToolsError(ERRORS[err.code], err.message)
  throw err
}

const base = (projectId: string) => `/projects/${encodeURIComponent(projectId)}/tools`

export class HttpProjectToolsService implements ProjectToolsService {
  async list(projectId: string): Promise<LinkedTool[]> {
    try {
      const { tools } = await apiRequest<{ tools: ApiTool[] }>(base(projectId))
      return tools.map(toTool)
    } catch (err) {
      return rethrow(err)
    }
  }

  async link(projectId: string, url: string): Promise<LinkedTool> {
    try {
      const { tool } = await apiRequest<{ tool: ApiTool }>(base(projectId), { method: 'POST', body: { url: url.trim() } })
      return toTool(tool)
    } catch (err) {
      return rethrow(err)
    }
  }

  async unlink(projectId: string, toolId: string): Promise<void> {
    try {
      await apiRequest<void>(`${base(projectId)}/${encodeURIComponent(toolId)}`, { method: 'DELETE' })
    } catch (err) {
      rethrow(err)
    }
  }
}
