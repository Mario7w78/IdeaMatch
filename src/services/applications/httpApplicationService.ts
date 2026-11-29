import { ApiError, apiRequest } from '../http/apiClient'
import { projectsService } from '../projects'
import {
  ApplicationError,
  type Application,
  type ApplicationProject,
  type ApplicationService,
  type ApplicationStats,
  type ApplicationStatus,
  type CreateApplicationInput,
} from './types'

// ---------------------------------------------------------------------------
// [HU21][HU22][HU23][HU24] Postulaciones del colaborador contra el backend real.
// ---------------------------------------------------------------------------

type Id = string | number

interface ApiMyApplication {
  id: Id
  projectId: Id
  roleId: Id
  status: string
  note: string | null
  createdAt: string
  resolvedAt: string | null
  project: { id: Id; name: string; category: { name: string } | null }
  role: { id: Id; name: string }
}

interface ApiMine {
  summary: { sent: number; inReview: number; accepted: number; finished: number }
  items: ApiMyApplication[]
}

const STATUS: Record<string, ApplicationStatus> = {
  pendiente: 'PENDING',
  aceptada: 'ACCEPTED',
  rechazada: 'REJECTED',
  cancelada: 'CANCELLED',
}

const toApplication = (a: ApiMyApplication, userId: string): Application => ({
  id: String(a.id),
  userId,
  projectId: String(a.projectId),
  projectTitle: a.project.name,
  projectCategory: a.project.category?.name ?? 'Sin categoría',
  roleId: String(a.roleId),
  roleName: a.role.name,
  note: a.note ?? '',
  status: STATUS[a.status] ?? 'PENDING',
  createdAt: a.createdAt,
  updatedAt: a.resolvedAt ?? a.createdAt,
})

const ERRORS: Record<string, ApplicationError['code']> = {
  ALREADY_APPLIED: 'ALREADY_APPLIED',
  ROLE_FULL: 'NO_VACANCIES',
  NO_VACANCIES: 'NO_VACANCIES',
  PROJECT_NOT_OPEN: 'PROJECT_NOT_OPEN',
  ALREADY_PROCESSED: 'CANNOT_CANCEL_PROCESSED',
  APPLICATION_NOT_FOUND: 'APPLICATION_NOT_FOUND',
  ROLE_NOT_FOUND: 'ROLE_NOT_FOUND',
}

function rethrow(err: unknown): never {
  if (err instanceof ApiError && ERRORS[err.code]) throw new ApplicationError(ERRORS[err.code], err.message)
  throw err
}

async function mine(): Promise<ApiMine> {
  return apiRequest<ApiMine>('/me/applications', { query: { limit: 50 } })
}

export class HttpApplicationService implements ApplicationService {
  async getMyApplications(userId: string): Promise<Application[]> {
    return (await mine()).items.map((a) => toApplication(a, userId))
  }

  async getApplicationStats(): Promise<ApplicationStats> {
    const { summary } = await mine()
    return { total: summary.sent, pending: summary.inReview, accepted: summary.accepted, finalized: summary.finished }
  }

  async applyToRole(userId: string, input: CreateApplicationInput): Promise<Application> {
    try {
      const { application } = await apiRequest<{ application: Omit<ApiMyApplication, 'project' | 'role'> }>(
        `/projects/${encodeURIComponent(input.projectId)}/roles/${encodeURIComponent(input.roleId)}/applications`,
        { method: 'POST', body: { note: input.note.trim() } },
      )
      const project = await this.getProject(input.projectId)
      const role = project?.roles.find((r) => r.id === input.roleId)
      return toApplication(
        {
          ...application,
          project: { id: input.projectId, name: project?.title ?? '', category: project ? { name: project.category } : null },
          role: { id: input.roleId, name: role?.roleName ?? '' },
        },
        userId,
      )
    } catch (err) {
      return rethrow(err)
    }
  }

  async cancelApplication(userId: string, applicationId: string): Promise<Application> {
    try {
      await apiRequest(`/applications/${encodeURIComponent(applicationId)}/cancel`, { method: 'POST' })
    } catch (err) {
      rethrow(err)
    }
    const found = (await this.getMyApplications(userId)).find((a) => a.id === applicationId)
    if (!found) throw new ApplicationError('APPLICATION_NOT_FOUND', 'La postulación no existe')
    return found
  }

  async hasAppliedToProject(_userId: string, projectId: string): Promise<boolean> {
    try {
      const d = await apiRequest<{ myApplication: { status: string } | null }>(`/projects/${encodeURIComponent(projectId)}`)
      return d.myApplication !== null && d.myApplication.status !== 'cancelada'
    } catch {
      return false
    }
  }

  async getProject(projectId: string): Promise<ApplicationProject | null> {
    const p = await projectsService.getProject(projectId)
    if (!p) return null
    return { id: p.id, title: p.title, category: p.category, summary: p.summary, status: p.status, roles: p.roles }
  }

  async getAvailableProjects(): Promise<ApplicationProject[]> {
    const page = await projectsService.listOpenProjects({ pageSize: 50 })
    const details = await Promise.all(page.items.map((p) => this.getProject(p.id)))
    return details.filter((p): p is ApplicationProject => p !== null)
  }

  reset(): void {
    /* el estado vive en el backend */
  }
}
