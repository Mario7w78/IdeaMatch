import { ApiError, apiRequest } from '../http/apiClient'
import {
  MODALITY_LABELS,
  ProjectsError,
  type CategoryOption,
  type ListProjectsQuery,
  type NewProjectInput,
  type Project,
  type ProjectModality,
  type ProjectStatus,
  type ProjectsPage,
  type ProjectsService,
} from './types'

// ---------------------------------------------------------------------------
// [HU11][HU12][HU14][HU16][HU17] Proyectos contra el backend real
// (GET /projects, GET /projects/:id, POST /projects, roles, publish y status).
// ---------------------------------------------------------------------------

type Id = string | number
interface Named { id: Id; name: string }

interface ApiCard {
  id: Id
  name: string
  summary: string | null
  category: Named | null
  modality: string | null
  status: string
  publishedAt: string | null
  skills: Named[]
  vacanciesAvailable: number
  membersCount: number
  memberInitials: string[]
}

interface ApiRole {
  id: Id
  name: string
  vacanciesAvailable: number
  skills: Named[]
}

interface ApiDetail extends ApiCard {
  description: string | null
  createdAt: string
  creator: { id: Id; name: string }
  roles: ApiRole[]
  members: { userId: Id; name: string; role: string }[]
}

const STATUS_FROM_API: Record<string, ProjectStatus> = {
  abierto: 'OPEN',
  en_curso: 'IN_PROGRESS',
  pausado: 'PAUSED',
  cerrado: 'CLOSED',
  cancelado: 'CANCELLED',
  suspendido: 'CANCELLED',
}
const STATUS_TO_API: Partial<Record<ProjectStatus, string>> = {
  OPEN: 'abierto',
  IN_PROGRESS: 'en_curso',
  PAUSED: 'pausado',
  CLOSED: 'cerrado',
}
const MODALITY_TO_API: Record<ProjectModality, string> = { remote: 'remoto', onsite: 'presencial', hybrid: 'hibrido' }
const MODALITY_FROM_API: Record<string, ProjectModality> = { remoto: 'remote', presencial: 'onsite', hibrido: 'hybrid' }

const categoryName = (c: Named | null) => c?.name ?? 'Sin categoría'
const tagsFor = (c: ApiCard) => {
  const m = c.modality ? MODALITY_FROM_API[c.modality] : undefined
  return [categoryName(c.category), ...(m ? [MODALITY_LABELS[m]] : [])]
}

/** La tarjeta no trae roles: se resume en uno con las habilidades y vacantes del proyecto. */
function fromCard(c: ApiCard): Project {
  const id = String(c.id)
  return {
    id,
    title: c.name,
    category: categoryName(c.category),
    summary: c.summary ?? '',
    status: STATUS_FROM_API[c.status] ?? 'OPEN',
    roles: [{ id: `${id}-all`, projectId: id, roleName: '', skills: c.skills.map((s) => s.name), vacancies: c.vacanciesAvailable }],
    description: '',
    goals: [],
    tags: tagsFor(c),
    creatorId: '',
    creatorName: c.memberInitials[0]?.split('').join(' ') ?? '',
    creatorBio: '',
    createdAt: c.publishedAt ?? new Date(0).toISOString(),
    // Las iniciales separadas ("D R") se vuelven a mostrar como "DR" en los avatares
    members: Array.from({ length: Math.max(0, c.membersCount - 1) }, (_, i) => ({
      userId: `m${i}`,
      name: c.memberInitials[i + 1]?.split('').join(' ') ?? '·',
      roleName: '',
    })),
  }
}

function fromDetail(d: ApiDetail): Project {
  const id = String(d.id)
  return {
    ...fromCard(d),
    roles: d.roles.map((r) => ({
      id: String(r.id),
      projectId: id,
      roleName: r.name,
      skills: r.skills.map((s) => s.name),
      vacancies: r.vacanciesAvailable,
    })),
    description: d.description ?? d.summary ?? '',
    creatorId: String(d.creator.id),
    creatorName: d.creator.name,
    createdAt: d.publishedAt ?? d.createdAt,
    members: d.members.map((m) => ({ userId: String(m.userId), name: m.name, roleName: m.role })),
  }
}

