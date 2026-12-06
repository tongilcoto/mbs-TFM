// El desglose de goles del servidor (`GoalBreakdown`, D-156), dicho como lo pinta el bloque (GoalBreakdownBlock.vue):
// las cifras del dibujo y las del texto, en español (plan R10, decisión 2; DW-39). Lo usan la pestaña Estadísticas y,
// en la R10.16, la ficha del jugador.
import type { components } from '../../api/schema'
import type { BreakdownView, FigureGroup, Side, Tone } from '../../components/goalBreakdown'
import { namesOf } from '../../theme/names'

type GoalBreakdown = components['schemas']['GoalBreakdown']
type Count = components['schemas']['BreakdownCount']

const zoneNames = namesOf('GoalZone')
const playNames = namesOf('GoalPlayType')
const sideNames = namesOf('GoalSide')
const bodyNames = namesOf('GoalBodyPart')
const sides: Side[] = ['izquierda', 'centro', 'derecha']

// «12», o «12 (2 pp)» si alguno fue en propia puerta (decisión 2).
export function countText(count: Count): string {
  return count.ownGoals > 0 ? `${count.goals} (${count.ownGoals} pp)` : String(count.goals)
}

// «Completados: 3 de 13», y «(3 en propia puerta)» si los hay.
export function headingText(breakdown: Pick<GoalBreakdown, 'completed' | 'total' | 'ownGoals'>): string {
  const own = breakdown.ownGoals > 0 ? ` (${breakdown.ownGoals} en propia puerta)` : ''
  return `Completados: ${breakdown.completed} de ${breakdown.total}${own}`
}

function group(title: string, lines: [string, Count][]): FigureGroup {
  return { title, lines: lines.map(([label, count]) => ({ label, value: countText(count) })) }
}

export function breakdownView(breakdown: GoalBreakdown, title: string, tone: Tone): BreakdownView {
  const { zone, playType, attackSide, shotSide, bodyPart, playsBySide, zoneByShotSide } = breakdown
  const goalsBySide = (counts: GoalBreakdown['zoneByShotSide']['areaChica']) =>
    ({ izquierda: counts.izquierda.goals, centro: counts.centro.goals, derecha: counts.derecha.goals })
  return {
    title,
    tone,
    heading: headingText(breakdown),
    completed: breakdown.completed,
    total: breakdown.total,
    pitch: {
      cells: {
        areaChica: goalsBySide(zoneByShotSide.areaChica),
        areaGrande: goalsBySide(zoneByShotSide.areaPenalti),
        fueraArea: goalsBySide(zoneByShotSide.fueraArea),
      },
      penalti: zone.penalti.goals,
      plays: Object.fromEntries(
        sides.map((side) => [side, { trasFalta: playsBySide[side].trasFalta, faltaDirecta: playsBySide[side].faltaDirecta, juegoAbierto: playsBySide[side].juegoAbierto }]),
      ) as BreakdownView['pitch']['plays'],
      corners: { izquierda: playsBySide.izquierda.trasCorner, derecha: playsBySide.derecha.trasCorner },
      sideTotals: { izquierda: attackSide.izquierda.goals, centro: attackSide.centro.goals, derecha: attackSide.derecha.goals },
    },
    pitchGroups: [
      group('Zona', [
        [zoneNames.area_chica, zone.areaChica],
        [zoneNames.area_penalti, zone.areaPenalti],
        [playNames.penalti, zone.penalti],
        [zoneNames.fuera_area, zone.fueraArea],
      ]),
      group('Jugada', [
        [playNames.juego_abierto, playType.juegoAbierto],
        [playNames.falta_directa, playType.faltaDirecta],
        [playNames.tras_falta, playType.trasFalta],
        [playNames.tras_corner, playType.trasCorner],
        [playNames.penalti, playType.penalti],
      ]),
      group('Lado del ataque', sides.map((side) => [sideNames[side], attackSide[side]])),
      group('Lado del remate', sides.map((side) => [sideNames[side], shotSide[side]])),
    ],
    assisted: { count: breakdown.assisted, of: breakdown.completed },
    body: { cabeza: bodyPart.cabeza.goals, pieIzquierdo: bodyPart.pieIzquierdo.goals, pieDerecho: bodyPart.pieDerecho.goals, otro: bodyPart.otro.goals },
    bodyGroup: group('Parte del cuerpo', [
      [bodyNames.cabeza, bodyPart.cabeza],
      [bodyNames.pie_izquierdo, bodyPart.pieIzquierdo],
      [bodyNames.pie_derecho, bodyPart.pieDerecho],
      [bodyNames.otro, bodyPart.otro],
    ]),
  }
}
