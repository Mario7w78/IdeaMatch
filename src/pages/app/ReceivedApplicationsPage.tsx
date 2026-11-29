import { ArrowLeft, Check, Clock, Inbox, MapPin, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { initialsOf, timeAgo } from '../../lib/format'
import { ApiError } from '../../services/http/apiClient'
import { receivedApplicationsService, type ReceivedApplications } from '../../services/applications/receivedApplications'
import { projectsService } from '../../services/projects'

/** [HU25][HU26][HU27] Candidaturas recibidas, agrupables por rol y protegidas por el backend. */
export function ReceivedApplicationsPage() {
  const { id = '' } = useParams()
  const [data, setData] = useState<ReceivedApplications | null>(null)
  const [projectName, setProjectName] = useState('')
  const [roleId, setRoleId] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)

  async function decide(applicationId: string, action: 'accept' | 'reject') {
    if (!window.confirm(action === 'accept' ? '¿Aceptar a este candidato?' : '¿Rechazar a este candidato?')) return
    setBusyId(applicationId)
    setNotice('')
    try {
      await receivedApplicationsService[action](applicationId)
      setNotice(action === 'accept' ? 'Candidato aceptado e incorporado al equipo.' : 'Postulación rechazada.')
      setRevision((value) => value + 1)
    } catch (reason) {
      if (reason instanceof ApiError && reason.code === 'NO_VACANCIES') setError('No quedan vacantes disponibles para este rol. Aumente el cupo si desea aceptarlo')
      else if (reason instanceof ApiError && reason.code === 'NOT_PENDING') setError('La postulación ya no está en estado pendiente')
      else setError(reason instanceof Error ? reason.message : 'No se pudo procesar la postulación.')
    } finally {
      setBusyId('')
    }
  }

  useEffect(() => {
    let active = true
    projectsService
      .getProject(id)
      .then((p) => active && p && setProjectName(p.title))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    let active = true
    receivedApplicationsService
      .list(id, roleId || undefined)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((reason: unknown) => {
        if (!active) return
        setError(
          reason instanceof ApiError && reason.status === 403
            ? 'No tiene permisos para ver estas postulaciones'
            : reason instanceof Error
              ? reason.message
              : 'No se pudieron cargar las postulaciones.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, roleId, revision])

  const selectRole = (next: string) => {
    setError('')
    setLoading(true)
    setRoleId(next)
  }

  return (
    <section>
      <Link to="/app/mis-proyectos" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
        <ArrowLeft size={16} aria-hidden="true" /> Volver a mis proyectos
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          {projectName && <p className="text-xs font-semibold tracking-[0.15em] text-brand-700 uppercase">{projectName}</p>}
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Postulaciones recibidas</h1>
          <p className="mt-2 text-muted">Revisa los perfiles y notas de quienes quieren unirse al equipo.</p>
        </div>
        {data && (
          <p className="text-sm text-muted">
            <strong className="text-ink">{data.total}</strong> pendientes · <strong className="text-ink">{data.vacancies}</strong> vacantes libres
          </p>
        )}
      </div>

      <div className="mt-6 space-y-4">
        {error && <Alert tone="error">{error}</Alert>}
        {notice && <Alert tone="success">{notice}</Alert>}
      </div>

      {loading ? (
        <p role="status" className="mt-6 text-muted">
          Cargando postulaciones…
        </p>
      ) : (
        data && (
          <>
            <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filtrar por rol">
              <Button size="sm" variant={roleId ? 'secondary' : 'primary'} aria-pressed={!roleId} onClick={() => selectRole('')}>
                Todos ({data.total})
              </Button>
              {data.roleCounts.map((role) => (
                <Button
                  key={role.roleId}
                  size="sm"
                  variant={roleId === role.roleId ? 'primary' : 'secondary'}
                  aria-pressed={roleId === role.roleId}
                  onClick={() => selectRole(role.roleId)}
                >
                  {role.name} ({role.count})
                </Button>
              ))}
            </div>

            {data.items.length === 0 ? (
              <div className="mt-6 flex flex-col items-center rounded-3xl border border-line bg-white px-6 py-14 text-center">
                <span className="grid size-14 place-items-center rounded-2xl bg-brand-100 text-brand-700">
                  <Inbox size={26} aria-hidden="true" />
                </span>
                <p className="mt-4 font-semibold">Aún no hay postulaciones pendientes</p>
                <p className="mt-1 text-sm text-muted">Te avisaremos en la campana cuando alguien postule.</p>
              </div>
            ) : (
              <ul className="mt-6 grid gap-5 xl:grid-cols-2">
                {data.items.map((item) => {
                  const a = item.applicant
                  return (
                    <li key={item.id} className="flex flex-col rounded-3xl border border-line bg-white p-6 shadow-card">
                      <div className="flex items-start gap-4">
                        {a?.photoUrl ? (
                          <img src={a.photoUrl} alt="" className="size-14 shrink-0 rounded-2xl object-cover" />
                        ) : (
                          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-100 font-bold text-brand-700">
                            {a?.initials ?? initialsOf(a?.name ?? '')}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-bold">{a?.name}</h2>
                            {item.isNew && <Badge tone="brand">Nueva</Badge>}
                          </div>
                          <p className="text-sm text-muted">{a?.headline || item.role}</p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                            {a?.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin size={13} aria-hidden="true" /> {a.location}
                              </span>
                            )}
                            {a?.hoursPerWeek ? (
                              <span className="inline-flex items-center gap-1">
                                <Clock size={13} aria-hidden="true" /> {a.hoursPerWeek} h / semana
                              </span>
                            ) : null}
                            <span>Postuló {timeAgo(item.createdAt)}</span>
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-success-50 px-3 py-1 text-xs font-semibold text-success-600">
                          {item.matchPercent}% afinidad
                        </span>
                      </div>

                      <p className="mt-5 text-xs font-semibold tracking-wide text-muted uppercase">Postula a {item.role}</p>
                      <blockquote className="mt-2 rounded-2xl bg-surface px-4 py-3 text-sm leading-relaxed text-ink-soft">“{item.note}”</blockquote>

                      {a && a.skills.length > 0 && (
                        <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Habilidades del candidato">
                          {a.skills.map((skill) => (
                            <li
                              key={skill.name}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
                                skill.matches ? 'border-brand-200 bg-brand-50 text-brand-800' : 'border-line bg-white text-ink-soft'
                              }`}
                            >
                              {skill.matches && <Check size={12} aria-hidden="true" />}
                              {skill.name}
                              {skill.matches && <span className="sr-only"> (la pide el rol)</span>}
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="flex-1" />
                      <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-line pt-5">
                        <Button
                          size="sm"
                          loading={busyId === item.id}
                          disabled={Boolean(busyId)}
                          iconLeft={<Check size={16} aria-hidden="true" />}
                          onClick={() => void decide(item.id, 'accept')}
                        >
                          Aceptar candidato
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={Boolean(busyId)}
                          iconLeft={<X size={16} aria-hidden="true" />}
                          onClick={() => void decide(item.id, 'reject')}
                        >
                          Rechazar candidato
                        </Button>
                        {a && (
                          <Link to={`/app/perfil/${a.id}`} className="ml-auto text-sm font-semibold text-brand-700 hover:underline">
                            Ver perfil público
                          </Link>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )
      )}
    </section>
  )
}
