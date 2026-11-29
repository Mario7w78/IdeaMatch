import type { ExternalTool } from '../contributions/types'

export const TOOL_URL_ERROR = 'Solo se admiten enlaces de GitHub, Figma o Trello'

export interface LinkedTool {
  id: string
  tool: ExternalTool
  url: string
  linkedAt: string
  /** Datos para configurar el webhook (HU43). Solo los recibe el creador. */
  webhook?: { url: string; secret: string }
}

export type ProjectToolsErrorCode = 'INVALID_URL' | 'ALREADY_LINKED' | 'FORBIDDEN' | 'NOT_FOUND'

export class ProjectToolsError extends Error {
  readonly code: ProjectToolsErrorCode
  constructor(code: ProjectToolsErrorCode, message: string) {
    super(message)
    this.name = 'ProjectToolsError'
    this.code = code
  }
}

/** [HU42] Herramientas externas vinculadas a un proyecto. */
export interface ProjectToolsService {
  list(projectId: string): Promise<LinkedTool[]>
  link(projectId: string, url: string): Promise<LinkedTool>
  unlink(projectId: string, toolId: string): Promise<void>
}

const HOSTS: Record<string, ExternalTool> = { 'github.com': 'github', 'figma.com': 'figma', 'trello.com': 'trello' }

/** Misma regla que el backend: https, dominio exacto y con ruta. Devuelve null si no se admite. */
export function parseToolUrl(value: string): { tool: ExternalTool; url: string } | null {
  let u: URL
  try {
    u = new URL(value.trim())
  } catch {
    return null
  }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null
  const tool = HOSTS[u.hostname.replace(/^www\./, '')]
  if (!tool || u.pathname.replace(/\/+$/, '') === '') return null
  const url = u.toString().replace(/\/$/, '')
  return url.length <= 500 ? { tool, url } : null
}
