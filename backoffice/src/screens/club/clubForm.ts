// El formulario de Club (plan R14, §3; DW-63), sin pintar nada: qué se manda al guardar, qué no vale, y qué publica
// la federación en palabras.
import { checkForm } from '../../api/rules'
import type { Club } from '../../club'

export interface ClubNames {
  name: string
  shortName: string
}
export type NamesPatch = Partial<ClubNames>

// Solo lo que cambió, sin los espacios de los lados. Un nombre vaciado también es un cambio: el aviso sale al guardar.
export function namesPatch(saved: ClubNames, typed: ClubNames): NamesPatch {
  const patch: NamesPatch = {}
  for (const field of ['name', 'shortName'] as const) {
    const value = typed[field].trim()
    if (value !== saved[field]) patch[field] = value
  }
  return patch
}

const emptyMessages: ClubNames = { name: 'Escribe el nombre', shortName: 'Escribe el nombre corto' }

// Los topes, los del catálogo.
export function namesProblems(patch: NamesPatch): Partial<Record<keyof ClubNames, string>> {
  const { name, shortName } = checkForm('UpdateClubRequest', patch)
  const problems: Partial<Record<keyof ClubNames, string>> = {}
  if (name) problems.name = patch.name === '' ? emptyMessages.name : name
  if (shortName) problems.shortName = patch.shortName === '' ? emptyMessages.shortName : shortName
  return problems
}

export function publishedText(club: Club): string {
  const all = [
    { text: 'clasificación por jornada', published: club.federationProvidesRoundStandings },
    { text: 'goleadores', published: club.federationProvidesScorers },
    { text: 'plantillas', published: club.federationProvidesTeamRoster },
  ]
  const published = all.filter((item) => item.published).map((item) => item.text)
  const text = published.length > 0 ? published.join(', ') : all.map((item) => `ni ${item.text}`).join(', ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
