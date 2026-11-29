import { ArrowLeft, ArrowRight, Check, Plus, Rocket, Trash2 } from 'lucide-react'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ProjectCard } from '../../components/projects/ProjectCard'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { useAuth } from '../../context/useAuth'
import {
  DEDICATION_LABELS,
  MODALITY_LABELS,
  PROJECT_LIMITS,
  projectsService,
  validateNewProject,
  type CategoryOption,
  type NewProjectErrors,
  type NewProjectInput,
  type NewProjectRole,
  type Project,
  type ProjectModality,
  type RoleDedication,
} from '../../services/projects'

const STEPS = ['La idea', 'Roles y vacantes', 'Vista previa'] as const
const MAX_SKILLS_PER_ROLE = 6
const emptyRole = (): NewProjectRole => ({ name: '', vacancies: 1, dedication: '5-10', skills: [], description: '' })

const fieldBox =
  'w-full rounded-xl border bg-field px-4 text-[15px] text-ink outline-none transition-colors placeholder:text-subtle focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-100'

/** Campo con etiqueta visible, ayuda y error para textarea y select (mismo estilo que TextField). */
function Field({ label, error, hint, children }: { label: string; error?: string; hint?: ReactNode; children: (id: string, describedBy?: string) => ReactNode }) {
  const id = useId()
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-ink">
        {label}
      </label>
      {children(id, describedBy)}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-2 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger-600">
          {error}
        </p>
      )}
    </div>
  )
}

const counter = (value: string, max: number) => (
  <span className={value.length > max ? 'text-danger-600' : ''}>
    {value.length}/{max}
  </span>
)

