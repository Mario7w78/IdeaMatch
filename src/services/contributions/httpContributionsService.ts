import { ApiError, apiRequest } from '../http/apiClient'
import {
  ContributionsError,
  type Contribution,
  type ContributionStatus,
  type ContributionsService,
  type ExternalTool,
} from './types'

// ---------------------------------------------------------------------------
// [HU41][HU43] Contribuciones externas contra el backend real.
// ---------------------------------------------------------------------------

type Id = string | number
type ApiStatus = 'pendiente' | 'validada' | 'rechazada' | 'no_asociada'

interface ApiContribution {
  id: Id
  project: { id: Id; name: string }
  creatorId: Id
  tool: ExternalTool
  summary: string
  url: string | null
  actorEmail: string | null
  actorName: string | null
  collaborator: { id: Id; name: string } | null
  status: ApiStatus
  receivedAt: string
  reviewedAt: string | null
}

const FROM_API: Record<ApiStatus, ContributionStatus> = {
  pendiente: 'pending',
  validada: 'validated',
  rechazada: 'rejected',
  no_asociada: 'unassociated',
}
const TO_API: Record<ContributionStatus, ApiStatus> = {
  pending: 'pendiente',
  validated: 'validada',
  rejected: 'rechazada',
  unassociated: 'no_asociada',
}

const toContribution = (c: ApiContribution): Contribution => ({
  id: String(c.id),
  projectId: String(c.project.id),
  projectTitle: c.project.name,
  creatorId: String(c.creatorId),
  tool: c.tool,
  summary: c.summary,
  url: c.url ?? undefined,
  actorEmail: c.actorEmail ?? '',
  actorName: c.actorName ?? undefined,
  collaboratorId: c.collaborator ? String(c.collaborator.id) : undefined,
  collaboratorName: c.collaborator?.name,
  status: FROM_API[c.status],
  receivedAt: c.receivedAt,
  reviewedAt: c.reviewedAt ?? undefined,
})

const ERRORS: Record<string, ContributionsError['code']> = {
  CONTRIBUTION_NOT_FOUND: 'NOT_FOUND',
  NOT_OWNER: 'FORBIDDEN',
  NOT_PENDING: 'NOT_PENDING',
  NOT_ASSOCIATED: 'NOT_ASSOCIATED',
}

async function review(id: string, action: 'validate' | 'reject'): Promise<Contribution> {
  try {
    const { contribution } = await apiRequest<{ contribution: ApiContribution }>(
      `/contributions/${encodeURIComponent(id)}/${action}`,
      { method: 'POST' },
    )
    return toContribution(contribution)
  } catch (err) {
    if (err instanceof ApiError && ERRORS[err.code]) throw new ContributionsError(ERRORS[err.code], err.message)
    throw err
  }
}

export class HttpContributionsService implements ContributionsService {
  /** El backend identifica al creador por el token. */
  async listForCreator(_creatorId: string, status?: ContributionStatus): Promise<Contribution[]> {
    const list = await apiRequest<ApiContribution[]>('/me/contributions', {
      query: { status: status && TO_API[status] },
    })
    return list.map(toContribution)
  }

  validate(contributionId: string): Promise<Contribution> {
    return review(contributionId, 'validate')
  }

  reject(contributionId: string): Promise<Contribution> {
    return review(contributionId, 'reject')
  }

  async listValidatedForUser(userId: string): Promise<Contribution[]> {
    const list = await apiRequest<ApiContribution[]>(`/users/${encodeURIComponent(userId)}/contributions`)
    return list.map(toContribution)
  }
}
