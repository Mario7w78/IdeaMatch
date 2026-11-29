import { apiRequest } from '../http/apiClient'
import type { AdminMetrics, AdminService } from './types'

export class HttpAdminService implements AdminService {
  getMetrics(): Promise<AdminMetrics> {
    return apiRequest<AdminMetrics>('/admin/metrics')
  }
}
