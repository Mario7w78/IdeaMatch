import { ApiError, apiRequest } from '../http/apiClient'
import {
  ProfileError,
  type Profile,
  type ProfileService,
  type PublicProfile,
  type UpdateProfileInput,
  type VerifiedExperience,
} from './types'

// ---------------------------------------------------------------------------
// [HU6][HU7][HU8][HU9][HU10] Perfil propio y público contra el backend real.
// ---------------------------------------------------------------------------

type Id = string | number
interface Named { id: Id; name: string }

interface ApiProfile {
  id: Id
  firstName: string
  lastName: string
  photoUrl: string | null
  headline: string | null
  location: string | null
  bio: string | null
  links: { portfolio: string | null; linkedin: string | null; github: string | null }
  hoursPerWeek: number | null
  skills: Named[]
}

interface ApiPublicProfile extends ApiProfile {
  fullName: string
  experience: { id: Id; projectName: string; role: string; verifiedBy: string; year: number }[]
  badges: { name: string }[]
}

const opt = (v: string | null | undefined) => v ?? undefined
const hoursText = (h: number | null) => (h ? `${h} h / semana` : undefined)
const links = (l: ApiProfile['links']) => ({ portfolio: opt(l.portfolio), linkedin: opt(l.linkedin), github: opt(l.github) })
const experiences = (p: ApiPublicProfile): VerifiedExperience[] =>
  p.experience.map((e) => ({ id: String(e.id), projectName: e.projectName, role: e.role, verifiedBy: e.verifiedBy, year: String(e.year) }))

function toPublic(p: ApiPublicProfile): PublicProfile {
  return {
    userId: String(p.id),
    fullName: p.fullName,
    firstName: p.firstName,
    lastName: p.lastName,
    occupation: opt(p.headline),
    location: opt(p.location),
    bio: opt(p.bio),
    avatarUrl: opt(p.photoUrl),
    skills: p.skills.map((s) => s.name),
    availabilityText: hoursText(p.hoursPerWeek),
    links: links(p.links),
    badges: p.badges.map((b) => b.name),
    verifiedExperiences: experiences(p),
  }
}

const ERRORS: Record<string, ProfileError['code']> = {
  INVALID_URL: 'INVALID_URL',
  INVALID_HOURS: 'INVALID_AVAILABILITY',
  SKILLS_OUT_OF_RANGE: 'INVALID_SKILLS_COUNT',
  INVALID_FILE: 'INVALID_FILE_TYPE',
}
function rethrow(err: unknown): never {
  if (err instanceof ApiError && ERRORS[err.code]) throw new ProfileError(ERRORS[err.code], err.message)
  throw err
}

/** Lee "10–15 h / semana" o "12 h / semana" como horas (se toma el máximo del rango). */
function hoursFrom(input: UpdateProfileInput): number | undefined {
  if (input.availabilityHours !== undefined) return input.availabilityHours
  const nums = input.availabilityText?.match(/\d+/g)?.map(Number)
  return nums?.length ? Math.max(...nums) : undefined
}

export class HttpProfileService implements ProfileService {
  async getProfile(userId: string): Promise<Profile> {
    const [{ profile }, pub] = await Promise.all([
      apiRequest<{ profile: ApiProfile }>('/me/profile'),
      apiRequest<{ publicProfile: ApiPublicProfile }>(`/users/${encodeURIComponent(userId)}`).catch(() => null),
    ])
    return {
      userId: String(profile.id),
      firstName: profile.firstName,
      lastName: profile.lastName,
      occupation: opt(profile.headline),
      location: opt(profile.location),
      bio: opt(profile.bio),
      avatarUrl: opt(profile.photoUrl),
      skills: profile.skills.map((s) => s.name),
      availabilityHours: profile.hoursPerWeek ?? undefined,
      availabilityText: hoursText(profile.hoursPerWeek),
      links: links(profile.links),
      badges: pub ? pub.publicProfile.badges.map((b) => b.name) : [],
      verifiedExperiences: pub ? experiences(pub.publicProfile) : [],
      updatedAt: new Date().toISOString(),
    }
  }

  async getPublicProfile(userId: string): Promise<PublicProfile | null> {
    try {
      const { publicProfile } = await apiRequest<{ publicProfile: ApiPublicProfile }>(`/users/${encodeURIComponent(userId)}`)
      return toPublic(publicProfile)
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return null
      throw err
    }
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<Profile> {
    try {
      const hours = hoursFrom(input)
      await apiRequest('/me/profile', {
        method: 'PATCH',
        body: {
          ...(input.firstName !== undefined && { firstName: input.firstName }),
          ...(input.lastName !== undefined && { lastName: input.lastName }),
          ...(input.occupation !== undefined && { headline: input.occupation }),
          ...(input.location !== undefined && { location: input.location }),
          ...(input.bio !== undefined && { bio: input.bio }),
          ...(input.links !== undefined && {
            links: { portfolio: input.links.portfolio || null, linkedin: input.links.linkedin || null, github: input.links.github || null },
          }),
          ...(hours !== undefined && { hoursPerWeek: hours }),
        },
      })
      if (input.skills) {
        const catalog = await apiRequest<Named[]>('/skills')
        const skillIds = catalog.filter((s) => input.skills!.includes(s.name)).map((s) => String(s.id))
        if (skillIds.length) await apiRequest('/me/skills', { method: 'PUT', body: { skillIds } })
      }
    } catch (err) {
      rethrow(err)
    }
    return this.getProfile(userId)
  }

  async uploadAvatar(_userId: string, file: File): Promise<string> {
    const form = new FormData()
    form.append('file', file)
    try {
      const { photoUrl } = await apiRequest<{ photoUrl: string }>('/me/profile/photo', { method: 'PUT', body: form })
      return photoUrl
    } catch (err) {
      return rethrow(err)
    }
  }

  async getCatalogSkills(): Promise<string[]> {
    return (await apiRequest<Named[]>('/skills')).map((s) => s.name)
  }
}
