import { isApiEnabled } from '../http/apiClient'
import { HttpContributionsService } from './httpContributionsService'
import { contributionsService as mockContributionsService } from './mockContributionsService'
import type { ContributionsService } from './types'

export * from './types'
export { MockContributionsService } from './mockContributionsService'
export { HttpContributionsService }

/** Punto único de acceso: con `VITE_API_URL` usa el backend real; sin ella, el simulado. */
export const contributionsService: ContributionsService = isApiEnabled()
  ? new HttpContributionsService()
  : mockContributionsService
