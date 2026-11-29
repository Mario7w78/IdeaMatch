import { isApiEnabled } from '../http/apiClient'
import { HttpProfileService } from './httpProfileService'
import { profileService as mockProfileService } from './mockProfileService'
import type { ProfileService } from './types'

export * from './types'
export { MockProfileService, INITIAL_SKILLS_CATALOG } from './mockProfileService'

/** Punto único de acceso: con `VITE_API_URL` usa el backend real; sin ella, el simulado. */
export const profileService: ProfileService = isApiEnabled() ? new HttpProfileService() : mockProfileService