function toProjectsError(err: unknown): never {
  if (err instanceof ApiError) {
    if (err.status === 404) throw new ProjectsError('PROJECT_NOT_FOUND', 'El proyecto no existe o fue eliminado')
    if (err.status === 403) throw new ProjectsError('FORBIDDEN', 'No posee permisos para editar este proyecto')
    if (err.code === 'INVALID_TRANSITION') throw new ProjectsError('INVALID_TRANSITION', 'Transición de estado no válida')
    if (err.status === 400 || err.status === 409) throw new ProjectsError('VALIDATION', err.message)
  }
  throw err
}

let skillsCache: Promise<Named[]> | null = null
const skillCatalog = () => {
  skillsCache ??= apiRequest<Named[]>('/skills').catch((e: unknown) => {
    skillsCache = null
    throw e
  })
  return skillsCache
}

export class HttpProjectsService implements ProjectsService {
  async listOpenProjects(query: ListProjectsQuery = {}): Promise<ProjectsPage> {
    const pageSize = query.pageSize ?? 10
    const page = Math.max(1, query.page ?? 1)
    const res = await apiRequest<{ items: ApiCard[]; total: number }>('/projects', { query: { page, limit: pageSize } })
    return {
      items: res.items.map(fromCard),
      total: res.total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(res.total / pageSize)),
    }
  }

  async getProject(projectId: string): Promise<Project | null> {
    try {
      const d = await apiRequest<ApiDetail>(`/projects/${encodeURIComponent(projectId)}`)
      return fromDetail(d)
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return null
      throw err
    }
  }

  async changeStatus(projectId: string, _ownerId: string, next: ProjectStatus): Promise<Project> {
    const status = STATUS_TO_API[next]
    if (!status) throw new ProjectsError('INVALID_TRANSITION', 'Transición de estado no válida')
    try {
      await apiRequest(`/projects/${encodeURIComponent(projectId)}/status`, { method: 'PATCH', body: { status } })
    } catch (err) {
      toProjectsError(err)
    }
    const updated = await this.getProject(projectId)
    if (!updated) throw new ProjectsError('PROJECT_NOT_FOUND', 'El proyecto no existe o fue eliminado')
    return updated
  }

  async createProject(_owner: { id: string; name: string }, input: NewProjectInput): Promise<Project> {
    try {
      const skills = await skillCatalog()
      const idsFor = (names: string[]) => skills.filter((s) => names.includes(s.name)).map((s) => String(s.id))
      const { project } = await apiRequest<{ project: { id: Id } }>('/projects', {
        method: 'POST',
        body: {
          name: input.title.trim(),
          summary: input.summary.trim(),
          description: input.description.trim(),
          categoryId: input.categoryId,
          modality: MODALITY_TO_API[input.modality],
        },
      })
      const id = encodeURIComponent(String(project.id))
      for (const r of input.roles) {
        await apiRequest(`/projects/${id}/roles`, {
          method: 'POST',
          body: {
            name: r.name.trim(),
            vacancies: r.vacancies,
            dedication: r.dedication,
            skillIds: idsFor(r.skills),
            description: r.description?.trim() || null,
          },
        })
      }
      await apiRequest(`/projects/${id}/publish`, { method: 'POST' })
      const created = await this.getProject(String(project.id))
      if (!created) throw new ProjectsError('PROJECT_NOT_FOUND', 'No se pudo cargar el proyecto publicado')
      return created
    } catch (err) {
      return toProjectsError(err)
    }
  }

  async listCategories(): Promise<CategoryOption[]> {
    const list = await apiRequest<Named[]>('/categories', { auth: false })
    return list.map((c) => ({ id: String(c.id), name: c.name }))
  }

  async listSkills(): Promise<string[]> {
    return (await skillCatalog()).map((s) => s.name)
  }
}
