import { ExternalLink, Link2, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { EXTERNAL_TOOL_LABELS } from '../../services/contributions'
import { ProjectToolsError, projectToolsService, type LinkedTool } from '../../services/projectTools'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { TextField } from '../ui/TextField'
import { TOOL_ICONS } from './toolIcons'

const WEBHOOK_HINT: Record<LinkedTool['tool'], string> = {
  github: 'En GitHub: Settings → Webhooks. Pega la URL, elige «application/json» y usa el secreto en «Secret».',
  figma: 'Al crear el webhook de Figma, usa la URL como «endpoint» y el secreto como «passcode».',
  trello: 'Registra esta URL como «callbackURL» del webhook de Trello (ya incluye el secreto).',
}

/** [HU42] Herramientas vinculadas al proyecto. El creador las agrega, las quita y ve sus webhooks. */
export function LinkedTools({ projectId, canManage }: { projectId: string; canManage: boolean }) {
  const [tools, setTools] = useState<LinkedTool[] | null>(null)
  const [url, setUrl] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    projectToolsService
      .list(projectId)
      .then((list) => active && setTools(list))
      .catch(() => {
        if (!active) return
        setTools([])
        setError('No se pudieron cargar las herramientas. Recarga la página para intentarlo de nuevo.')
      })
    return () => {
      active = false
    }
  }, [projectId])

  async function link(e: FormEvent) {
    e.preventDefault()
    if (!url.trim()) return setFieldError('Pega el enlace de tu repositorio, diseño o tablero.')
    setBusy(true)
    setFieldError('')
    setError('')
    try {
      const tool = await projectToolsService.link(projectId, url)
      setTools((list) => [...(list ?? []), tool])
      setUrl('')
    } catch (err) {
      if (err instanceof ProjectToolsError) setFieldError(err.message)
      else setError('No se pudo vincular el enlace. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  async function unlink(tool: LinkedTool) {
    if (!window.confirm(`¿Quitar el enlace de ${EXTERNAL_TOOL_LABELS[tool.tool]}? Su webhook dejará de funcionar.`)) return
    setError('')
    try {
      await projectToolsService.unlink(projectId, tool.id)
      setTools((list) => (list ?? []).filter((t) => t.id !== tool.id))
    } catch {
      setError('No se pudo quitar el enlace. Inténtalo de nuevo.')
    }
  }

  return (
    <section className="rounded-3xl border border-line bg-white p-6 sm:p-8" aria-labelledby="linked-tools-title">
      <h2 id="linked-tools-title" className="text-xl font-bold">
        Herramientas vinculadas
      </h2>
      {error && (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      {tools === null ? (
        <p role="status" className="mt-4 text-sm text-muted">
          Cargando herramientas…
        </p>
      ) : tools.length === 0 ? (
        <p className="mt-4 flex items-center gap-3 rounded-2xl bg-surface px-4 py-4 text-sm text-muted">
          <Link2 size={18} aria-hidden="true" /> Todavía no hay herramientas vinculadas.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {tools.map((t) => {
            const Icon = TOOL_ICONS[t.tool]
            const name = EXTERNAL_TOOL_LABELS[t.tool]
            return (
              <li key={t.id} className="py-4">
                <div className="flex items-center gap-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-700">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{name}</p>
                    <a
                      href={t.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-sm text-brand-700 hover:underline"
                    >
                      <span className="truncate">{t.url.replace(/^https:\/\/(www\.)?/, '')}</span>
                      <ExternalLink size={13} className="shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                  {canManage && (
                    <Button variant="ghost" size="sm" onClick={() => void unlink(t)} aria-label={`Quitar ${name}`}>
                      <Trash2 size={16} aria-hidden="true" />
                    </Button>
                  )}
                </div>
                {canManage && t.webhook && (
                  <details className="mt-3 rounded-xl bg-surface px-4 py-3 text-sm">
                    <summary className="cursor-pointer font-semibold text-ink-soft">Configurar webhook de {name}</summary>
                    <p className="mt-2 text-muted">{WEBHOOK_HINT[t.tool]}</p>
                    <dl className="mt-3 space-y-2">
                      <div>
                        <dt className="text-xs font-semibold text-muted uppercase">URL</dt>
                        <dd className="font-mono text-xs break-all select-all">{t.webhook.url}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-muted uppercase">Secreto</dt>
                        <dd className="font-mono text-xs break-all select-all">{t.webhook.secret}</dd>
                      </div>
                    </dl>
                  </details>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {canManage && (
        <form onSubmit={link} noValidate className="mt-4 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-start">
          <TextField
            className="flex-1"
            label="Enlace de GitHub, Figma o Trello"
            type="url"
            placeholder="https://github.com/equipo/repositorio"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value)
              setFieldError('')
            }}
            error={fieldError}
          />
          <Button type="submit" loading={busy} className="sm:mt-8">
            Vincular
          </Button>
        </form>
      )}
    </section>
  )
}
