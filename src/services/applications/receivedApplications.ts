import { apiRequest } from '../http/apiClient'

export interface ApplicantCard {
  id: string
  roleId: string
  role: string
  status: string
  isNew: boolean
  matchPercent: number
  note: string
  createdAt: string
  applicant: {
    id: string
    name: string
    initials: string
    photoUrl?: string | null
    headline?: string
    location?: string
    hoursPerWeek?: number | null
    /** Habilidades del candidato; `matches` indica si las pide el rol. */
    skills: ApplicantSkill[]
    links?: Record<string, string | null>
  }
}

export interface ApplicantSkill {
  name: string
  matches: boolean
}

/** El backend envía `{ id, name, matches }`; versiones anteriores enviaban solo el nombre. */
const toSkill = (s: unknown): ApplicantSkill =>
  typeof s === 'string'
    ? { name: s, matches: false }
    : { name: String((s as { name?: unknown }).name ?? ''), matches: Boolean((s as { matches?: unknown }).matches) }

export interface ReceivedApplications {
  roleCounts: { roleId: string; name: string; count: number }[]
  total: number
  vacancies: number
  page: number
  limit: number
  items: ApplicantCard[]
}

export interface ReceivedApplicationsService {
  list(projectId: string, roleId?: string): Promise<ReceivedApplications>
  accept(applicationId: string): Promise<unknown>
  reject(applicationId: string): Promise<unknown>
}

export const receivedApplicationsService: ReceivedApplicationsService = {
  async list(projectId, roleId) {
    const data = await apiRequest<ReceivedApplications>(`/projects/${encodeURIComponent(projectId)}/applications`, {
      query: { status: 'pendiente', sort: 'match', page: 1, limit: 50, roleId },
    })
    return {
      ...data,
      items: data.items.map((item) =>
        item.applicant ? { ...item, applicant: { ...item.applicant, skills: (item.applicant.skills ?? []).map(toSkill) } } : item,
      ),
    }
  },
  accept: (id) => apiRequest(`/applications/${encodeURIComponent(id)}/accept`, { method: 'POST' }),
  reject: (id) => apiRequest(`/applications/${encodeURIComponent(id)}/reject`, { method: 'POST' }),
}
