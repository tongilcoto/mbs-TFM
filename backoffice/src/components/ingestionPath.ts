// Adónde lleva el estado de la ingesta de una competición, en la portada y en la ficha del equipo (DW-62): a sus
// pasadas, con «Todas», sea cual sea el estado. `seasonAddress`, la temporada como va en la dirección («2026-27»).
export function ingestionPath(seasonAddress: string, competitionId: string): string {
  return `/ingesta?temporada=${seasonAddress}&competicion=${competitionId}&estado=todas`
}
