import { isApiEnabled } from '../http/apiClient'
import { HttpAdminService } from './httpAdminService'
import { MockAdminService } from './mockAdminService'
import type { AdminService } from './types'

export * from './types'
export { MockAdminService }

/** Punto único de acceso: con `VITE_API_URL` usa el backend real; sin ella, el simulado. */
export const adminService: AdminService = isApiEnabled() ? new HttpAdminService() : new MockAdminService()
