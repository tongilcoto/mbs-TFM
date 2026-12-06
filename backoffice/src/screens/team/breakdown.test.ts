import { describe, expect, test } from 'vitest'
import type { components } from '../../api/schema'
import { breakdownView, countText, headingText } from './breakdown'

// El desglose de goles, dicho como lo pinta el bloque (plan R10, decisión 2; DW-39; D-152, D-156).

type GoalBreakdown = components['schemas']['GoalBreakdown']

const c = (goals: number, ownGoals = 0) => ({ goals, ownGoals })
const sides = (izquierda: number, centro: number, derecha: number) => ({ izquierda: c(izquierda), centro: c(centro), derecha: c(derecha) })
const plays = (juegoAbierto: number, faltaDirecta: number, trasFalta: number, trasCorner: number) => ({ juegoAbierto, faltaDirecta, trasFalta, trasCorner })

// Un equipo con 13 goles, 5 completados, 1 en propia puerta del rival (en el área grande).
const breakdown: GoalBreakdown = {
  total: 13,
  completed: 5,
  ownGoals: 1,
  zone: { areaChica: c(1), areaPenalti: c(2, 1), penalti: c(2), fueraArea: c(0) },
  playType: { juegoAbierto: c(2), faltaDirecta: c(0), trasFalta: c(0), trasCorner: c(1), penalti: c(2) },
  attackSide: sides(2, 1, 0),
  shotSide: sides(0, 1, 2),
  bodyPart: { pieIzquierdo: c(0), pieDerecho: c(1), cabeza: c(2), otro: c(0) },
  assisted: 2,
  playsBySide: { izquierda: plays(1, 0, 0, 1), centro: plays(1, 0, 0, 0), derecha: plays(0, 0, 0, 0) },
  zoneByShotSide: { areaChica: sides(0, 1, 0), areaPenalti: sides(0, 0, 2), fueraArea: sides(0, 0, 0) },
}

describe('el texto del desglose', () => {
  test('una cifra, con sus goles en propia puerta entre paréntesis si los hay', () => {
    expect(countText(c(12, 2))).toBe('12 (2 pp)')
    expect(countText(c(12))).toBe('12')
  })

  test('la cabecera, con los completados y, si los hay, los de propia puerta', () => {
    expect(headingText({ completed: 3, total: 13, ownGoals: 0 })).toBe('Completados: 3 de 13')
    expect(headingText({ completed: 30, total: 37, ownGoals: 3 })).toBe('Completados: 30 de 37 (3 en propia puerta)')
  })
})

describe('lo que pinta el bloque', () => {
  const view = breakdownView(breakdown, 'Goles marcados', 'scored')

  test('la cabecera y los colores del bloque', () => {
    expect(view).toMatchObject({ title: 'Goles marcados', tone: 'scored', heading: 'Completados: 5 de 13 (1 en propia puerta)', completed: 5, total: 13 })
  })

  test('el dibujo del área: las casillas por el lado del remate (D-163), el penalti aparte, los iconos y banderines por el lado del ataque', () => {
    expect(view.pitch).toEqual({
      cells: {
        areaChica: { izquierda: 0, centro: 1, derecha: 0 },
        areaGrande: { izquierda: 0, centro: 0, derecha: 2 },
        fueraArea: { izquierda: 0, centro: 0, derecha: 0 },
      },
      penalti: 2,
      plays: {
        izquierda: { trasFalta: 0, faltaDirecta: 0, juegoAbierto: 1 },
        centro: { trasFalta: 0, faltaDirecta: 0, juegoAbierto: 1 },
        derecha: { trasFalta: 0, faltaDirecta: 0, juegoAbierto: 0 },
      },
      corners: { izquierda: 1, derecha: 0 },
      sideTotals: { izquierda: 2, centro: 1, derecha: 0 },
    })
  })

  test('las cifras del área, en texto: zona, jugada, lado del ataque y del remate, con los nombres del catálogo', () => {
    expect(view.pitchGroups.map((group) => [group.title, group.lines.map((line) => `${line.label}: ${line.value}`)])).toEqual([
      ['Zona', ['Área pequeña: 1', 'Área grande: 2 (1 pp)', 'Penalti: 2', 'Fuera del área: 0']],
      ['Jugada', ['De jugada: 2', 'Falta directa: 0', 'Tras una falta: 0', 'Tras un córner: 1', 'Penalti: 2']],
      ['Lado del ataque', ['Izquierda: 2', 'Centro: 1', 'Derecha: 0']],
      ['Lado del remate', ['Izquierda: 0', 'Centro: 1', 'Derecha: 2']],
    ])
  })

  test('la asistencia, de los completados', () => {
    expect(view.assisted).toEqual({ count: 2, of: 5 })
  })

  test('la figura y la parte del cuerpo', () => {
    expect(view.body).toEqual({ cabeza: 2, pieIzquierdo: 0, pieDerecho: 1, otro: 0 })
    expect(view.bodyGroup.lines.map((line) => `${line.label}: ${line.value}`)).toEqual(['Cabeza: 2', 'Pie izquierdo: 0', 'Pie derecho: 1', 'Otra: 0'])
  })
})
