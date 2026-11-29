import { isApiEnabled } from '../http/apiClient'
import { HttpProjectsService } from './httpProjectsService'
import { projectsService as mockProjectsService } from './mockProjectsService'
import type { ProjectsService } from './types'

export * from './types'
export { MockProjectsService, DEFAULT_PAGE_SIZE } from './mockProjectsService'
export { HttpProjectsService }

/** Punto único de acceso: con `VITE_API_URL` usa el backend real; sin ella, el simulado. */
export const projectsService: ProjectsService = isApiEnabled() ? new HttpProjectsService() : mockProjectsService
