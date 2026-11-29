import { GitBranch, PenTool, SquareKanban, type LucideIcon } from 'lucide-react'
import type { ExternalTool } from '../../services/contributions'

/** Ícono de cada plataforma (lucide no incluye logotipos de marca). */
export const TOOL_ICONS: Record<ExternalTool, LucideIcon> = {
  github: GitBranch,
  figma: PenTool,
  trello: SquareKanban,
}
