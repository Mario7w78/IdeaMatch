import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { contributionsService } from '../services/contributions/mockContributionsService'
import { projectsService } from '../services/projects/mockProjectsService'
import { parseToolUrl } from '../services/projectTools'
import { loginAs, renderAt } from './helpers'

async function createOwnProject() {
  return projectsService.createProject(
    { id: 'user1', name: 'User 1' },
    {
      title: 'Huerto Escolar',
      summary: 'Huertos en colegios',
      description: 'Queremos que cada colegio tenga un huerto que los estudiantes cuiden.',
      categoryId: 'Educación',
      modality: 'remote',
      roles: [{ name: 'Frontend', vacancies: 1, dedication: '5-10', skills: [] }],
    },
  )
}

describe('[HU42] Herramientas vinculadas al proyecto', () => {
  beforeEach(() => {
    localStorage.clear()
    projectsService.reset()
  })

  it('escenario feliz: el creador vincula un repositorio de GitHub', async () => {
    const auth = await loginAs('user1@ideamatch.com')
    const project = await createOwnProject()
    const user = userEvent.setup()
    renderAt(`/app/proyecto/${project.id}`, auth)

    await user.type(await screen.findByLabelText('Enlace de GitHub, Figma o Trello'), 'https://github.com/equipo/huerto')
    await user.click(screen.getByRole('button', { name: 'Vincular' }))

    expect(await screen.findByRole('link', { name: /github\.com\/equipo\/huerto/ })).toBeInTheDocument()
  })

  it('escenario alterno: otra URL muestra el mensaje de enlaces admitidos', async () => {
    const auth = await loginAs('user1@ideamatch.com')
    const project = await createOwnProject()
    const user = userEvent.setup()
    renderAt(`/app/proyecto/${project.id}`, auth)

    await user.type(await screen.findByLabelText('Enlace de GitHub, Figma o Trello'), 'https://gitlab.com/equipo/huerto')
    await user.click(screen.getByRole('button', { name: 'Vincular' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Solo se admiten enlaces de GitHub, Figma o Trello')
    expect(screen.queryByRole('link', { name: /gitlab/ })).not.toBeInTheDocument()
  })

  it('quien no es del equipo no ve la sección', async () => {
    await loginAs('user1@ideamatch.com')
    const project = await createOwnProject()
    const other = await loginAs('user2@ideamatch.com')
    renderAt(`/app/proyecto/${project.id}`, other)

    expect(await screen.findByRole('heading', { level: 1, name: 'Huerto Escolar' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Herramientas vinculadas' })).not.toBeInTheDocument()
  })

  it('exige https, dominio exacto y una ruta', () => {
    expect(parseToolUrl('https://www.figma.com/design/abc')?.tool).toBe('figma')
    for (const bad of ['http://github.com/a', 'https://github.com.evil.com/a', 'https://trello.com', 'texto', `https://github.com/${'a'.repeat(500)}`]) {
      expect(parseToolUrl(bad)).toBeNull()
    }
  })
})

describe('[HU41] Contribuciones en el perfil', () => {
  beforeEach(() => {
    localStorage.clear()
    contributionsService.reset()
  })

  it('escenario feliz: el perfil muestra las contribuciones validadas por el creador', async () => {
    const auth = await loginAs('user2@ideamatch.com')
    renderAt('/app/perfil', auth)
    expect(await screen.findByText(/Pull request #9: pantalla de inicio de sesión/)).toBeInTheDocument()
  })

  it('escenario alterno: las pendientes y no asociadas no aparecen', async () => {
    const auth = await loginAs('user2@ideamatch.com')
    renderAt('/app/perfil', auth)
    await screen.findByText(/Pull request #9/)
    expect(screen.queryByText(/Pull request #14/)).not.toBeInTheDocument()
    expect(screen.queryByText(/integrar la API del clima/)).not.toBeInTheDocument()
  })
})
