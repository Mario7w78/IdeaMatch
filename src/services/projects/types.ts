/**
 * Estados del proyecto (RF13).
 * HU14 permite elegir Abierto, En curso, Pausado y Cerrado; «Cancelado» lo
 * gestiona HU15 (cancelación / archivado).
 */
export type ProjectStatus = 'OPEN' | 'IN_PROGRESS' | 'PAUSED' | 'CLOSED' | 'CANCELLED'

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  OPEN: 'Abierto',
  IN_PROGRESS: 'En curso',
  PAUSED: 'Pausado',
  CLOSED: 'Cerrado',
  CANCELLED: 'Cancelado',
}

/** Estados que el creador puede elegir desde el selector de HU14. */
export const SELECTABLE_STATUSES: ProjectStatus[] = ['OPEN', 'IN_PROGRESS', 'PAUSED', 'CLOSED']

/**
 * Transiciones válidas. Un proyecto Cerrado solo puede reabrirse (Abierto);
 * pasar de Cerrado o Cancelado a «En curso» es una transición no válida.
 */
export const STATUS_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  OPEN: ['IN_PROGRESS', 'PAUSED', 'CLOSED'],
  IN_PROGRESS: ['PAUSED', 'CLOSED'],
  PAUSED: ['OPEN', 'IN_PROGRESS', 'CLOSED'],
  CLOSED: ['OPEN'],
  CANCELLED: [],
}

export interface ProjectRole {
  id: string
  projectId: string
  roleName: string
  skills: string[]
  vacancies: number
}

export interface ProjectMember {
  userId: string
  name: string
  roleName: string
}

export interface Project {
  id: string
  title: string
  category: string
  summary: string
  status: ProjectStatus
  roles: ProjectRole[]
  /** Descripción extensa («La idea»). */
  description: string
  /** Lo que el equipo quiere construir (3 objetivos). */
  goals: string[]
  /** Etiquetas visibles en la portada (categoría incluida). */
  tags: string[]
  creatorId: string
  creatorName: string
  creatorBio: string
  createdAt: string
  /** Integrantes aceptados, sin contar al creador. */
  members: ProjectMember[]
}

/** HU11: modalidad de trabajo del proyecto. */
export type ProjectModality = 'remote' | 'onsite' | 'hybrid'

export const MODALITY_LABELS: Record<ProjectModality, string> = {
  remote: 'Remoto',
  onsite: 'Presencial',
  hybrid: 'Híbrido',
}

/** HU12: horas por semana que pide un rol. */
export type RoleDedication = '5-10' | '10-20' | '20+'

export const DEDICATION_LABELS: Record<RoleDedication, string> = {
  '5-10': '5 a 10 h / semana',
  '10-20': '10 a 20 h / semana',
  '20+': 'Más de 20 h / semana',
}

export interface NewProjectRole {
  name: string
  vacancies: number
  dedication: RoleDedication
  skills: string[]
  description?: string
}

/** HU11 + HU12: lo que llena el asistente «Publicar una idea». */
export interface NewProjectInput {
  title: string
  summary: string
  description: string
  categoryId: string
  modality: ProjectModality
  roles: NewProjectRole[]
}

export interface CategoryOption {
  id: string
  name: string
}

export const PROJECT_LIMITS = {
  title: 60,
  summary: 140,
  descriptionMin: 40,
  description: 5000,
  roles: 8,
  vacancies: 10,
} as const

export type NewProjectErrors = Partial<Record<'title' | 'summary' | 'description' | 'categoryId' | 'modality' | 'roles', string>> & {
  roleErrors?: Record<number, Partial<Record<'name' | 'vacancies', string>>>
}

/** Validación compartida por el formulario y los servicios (HU11 criterio alterno). */
export function validateNewProject(input: NewProjectInput): NewProjectErrors {
  const errors: NewProjectErrors = {}
  const title = input.title.trim()
  if (!title) errors.title = 'Escribe el nombre de tu idea.'
  else if (title.length > PROJECT_LIMITS.title) errors.title = `Máximo ${PROJECT_LIMITS.title} caracteres.`
  const summary = input.summary.trim()
  if (!summary) errors.summary = 'Resume tu idea en una frase.'
  else if (summary.length > PROJECT_LIMITS.summary) errors.summary = `Máximo ${PROJECT_LIMITS.summary} caracteres.`
  const description = input.description.trim()
  if (description.length < PROJECT_LIMITS.descriptionMin) {
    errors.description = `Cuenta un poco más (mínimo ${PROJECT_LIMITS.descriptionMin} caracteres).`
  }
  if (!input.categoryId) errors.categoryId = 'Elige una categoría.'
  if (!input.modality) errors.modality = 'Elige la modalidad.'
  if (input.roles.length === 0) errors.roles = 'Agrega al menos un rol para formar tu equipo.'
  const roleErrors: NonNullable<NewProjectErrors['roleErrors']> = {}
  input.roles.forEach((r, i) => {
    const e: Partial<Record<'name' | 'vacancies', string>> = {}
    if (!r.name.trim()) e.name = 'Nombra el rol.'
    if (!Number.isInteger(r.vacancies) || r.vacancies < 1 || r.vacancies > PROJECT_LIMITS.vacancies) {
      e.vacancies = `Entre 1 y ${PROJECT_LIMITS.vacancies} vacantes.`
    }
    if (e.name || e.vacancies) roleErrors[i] = e
  })
  if (Object.keys(roleErrors).length) errors.roleErrors = roleErrors
  return errors
}

export const hasErrors = (e: NewProjectErrors) => Object.keys(e).length > 0

export interface ListProjectsQuery {
  page?: number
  pageSize?: number
}

export interface ProjectsPage {
  items: Project[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export type ProjectsErrorCode = 'PROJECT_NOT_FOUND' | 'FORBIDDEN' | 'INVALID_TRANSITION' | 'VALIDATION'

export class ProjectsError extends Error {
  readonly code: ProjectsErrorCode
  constructor(code: ProjectsErrorCode, message: string) {
    super(message)
    this.name = 'ProjectsError'
    this.code = code
  }
}

/**
 * Contrato del servicio de proyectos.
 * HU16 (catálogo), HU17 (detalle) y HU14 (cambio de estado). HU11–HU13 y HU18–HU20
 * (publicar, editar, buscar, filtrar, ordenar) amplían esta interfaz.
 */
export interface ProjectsService {
  /** Catálogo: solo proyectos «Abierto», más recientes primero, paginado (10 por defecto). */
  listOpenProjects(query?: ListProjectsQuery): Promise<ProjectsPage>
  getProject(projectId: string): Promise<Project | null>
  /** Solo el creador puede cambiar el estado, y solo con una transición válida. */
  changeStatus(projectId: string, ownerId: string, next: ProjectStatus): Promise<Project>
  /** HU11 + HU12: crea el proyecto con sus roles y lo publica (queda «Abierto»). */
  createProject(owner: { id: string; name: string }, input: NewProjectInput): Promise<Project>
  /** Categorías activas para el formulario de publicación. */
  listCategories(): Promise<CategoryOption[]>
  /** Habilidades del catálogo para los roles. */
  listSkills(): Promise<string[]>
}

/** Vacantes libres sumando todos los roles. */
export const openVacancies = (p: Pick<Project, 'roles'>): number =>
  p.roles.reduce((total, r) => total + Math.max(0, r.vacancies), 0)

/** Integrantes del equipo, contando al creador. */
export const teamSize = (p: Pick<Project, 'members'>): number => p.members.length + 1
