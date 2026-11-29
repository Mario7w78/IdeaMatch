import { applicationService } from '../applications/mockApplicationService'
import { projectsService } from '../projects/mockProjectsService'
import { reportsService } from '../reports/mockReportsService'
import type { AdminMetrics, AdminService } from './types'

/** Indicadores calculados con los datos simulados (localStorage). */
export class MockAdminService implements AdminService {
  async getMetrics(): Promise<AdminMetrics> {
    const [open, pending, projects] = await Promise.all([
      projectsService.listOpenProjects({ pageSize: 100 }),
      reportsService.listReports('pending'),
      applicationService.getAvailableProjects(),
    ])
    const vacancies = projects.reduce((t, p) => t + p.roles.reduce((a, r) => a + r.vacancies, 0), 0)
    return {
      users: { value: 120 + open.total * 3, changeThisMonth: 14 },
      activeProjects: { value: open.total, changeThisMonth: Math.min(open.total, 3) },
      acceptanceRate: { value: vacancies ? Math.round((open.total / (open.total + vacancies)) * 1000) / 10 : 0, changeThisMonth: null },
      openReports: { value: pending.length, changeThisMonth: pending.length },
      updatedAt: new Date().toISOString(),
      stale: false,
    }
  }
}
