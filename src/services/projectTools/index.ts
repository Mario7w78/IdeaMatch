import { isApiEnabled } from '../http/apiClient'
import { HttpProjectToolsService } from './httpProjectToolsService'
import { MockProjectToolsService } from './mockProjectToolsService'
import type { ProjectToolsService } from './types'

export * from './types'
export { MockProjectToolsService }

/** Punto único de acceso: con `VITE_API_URL` usa el backend real; sin ella, el simulado. */
export const projectToolsService: ProjectToolsService = isApiEnabled()
  ? new HttpProjectToolsService()
  : new MockProjectToolsService()
