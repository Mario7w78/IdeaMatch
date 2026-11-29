import { ExternalLink, GitMerge } from 'lucide-react'
import { useEffect, useState } from 'react'
import { contributionsService, EXTERNAL_TOOL_LABELS, type Contribution } from '../../services/contributions'
import { TOOL_ICONS } from '../projects/toolIcons'

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })

/** [HU41] Contribuciones externas del perfil: solo las que el creador validó. */
export function ProfileContributions({ userId }: { userId: string }) {
  const [items, setItems] = useState<Contribution[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    contributionsService
      .listValidatedForUser(userId)
      .then((list) => active && setItems(list))
      .catch(() => active && setFailed(true))
    return () => {
      active = false
    }
  }, [userId])

  return (
    <section className="border-t border-line pt-6" aria-labelledby="profile-contributions-title">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="profile-contributions-title" className="text-lg font-bold">
          Contribuciones validadas
        </h2>
        {items && items.length > 0 && <span className="text-xs text-muted">{items.length} en total</span>}
      </div>
      {failed ? (
        <p role="alert" className="mt-4 text-sm text-danger-600">
          No se pudieron cargar las contribuciones. Recarga la página para intentarlo de nuevo.
        </p>
      ) : items === null ? (
        <p role="status" className="mt-4 text-sm text-muted">
          Cargando contribuciones…
        </p>
      ) : items.length === 0 ? (
        <p className="mt-4 flex items-center gap-3 rounded-2xl bg-surface px-4 py-4 text-sm text-muted">
          <GitMerge size={18} aria-hidden="true" /> Todavía no hay contribuciones validadas.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {items.map((c) => {
            const Icon = TOOL_ICONS[c.tool]
            return (
              <li key={c.id} className="flex items-start gap-4 py-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  {c.url ? (
                    <a href={c.url} target="_blank" rel="noopener noreferrer" className="font-semibold hover:text-brand-700 hover:underline">
                      {c.summary} <ExternalLink size={13} className="inline" aria-hidden="true" />
                    </a>
                  ) : (
                    <p className="font-semibold">{c.summary}</p>
                  )}
                  <p className="text-sm text-muted">
                    {c.projectTitle} · {EXTERNAL_TOOL_LABELS[c.tool]} · {formatDate(c.receivedAt)}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
