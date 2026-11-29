import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { projectsService } from '../services/projects/mockProjectsService'
import { loginAs, renderAt } from './helpers'

describe('[HU11][HU12] Publicar una idea', () => {
  beforeEach(() => {
    localStorage.clear()
    projectsService.reset()
  })

  it('escenario feliz: completa los 3 pasos, publica y el proyecto queda Abierto con sus roles', async () => {
    const user = userEvent.setup()
    const auth = await loginAs('user1@ideamatch.com')
    renderAt('/app/publicar', auth)

    await user.type(await screen.findByLabelText('Nombre de la idea'), 'Huerto Escolar')
    await user.type(screen.getByLabelText('Resumen en una frase'), 'Huertos en colegios públicos para aprender ciencia')
    await user.type(
      screen.getByLabelText('Descripción'),
      'Queremos que cada colegio tenga un huerto que los estudiantes cuiden y usen en sus clases.',
    )
    await user.selectOptions(await screen.findByLabelText('Categoría'), 'Educación')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await user.type(await screen.findByLabelText('Nombre del rol'), 'Frontend developer')
    await user.click(screen.getByRole('button', { name: 'React' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    expect(await screen.findByText('Así se verá en Explorar')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Publicar idea' }))

    expect(await screen.findByText(/Tu idea ya está publicada/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Huerto Escolar' })).toBeInTheDocument()
    const open = await projectsService.listOpenProjects({ pageSize: 100 })
    const created = open.items.find((p) => p.title === 'Huerto Escolar')
    expect(created?.status).toBe('OPEN')
    expect(created?.roles[0]).toMatchObject({ roleName: 'Frontend developer', vacancies: 1, skills: ['React'] })
  })

  it('escenario alterno: no avanza si faltan campos obligatorios ni si no hay roles', async () => {
    const user = userEvent.setup()
    const auth = await loginAs('user1@ideamatch.com')
    renderAt('/app/publicar', auth)

    await user.click(await screen.findByRole('button', { name: 'Continuar' }))
    expect(screen.getByText('Escribe el nombre de tu idea.')).toBeInTheDocument()
    expect(screen.getByText('Elige una categoría.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre de la idea')).toBeInTheDocument()

    await user.type(screen.getByLabelText('Nombre de la idea'), 'Idea sin equipo')
    await user.type(screen.getByLabelText('Resumen en una frase'), 'Un resumen corto')
    await user.type(screen.getByLabelText('Descripción'), 'Una descripción suficientemente larga para pasar la validación.')
    await user.selectOptions(screen.getByLabelText('Categoría'), 'Salud')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))

    await user.click(await screen.findByRole('button', { name: /Quitar el rol/ }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.getByText('Agrega al menos un rol para formar tu equipo.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Publicar idea' })).not.toBeInTheDocument()
  })
})

describe('[HU40] Panel de control del administrador', () => {
  it('escenario feliz: el administrador ve los indicadores y los gráficos', async () => {
    const admin = await loginAs('admin@ideamatch.com')
    renderAt('/admin', admin)
    expect(await screen.findByRole('heading', { name: 'Panel de control' })).toBeInTheDocument()
    expect(screen.getByText('Usuarios registrados')).toBeInTheDocument()
    expect(screen.getByText('Proyectos activos')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Proyectos por categoría' })).toBeInTheDocument()
  })

  it('escenario alterno: un usuario común no puede ver el panel', async () => {
    const auth = await loginAs('user1@ideamatch.com')
    renderAt('/admin', auth)
    expect(await screen.findByRole('alert')).toHaveTextContent('403 Forbidden')
    expect(screen.queryByRole('heading', { name: 'Panel de control' })).not.toBeInTheDocument()
  })
})
