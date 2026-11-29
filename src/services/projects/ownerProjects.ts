import { apiRequest } from '../http/apiClient'

/** Proyecto del creador tal como lo devuelve `GET /me/projects`. */
export interface OwnerProject {
  id: string
  name: string
  summary?: string | null
  /** `borrador` | `abierto` | `en_curso` | `pausado` | `cerrado` | `cancelado` | `suspendido` */
  status: string
  category?: string | { name: string } | null
  rolesCovered?: number
  rolesPending?: number
  vacancies?: number
  vacanciesAvailable?: number
  pendingApplications?: number
  createdAt?: string
  updatedAt?: string
}

/** HU25-FE: IDs reales del creador, independientes del catálogo mock. */
export const ownerProjectsService = {
  list: () => apiRequest<OwnerProject[]>('/me/projects'),
}
