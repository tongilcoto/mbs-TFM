import { render, screen, within } from '@testing-library/vue'
import { describe, expect, test } from 'vitest'
import GoalBreakdownBlock from './GoalBreakdownBlock.vue'
import type { BreakdownView } from './goalBreakdown'

// Un bloque del desglose en pantalla (plan R10, decisión 2; DW-39).

const zero = { trasFalta: 0, faltaDirecta: 0, juegoAbierto: 0 }
const view: BreakdownView = {
  title: 'Goles encajados',
  tone: 'conceded',
  heading: 'Completados: 3 de 37 (3 en propia puerta)',
  completed: 3,
  total: 37,
  pitch: {
    cells: {
      areaChica: { izquierda: 0, centro: 0, derecha: 0 },
      areaGrande: { izquierda: 0, centro: 3, derecha: 1 },
      fueraArea: { izquierda: 0, centro: 0, derecha: 0 },
    },
    penalti: 0,
    plays: { izquierda: { ...zero, trasFalta: 2 }, centro: zero, derecha: zero },
    corners: { izquierda: 0, derecha: 1 },
    sideTotals: { izquierda: 2, centro: 0, derecha: 1 },
  },
  pitchGroups: [{ title: 'Zona', lines: [{ label: 'Área grande', value: '3 (3 pp)' }] }],
  assisted: { count: 1, of: 3 },
  body: { cabeza: 1, pieIzquierdo: 0, pieDerecho: 2, otro: 0 },
  bodyGroup: { title: 'Parte del cuerpo', lines: [{ label: 'Cabeza', value: '1' }] },
}

describe('el bloque del desglose', () => {
  test('una zona con su título, la cabecera y las cifras en texto', () => {
    render(GoalBreakdownBlock, { props: { view } })
    const block = screen.getByRole('region', { name: 'Goles encajados' })

    expect(block).toHaveClass('conceded')
    expect(block).toHaveTextContent('Completados: 3 de 37 (3 en propia puerta)')
    expect(within(block).getByText('Área grande').nextElementSibling).toHaveTextContent('3 (3 pp)')
    expect(block).toHaveTextContent('Con asistencia: 1 de 3')
    expect(within(block).getByRole('heading', { name: 'Parte del cuerpo' })).toBeInTheDocument()
  })

  test('los dos dibujos, con sus cifras, y el lector se los salta: lo dice el texto', () => {
    const { container } = render(GoalBreakdownBlock, { props: { view } })
    const drawings = container.querySelectorAll('svg[aria-hidden="true"]')

    expect(drawings.length).toBeGreaterThanOrEqual(2)
    const pitch = drawings[0]!
    expect(pitch.querySelector('[data-name="area-grande-centro"]')!.getAttribute('style')).toContain('color-mix(in srgb, var(--dibujo-tono) 100%')
    expect(pitch.querySelector('[data-name="area-chica-izquierda"]')!.getAttribute('style')).toContain('var(--dibujo-vacio)')
    expect([...pitch.querySelectorAll('text')].map((text) => text.textContent)).toContain('Total 2')
    expect(pitch.querySelectorAll('[data-icon]')).toHaveLength(11)
  })
})