/** [HU11][HU12] Asistente de 3 pasos para publicar una idea con sus roles y vacantes. */
export function PublishProjectPage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [categories, setCategories] = useState<CategoryOption[]>([])
  const [skills, setSkills] = useState<string[]>([])
  const [form, setForm] = useState<NewProjectInput>({
    title: '',
    summary: '',
    description: '',
    categoryId: '',
    modality: 'remote',
    roles: [emptyRole()],
  })
  const [errors, setErrors] = useState<NewProjectErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [startedAt] = useState(() => new Date().toISOString())

  useEffect(() => {
    let active = true
    Promise.all([projectsService.listCategories(), projectsService.listSkills()])
      .then(([c, s]) => {
        if (!active) return
        setCategories(c)
        setSkills(s)
      })
      .catch(() => active && setSubmitError('No se pudieron cargar las categorías. Recarga la página para intentarlo de nuevo.'))
    return () => {
      active = false
    }
  }, [])

  const set = <K extends keyof NewProjectInput>(key: K, value: NewProjectInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }
  const setRole = (i: number, patch: Partial<NewProjectRole>) => {
    setForm((f) => ({ ...f, roles: f.roles.map((r, j) => (j === i ? { ...r, ...patch } : r)) }))
    setErrors((e) => {
      if (!e.roleErrors?.[i]) return e
      const roleErrors = { ...e.roleErrors }
      delete roleErrors[i]
      return { ...e, roleErrors }
    })
  }
  const toggleSkill = (i: number, skill: string) => {
    const role = form.roles[i]
    const has = role.skills.includes(skill)
    if (!has && role.skills.length >= MAX_SKILLS_PER_ROLE) return
    setRole(i, { skills: has ? role.skills.filter((s) => s !== skill) : [...role.skills, skill] })
  }

  /** Valida solo los campos del paso actual antes de avanzar. */
  function next() {
    const all = validateNewProject(form)
    const stepErrors: NewProjectErrors =
      step === 0
        ? { title: all.title, summary: all.summary, description: all.description, categoryId: all.categoryId, modality: all.modality }
        : { roles: all.roles, roleErrors: all.roleErrors }
    const clean = Object.fromEntries(Object.entries(stepErrors).filter(([, v]) => v !== undefined)) as NewProjectErrors
    setErrors(clean)
    if (Object.keys(clean).length === 0) {
      setStep((s) => s + 1)
      window.scrollTo({ top: 0 })
    }
  }

  async function publish() {
    if (!session) return
    setSubmitting(true)
    setSubmitError('')
    try {
      const owner = { id: session.user.id, name: `${session.user.firstName} ${session.user.lastName}`.trim() }
      const created = await projectsService.createProject(owner, form)
      navigate(`/app/proyecto/${created.id}`, { state: { published: true } })
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'No se pudo publicar tu idea. Inténtalo de nuevo.')
      setSubmitting(false)
    }
  }

  const categoryName = categories.find((c) => c.id === form.categoryId)?.name ?? 'Sin categoría'
  const preview: Project = {
    id: 'preview',
    title: form.title || 'Tu idea',
    category: categoryName,
    summary: form.summary,
    status: 'OPEN',
    roles: form.roles.map((r, i) => ({ id: `r${i}`, projectId: 'preview', roleName: r.name, skills: r.skills, vacancies: r.vacancies })),
    description: form.description,
    goals: [],
    tags: [categoryName, MODALITY_LABELS[form.modality]],
    creatorId: session?.user.id ?? '',
    creatorName: session ? `${session.user.firstName} ${session.user.lastName}` : '',
    creatorBio: '',
    createdAt: startedAt,
    members: [],
  }
  const totalVacancies = form.roles.reduce((t, r) => t + (r.vacancies || 0), 0)

  return (
    <div className="mx-auto max-w-4xl">
      <p className="text-xs font-semibold tracking-[0.15em] text-brand-700 uppercase">Publicar una idea</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Cuéntanos tu idea y arma tu equipo</h1>
      <p className="mt-3 max-w-2xl text-muted">
        En tres pasos describes el proyecto, defines los roles que necesitas y revisas cómo lo verá la comunidad.
      </p>

      <ol className="mt-8 grid grid-cols-3 gap-2 sm:gap-4" aria-label="Pasos para publicar">
        {STEPS.map((label, i) => {
          const done = i < step
          const current = i === step
          return (
            <li key={label} aria-current={current ? 'step' : undefined} className="flex min-w-0 flex-col gap-2">
              <span className={`h-1.5 rounded-full ${done || current ? 'bg-brand-600' : 'bg-line'}`} />
              <span className="flex items-center gap-2 text-xs font-semibold sm:text-sm">
                <span
                  className={`grid size-6 shrink-0 place-items-center rounded-full text-xs ${
                    done ? 'bg-brand-600 text-white' : current ? 'bg-brand-100 text-brand-700' : 'bg-surface text-subtle'
                  }`}
                >
                  {done ? <Check size={14} aria-hidden="true" /> : i + 1}
                </span>
                <span className={`truncate ${current ? 'text-ink' : 'text-muted'}`}>{label}</span>
              </span>
            </li>
          )
        })}
      </ol>

      {submitError && (
        <div className="mt-6">
          <Alert tone="error">{submitError}</Alert>
        </div>
      )}

      <section className="mt-6 rounded-3xl border border-line bg-white p-5 shadow-card sm:p-8">
        {step === 0 && (
          <div className="grid gap-5">
            <TextField
              label="Nombre de la idea"
              placeholder="Ej.: EcoRuta"
              value={form.title}
              maxLength={PROJECT_LIMITS.title + 10}
              onChange={(e) => set('title', e.target.value)}
              error={errors.title}
              hint={<p className="text-xs text-muted">{counter(form.title, PROJECT_LIMITS.title)} caracteres</p>}
            />
            <TextField
              label="Resumen en una frase"
              placeholder="Qué problema resuelve y para quién"
              value={form.summary}
              maxLength={PROJECT_LIMITS.summary + 20}
              onChange={(e) => set('summary', e.target.value)}
              error={errors.summary}
              hint={<p className="text-xs text-muted">Aparece en la tarjeta del catálogo · {counter(form.summary, PROJECT_LIMITS.summary)}</p>}
            />
            <Field label="Descripción" error={errors.description} hint="Cuenta el contexto, qué tienen avanzado y qué quieren lograr.">
              {(id, describedBy) => (
                <textarea
                  id={id}
                  rows={6}
                  value={form.description}
                  aria-invalid={errors.description ? true : undefined}
                  aria-describedby={describedBy}
                  onChange={(e) => set('description', e.target.value)}
                  className={`${fieldBox} py-3 leading-relaxed ${errors.description ? 'border-danger-600' : 'border-line'}`}
                />
              )}
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Categoría" error={errors.categoryId}>
                {(id, describedBy) => (
                  <select
                    id={id}
                    value={form.categoryId}
                    aria-invalid={errors.categoryId ? true : undefined}
                    aria-describedby={describedBy}
                    onChange={(e) => set('categoryId', e.target.value)}
                    className={`${fieldBox} h-12 ${errors.categoryId ? 'border-danger-600' : 'border-line'}`}
                  >
                    <option value="">Selecciona una categoría</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-ink">Modalidad</legend>
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(MODALITY_LABELS) as ProjectModality[]).map((m) => (
                    <label
                      key={m}
                      className={`flex h-12 cursor-pointer items-center justify-center rounded-xl border text-sm font-semibold transition-colors focus-within:ring-4 focus-within:ring-brand-100 ${
                        form.modality === m ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-line text-ink-soft hover:bg-surface'
                      }`}
                    >
                      <input type="radio" name="modality" value={m} checked={form.modality === m} onChange={() => set('modality', m)} className="sr-only" />
                      {MODALITY_LABELS[m]}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">¿A quién necesitas en tu equipo?</h2>
              <span className="text-sm text-muted">
                {form.roles.length} {form.roles.length === 1 ? 'rol' : 'roles'} · {totalVacancies} {totalVacancies === 1 ? 'vacante' : 'vacantes'}
              </span>
            </div>
            {errors.roles && (
              <p role="alert" className="mt-3 text-sm text-danger-600">
                {errors.roles}
              </p>
            )}
            <ul className="mt-5 space-y-4">
              {form.roles.map((role, i) => (
                <li key={i} className="rounded-2xl border border-line bg-surface/60 p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold">Rol {i + 1}</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      iconLeft={<Trash2 size={16} aria-hidden="true" />}
                      onClick={() => setForm((f) => ({ ...f, roles: f.roles.filter((_, j) => j !== i) }))}
                      aria-label={`Quitar el rol ${role.name || i + 1}`}
                    >
                      Quitar
                    </Button>
                  </div>
                  <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_120px_200px]">
                    <TextField
                      label="Nombre del rol"
                      placeholder="Ej.: Frontend developer"
                      value={role.name}
                      onChange={(e) => setRole(i, { name: e.target.value })}
                      error={errors.roleErrors?.[i]?.name}
                    />
                    <TextField
                      label="Vacantes"
                      type="number"
                      min={1}
                      max={PROJECT_LIMITS.vacancies}
                      value={Number.isNaN(role.vacancies) ? '' : role.vacancies}
                      onChange={(e) => setRole(i, { vacancies: e.target.valueAsNumber })}
                      error={errors.roleErrors?.[i]?.vacancies}
                    />
                    <Field label="Dedicación">
                      {(id) => (
                        <select
                          id={id}
                          value={role.dedication}
                          onChange={(e) => setRole(i, { dedication: e.target.value as RoleDedication })}
                          className={`${fieldBox} h-12 border-line`}
                        >
                          {(Object.keys(DEDICATION_LABELS) as RoleDedication[]).map((d) => (
                            <option key={d} value={d}>
                              {DEDICATION_LABELS[d]}
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>
                  </div>
                  <fieldset className="mt-4">
                    <legend className="text-sm font-semibold text-ink">
                      Habilidades requeridas <span className="font-normal text-muted">(hasta {MAX_SKILLS_PER_ROLE})</span>
                    </legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {skills.map((s) => {
                        const on = role.skills.includes(s)
                        const full = !on && role.skills.length >= MAX_SKILLS_PER_ROLE
                        return (
                          <button
                            key={s}
                            type="button"
                            aria-pressed={on}
                            disabled={full}
                            onClick={() => toggleSkill(i, s)}
                            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                              on ? 'border-brand-500 bg-brand-600 text-white' : 'border-line bg-white text-ink-soft hover:border-brand-300'
                            }`}
                          >
                            {s}
                          </button>
                        )
                      })}
                    </div>
                  </fieldset>
                </li>
              ))}
            </ul>
            {form.roles.length < PROJECT_LIMITS.roles && (
              <Button
                variant="secondary"
                className="mt-4"
                iconLeft={<Plus size={18} aria-hidden="true" />}
                onClick={() => setForm((f) => ({ ...f, roles: [...f.roles, emptyRole()] }))}
              >
                Agregar otro rol
              </Button>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-6 md:grid-cols-[300px_1fr]">
            <div>
              <p className="mb-3 text-sm font-semibold text-muted">Así se verá en Explorar</p>
              <div className="pointer-events-none" aria-hidden="true">
                <ProjectCard project={preview} />
              </div>
            </div>
            <div>
              <h2 className="text-xl font-bold">{form.title}</h2>
              <p className="mt-1 text-sm text-muted">
                {categoryName} · {MODALITY_LABELS[form.modality]}
              </p>
              <p className="mt-4 text-sm leading-relaxed whitespace-pre-line text-ink-soft">{form.description}</p>
              <h3 className="mt-6 font-semibold">Roles ({totalVacancies} vacantes)</h3>
              <ul className="mt-2 divide-y divide-line rounded-2xl border border-line">
                {form.roles.map((r, i) => (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span className="font-medium">{r.name}</span>
                    <span className="text-muted">
                      {r.vacancies} {r.vacancies === 1 ? 'vacante' : 'vacantes'} · {DEDICATION_LABELS[r.dedication]}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-muted">
                Al publicar, tu idea queda en estado «Abierto» y empieza a recibir postulaciones. Podrás cambiar su estado cuando quieras.
              </p>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:justify-between">
          {step > 0 ? (
            <Button variant="secondary" iconLeft={<ArrowLeft size={18} aria-hidden="true" />} onClick={() => setStep((s) => s - 1)}>
              Volver
            </Button>
          ) : (
            <span />
          )}
          {step < 2 ? (
            <Button iconRight={<ArrowRight size={18} aria-hidden="true" />} onClick={next}>
              Continuar
            </Button>
          ) : (
            <Button loading={submitting} iconLeft={<Rocket size={18} aria-hidden="true" />} onClick={publish}>
              Publicar idea
            </Button>
          )}
        </div>
      </section>
    </div>
  )
}
