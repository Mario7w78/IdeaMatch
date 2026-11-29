import { isApiEnabled } from '../http/apiClient'
import { HttpApplicationService } from './httpApplicationService'
import { applicationService as mockApplicationService } from './mockApplicationService'
import type { ApplicationService } from './types'

export { MockApplicationService, SEED_PROJECTS, SEED_APPLICATIONS } from './mockApplicationService'
export * from './types'

/** Punto único de acceso: con `VITE_API_URL` usa el backend real; sin ella, el simulado. */
export const applicationService: ApplicationService = isApiEnabled()
  ? new HttpApplicationService()
  : mockApplicationService
