import { ArrowDownRight, ArrowUpRight, Flag, FolderOpen, LoaderCircle, Percent, Users, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Alert } from '../../components/ui/Alert'
import { Badge, type BadgeTone } from '../../components/ui/Badge'
import { ButtonLink } from '../../components/ui/Button'
import { adminService, type AdminMetrics, type MetricValue } from '../../services/admin'
import { categoriesService, type Category } from '../../services/categories'
import { REPORT_CAUSE_LABELS, reportsService, type Report, type ReportCause } from '../../services/reports'

interface Data {
  metrics: AdminMetrics
  categories: Category[]
  reports: Report[]
}

const formatTime = (iso: string) => new Date(iso).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function Kpi({ icon: Icon, label, metric, suffix = '', changeLabel }: { icon: LucideIcon; label: string; metric: MetricValue; suffix?: string; changeLabel: string }) {
  const change = metric.changeThisMonth
  const up = change !== null && change >= 0
  return (
    <li className="rounded-2xl border border-line bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        <span className="grid size-9 place-items-center rounded-xl bg-brand-100 text-brand-700">
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums">
        {metric.value.toLocaleString('es')}
        {suffix}
      </p>
      <p className="mt-2 flex items-center gap-1 text-xs text-muted">
        {change === null ? (
          'Sin datos del mes anterior'
        ) : (
          <>
            <span className={`inline-flex items-center font-semibold ${up ? 'text-success-600' : 'text-danger-600'}`}>
              {up ? <ArrowUpRight size={14} aria-hidden="true" /> : <ArrowDownRight size={14} aria-hidden="true" />}
              {up && change > 0 ? '+' : ''}
              {change.toLocaleString('es')}
              {suffix ? ' pts' : ''}
            </span>
            {changeLabel}
          </>
        )}
      </p>
    </li>
  )
}

/** Barras horizontales de una sola serie con el valor como etiqueta directa. */
function BarList({ title, caption, rows, unit }: { title: string; caption: string; rows: { label: string; value: number }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <section className="rounded-3xl border border-line bg-white p-6 shadow-card">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 text-sm text-muted">{caption}</p>
      {rows.length === 0 ? (
        <p className="mt-6 text-sm text-muted">Todavía no hay datos.</p>
      ) : (
        <table className="mt-5 w-full border-separate border-spacing-y-2 text-sm">
          <caption className="sr-only">{title}</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">Categoría</th>
              <th scope="col">{unit}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="group" title={`${r.label}: ${r.value} ${unit}`}>
                <th scope="row" className="w-32 pr-3 text-left font-medium text-ink-soft sm:w-40">
                  {r.label}
                </th>
                <td>
                  <div className="flex items-center gap-3">
                    <div className="h-6 flex-1 rounded-r-md bg-surface">
                      <div
                        className="h-full rounded-r-[4px] bg-brand-600 transition-colors group-hover:bg-brand-700"
                        style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value > 0 ? 4 : 0 }}
                      />
                    </div>
                    <span className="w-8 text-right font-semibold tabular-nums text-ink">{r.value}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}

const SEVERITY: Record<ReportCause, { label: string; tone: BadgeTone }> = {
  propiedad_intelectual: { label: 'Alta', tone: 'danger' },
  contenido_enganoso: { label: 'Media', tone: 'warning' },
  spam: { label: 'Baja', tone: 'neutral' },
  otro: { label: 'Baja', tone: 'neutral' },
}

/** [HU40] Panel de control del administrador: indicadores de la plataforma y moderación pendiente. */
export function AdminDashboardPage() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([adminService.getMetrics(), categoriesService.getCategories(), reportsService.listReports()])
      .then(([metrics, categories, reports]) => active && setData({ metrics, categories, reports }))
      .catch(() => active && setError('No se pudieron cargar los indicadores. Intenta de nuevo en unos minutos.'))
    return () => {
      active = false
    }
  }, [])

  if (error) return <Alert tone="error">{error}</Alert>
  if (!data) {
    return (
      <div role="status" className="grid place-items-center py-24 text-muted">
        <LoaderCircle className="animate-spin" aria-label="Cargando indicadores" />
      </div>
    )
  }

  const { metrics, categories, reports } = data
  const byCategory = categories
    .filter((c) => c.active)
    .map((c) => ({ label: c.name, value: c.projectsCount }))
    .sort((a, b) => b.value - a.value)
  const causes = Object.keys(REPORT_CAUSE_LABELS) as ReportCause[]
  const byCause = causes
    .map((c) => ({ label: REPORT_CAUSE_LABELS[c], value: reports.filter((r) => r.cause === c).length }))
    .sort((a, b) => b.value - a.value)
  const pending = reports.filter((r) => r.status === 'pending').slice(0, 4)

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.15em] text-brand-700 uppercase">Administración</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Panel de control</h1>
          <p className="mt-2 text-sm text-muted">
            Actualizado {formatTime(metrics.updatedAt)}
            {metrics.stale && ' · mostrando el último cálculo disponible'}
          </p>
        </div>
        <ButtonLink to="/admin/reports" variant="secondary" iconLeft={<Flag size={18} aria-hidden="true" />}>
          Ir a moderación
        </ButtonLink>
      </div>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores">
        <Kpi icon={Users} label="Usuarios registrados" metric={metrics.users} changeLabel="nuevos este mes" />
        <Kpi icon={FolderOpen} label="Proyectos activos" metric={metrics.activeProjects} changeLabel="publicados este mes" />
        <Kpi icon={Percent} label="Tasa de aceptación" metric={metrics.acceptanceRate} suffix="%" changeLabel="vs. mes anterior" />
        <Kpi icon={Flag} label="Reportes sin resolver" metric={metrics.openReports} changeLabel="recibidos este mes" />
      </ul>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <BarList title="Proyectos por categoría" caption="Proyectos publicados en cada categoría activa." rows={byCategory} unit="proyectos" />
        <BarList title="Reportes por motivo" caption="Todos los reportes recibidos, por la causa indicada." rows={byCause} unit="reportes" />
      </div>

      <section className="mt-6 rounded-3xl border border-line bg-white p-6 shadow-card">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-bold">Reportes pendientes</h2>
          <Link to="/admin/reports" className="text-sm font-semibold text-brand-700 hover:underline">
            Ver todos
          </Link>
        </div>
        {pending.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No hay reportes pendientes. ¡Todo en orden!</p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {pending.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{r.projectTitle}</p>
                  <p className="truncate text-sm text-muted">
                    {REPORT_CAUSE_LABELS[r.cause]} · reportado por {r.reporterName} · {formatTime(r.createdAt)}
                  </p>
                </div>
                <Badge tone={SEVERITY[r.cause].tone}>Severidad {SEVERITY[r.cause].label.toLowerCase()}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
