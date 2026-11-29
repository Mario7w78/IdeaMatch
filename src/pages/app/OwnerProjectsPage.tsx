import { FolderPlus, Inbox, LoaderCircle, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Badge, type BadgeTone } from '../../components/ui/Badge'
import { ButtonLink } from '../../components/ui/Button'
import { timeAgo } from '../../lib/format'
import { isApiEnabled } from '../../services/http/apiClient'
import { ownerProjectsService, type OwnerProject } from '../../services/projects/ownerProjects'

const STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  borrador: { label: 'Borrador', tone: 'neutral' },
  abierto: { label: 'Abierto', tone: 'success' },
  en_curso: { label: 'En curso', tone: 'brand' },
  pausado: { label: 'Pausado', tone: 'warning' },
  cerrado: { label: 'Cerrado', tone: 'neutral' },
  cancelado: { label: 'Cancelado', tone: 'danger' },
  suspendido: { label: 'Suspendido', tone: 'danger' },
}

const categoryOf = (p: OwnerProject) => (typeof p.category === 'string' ? p.category : p.category?.name) ?? 'Sin categoría'

/** [HU13][HU14][HU25] Panel del creador: estado, cobertura de roles y postulaciones pendientes. */
export function OwnerProjectsPage() {
  const [projects, setProjects] = useState<OwnerProject[]>([])
  const [loading, setLoading] = useState(isApiEnabled())
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isApiEnabled()) return
    let active = true
    ownerProjectsService
      .list()
      .then((items) => active && setProjects(items))
      .catch((reason: unknown) => active && setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los proyectos.'))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  const pending = projects.reduce((t, p) => t + (p.pendingApplications ?? 0), 0)
  const free = projects.reduce((t, p) => t + (p.vacanciesAvailable ?? 0), 0)
  const active = projects.filter((p) => p.status === 'abierto' || p.status === 'en_curso').length

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.15em] text-brand-700 uppercase">Gestión</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Mis proyectos</h1>
          <p className="mt-2 text-muted">Revisa el estado de tus ideas, los roles cubiertos y las postulaciones por resolver.</p>
        </div>
        <ButtonLink to="/app/publicar" iconLeft={<FolderPlus size={18} aria-hidden="true" />}>
          Publicar otra idea
        </ButtonLink>
      </div>

      <div className="mt-6 space-y-4">
        {!isApiEnabled() && <Alert tone="error">Configura VITE_API_URL para consultar tus proyectos del backend.</Alert>}
        {error && <Alert tone="error">{error}</Alert>}
      </div>

      {loading ? (
        <div role="status" className="grid place-items-center py-24 text-muted">
          <LoaderCircle className="animate-spin" aria-label="Cargando proyectos" />
        </div>
      ) : (
        !error &&
        isApiEnabled() &&
        (projects.length === 0 ? (
          <div className="mt-6 flex flex-col items-center rounded-3xl border border-line bg-white px-6 py-16 text-center">
            <span className="grid size-16 place-items-center rounded-2xl bg-brand-100 text-brand-700">
              <FolderPlus size={28} aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-xl font-bold">Todavía no publicas ninguna idea</h2>
            <p className="mt-2 max-w-md text-muted">Publica tu primera idea y empieza a recibir postulaciones de la comunidad.</p>
            <ButtonLink to="/app/publicar" className="mt-6">
              Publicar una idea
            </ButtonLink>
          </div>
        ) : (
          <>
            <dl className="mt-6 grid grid-cols-3 gap-3 sm:gap-4">
              {[
                ['Proyectos activos', active],
                ['Postulaciones por revisar', pending],
                ['Vacantes libres', free],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                  <dt className="text-xs text-muted sm:text-sm">{label}</dt>
                  <dd className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">{value}</dd>
                </div>
              ))}
            </dl>

            <ul className="mt-6 grid gap-5 lg:grid-cols-2">
              {projects.map((p) => {
                const status = STATUS[p.status] ?? { label: p.status, tone: 'neutral' as BadgeTone }
                const total = p.vacancies ?? 0
                const filled = total - (p.vacanciesAvailable ?? 0)
                const pct = total ? Math.round((filled / total) * 100) : 0
                return (
                  <li key={p.id} className="flex flex-col rounded-3xl border border-line bg-white p-6 shadow-card">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={status.tone}>{status.label}</Badge>
                      <span className="text-xs text-muted">{categoryOf(p)}</span>
                      {p.updatedAt && <span className="ml-auto text-xs text-subtle">Actualizado {timeAgo(p.updatedAt)}</span>}
                    </div>
                    <h2 className="mt-3 text-xl font-bold">
                      <Link to={`/app/proyecto/${p.id}`} className="hover:text-brand-700 hover:underline">
                        {p.name}
                      </Link>
                    </h2>
                    {p.summary && <p className="mt-1 line-clamp-2 text-sm text-muted">{p.summary}</p>}

                    <div className="mt-5">
                      <div className="flex justify-between text-xs text-muted">
                        <span>Equipo formado</span>
                        <span className="font-semibold text-ink tabular-nums">
                          {filled} de {total} vacantes cubiertas
                        </span>
                      </div>
                      <div
                        className="mt-2 h-2 rounded-full bg-surface"
                        role="progressbar"
                        aria-valuenow={pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`Vacantes cubiertas en ${p.name}`}
                      >
                        <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-2 text-xs text-muted">
                        {p.rolesCovered ?? 0} {p.rolesCovered === 1 ? 'rol cubierto' : 'roles cubiertos'} · {p.rolesPending ?? 0}{' '}
                        {p.rolesPending === 1 ? 'rol pendiente' : 'roles pendientes'}
                      </p>
                    </div>

                    <div className="flex-1" />
                    <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
                      <ButtonLink
                        to={`/app/proyecto/${p.id}/postulaciones`}
                        size="sm"
                        variant={p.pendingApplications ? 'primary' : 'secondary'}
                        iconLeft={<Inbox size={16} aria-hidden="true" />}
                      >
                        Postulaciones{p.pendingApplications ? ` (${p.pendingApplications})` : ''}
                      </ButtonLink>
                      <ButtonLink to={`/app/proyecto/${p.id}/equipo`} size="sm" variant="secondary" iconLeft={<Users size={16} aria-hidden="true" />}>
                        Equipo
                      </ButtonLink>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        ))
      )}
    </section>
  )
}
