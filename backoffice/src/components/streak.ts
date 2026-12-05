// Lo que recibe la racha (StreakBoxes.vue): ya en español. Lo prepara la pantalla (screens/competition/round.ts,
// `streakBoxes`), que es la que lee al servidor (DW-01).
import type { RouteLocationRaw } from 'vue-router'

// Los resultados de la racha, los del catálogo (`MatchOutcome`), con el descanso como una jornada más (D-114).
export type StreakOutcome = 'victoria' | 'empate' | 'derrota' | 'descanso'

export interface StreakBox {
  round: number
  outcome: StreakOutcome
  // Para el lector y al pasar el ratón: «Victoria en la jornada 5». El color es lo único que lo dice a la vista.
  label: string
  // Su partido, para llevar a su acta (D-162, DW-45). El descanso también tiene el suyo, contra el ficticio.
  matchId: string
}

// Adónde lleva un cuadro y qué dice entonces (DW-45): al acta de su partido, «Victoria en la jornada 7 · ver el
// acta»; el descanso, a su jornada, con su texto de siempre. Lo usan la portada y el rendimiento del equipo.
export interface StreakTarget {
  to: RouteLocationRaw
  label: string
}

export function reportTarget(
  box: StreakBox,
  toReport: (matchId: string) => RouteLocationRaw,
  toRound: (round: number) => RouteLocationRaw,
): StreakTarget {
  return box.outcome === 'descanso' ? { to: toRound(box.round), label: box.label } : { to: toReport(box.matchId), label: `${box.label} · ver el acta` }
}
