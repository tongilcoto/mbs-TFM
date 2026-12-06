import { describe, expect, test } from 'vitest'
import { anchorOf, named, paint, placeIcon, placeText, poseTransform, prepareDrawing } from './drawing'
import { heat } from './goalBreakdown'
import flag from './goal-drawings/banderin.svg?raw'
import pitch from './goal-drawings/campo.svg?raw'
import direct from './goal-drawings/falta-directa.svg?raw'
import figure from './goal-drawings/figura.svg?raw'
import play from './goal-drawings/jugada.svg?raw'
import afterFoul from './goal-drawings/tras-falta.svg?raw'

// Los dibujos del desglose de goles (plan R10, decisiones 2 y 6; DW-40), y lo que les hace la web.

const sides = ['izquierda', 'centro', 'derecha']

describe('los ficheros de los dibujos tienen lo que la web busca (goal-drawings/README.md)', () => {
  test('el campo: sus zonas y todos sus huecos', () => {
    const svg = prepareDrawing(pitch)
    const cells = ['area-chica', 'area-grande', 'fuera-area'].flatMap((zone) => sides.map((side) => `${zone}-${side}`))
    const names = [
      ...cells,
      'penalti',
      ...cells.map((cell) => `hueco-${cell}`),
      'hueco-penalti',
      ...['izquierda', 'derecha'].flatMap((side) => [`hueco-icono-banderin-${side}`, `hueco-banderin-${side}`]),
      ...sides.flatMap((side) => [
        ...['tras-falta', 'falta-directa', 'jugada'].flatMap((play) => [`hueco-icono-${play}-${side}`, `hueco-${play}-${side}`]),
        `hueco-total-${side}`,
      ]),
    ]
    expect(names.filter((name) => !named(svg, name))).toEqual([])
  })

  test('la figura: sus cuatro partes y sus huecos', () => {
    const svg = prepareDrawing(figure)
    const parts = ['cabeza', 'pie-izquierdo', 'pie-derecho', 'otro']
    expect([...parts, ...parts.map((part) => `hueco-${part}`)].filter((name) => !named(svg, name))).toEqual([])
  })

  test.each([
    ['tras-falta', afterFoul],
    ['falta-directa', direct],
    ['jugada', play],
    ['banderin', flag],
  ])('el icono %s, de un solo color que pone la web y sin fondo', (_, raw) => {
    expect(raw).toContain('currentColor')
    expect(raw).not.toMatch(/<rect/)
    expect(raw.match(/(?:fill|stroke)="#[0-9a-fA-F]+"/g)).toBeNull()
  })
})

describe('lo que la web hace con un dibujo', () => {
  const drawing = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <rect id="zona" width="10" height="10" fill="#000"/><circle id="hueco-zona" cx="40" cy="60" r="1"/></svg>`

  test('los nombres pasan a `data-name`: el mismo dibujo puede salir dos veces en la página', () => {
    const svg = prepareDrawing(drawing)
    expect(svg.querySelector('[id]')).toBeNull()
    expect(named(svg, 'zona')).not.toBeNull()
  })

  test('colorea una zona por su nombre', () => {
    const svg = prepareDrawing(drawing)
    paint(svg, 'zona', 'red')
    expect(named(svg, 'zona')!.getAttribute('style')).toBe('fill: red')
  })

  test('pone una cifra centrada en su hueco; sin el hueco, nada', () => {
    const svg = prepareDrawing(drawing)
    expect(anchorOf(svg, 'hueco-zona')).toEqual({ x: 40, y: 60 })
    placeText(svg, 'hueco-zona', '7')
    placeText(svg, 'hueco-que-no-esta', '9')
    const texts = svg.querySelectorAll('text')
    expect(texts).toHaveLength(1)
    expect(texts[0]!.textContent).toBe('7')
    expect(texts[0]!.getAttribute('x')).toBe('40')
    expect(texts[0]!.getAttribute('y')).toBe('60')
  })

  test('pone un icono en su hueco, con su color, sin sus `id`', () => {
    const svg = prepareDrawing(drawing)
    placeIcon(svg, 'hueco-zona', afterFoul, 'derecha', 'green', 40)
    const icon = svg.querySelector('[data-icon="hueco-zona"]') as SVGGElement
    expect(icon.getAttribute('transform')).toBe('translate(40 60) scale(-1 1)')
    expect(icon.getAttribute('style')).toBe('color: green')
    expect(icon.querySelector('[id]')).toBeNull()
  })

  test('el icono del lado izquierdo, tal cual; el derecho, volteado; el del centro, girado hacia la portería', () => {
    expect(poseTransform('izquierda')).toBe('')
    expect(poseTransform('derecha')).toBe('scale(-1 1)')
    expect(poseTransform('centro')).toBe('rotate(-45)')
  })
})

describe('más goles, color más intenso', () => {
  test('sin goles, nada (gris); el que más, el más intenso', () => {
    expect(heat(0, 5)).toBe(0)
    expect(heat(0, 0)).toBe(0)
    expect(heat(5, 5)).toBe(100)
    expect(heat(1, 5)).toBeGreaterThan(0)
    expect(heat(1, 5)).toBeLessThan(heat(3, 5))
  })
})
