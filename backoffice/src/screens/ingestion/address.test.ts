import { describe, expect, test } from 'vitest'
import { ingestionPath } from '../../components/ingestionPath'
import { statusOptions, viewFromAddress, viewToAddress } from './address'

// Lo que se ve en Ingesta, en la dirección (plan R14, §3).

const usual = { status: 'review', competition: undefined, oldestFirst: false, page: 1 }

test('el filtro «Estado» ofrece los del catálogo, con «Para revisar» el primero, y «Todas» al final', () => {
  expect(statusOptions.map((option) => option.label)).toEqual([
    'Para revisar',
    'Fallidas',
    'Con avisos',
    'Terminadas bien',
    'Pendientes',
    'Todas',
  ])
})

describe('de la dirección', () => {
  test('sin nada: «Para revisar», todas las competiciones, la más nueva primero y la página 1', () => {
    expect(viewFromAddress({})).toEqual(usual)
  })

  test('con todo', () => {
    expect(viewFromAddress({ estado: 'fallidas', competicion: 'c1', orden: 'cuando-inverso', pagina: '2' })).toEqual({
      status: 'failed',
      competition: 'c1',
      oldestFirst: true,
      page: 2,
    })
  })

  test.each([
    ['un estado que no existe', { estado: 'rotas' }],
    ['el nombre del servidor en vez de la palabra', { estado: 'review' }],
    ['un orden de otra tabla', { orden: 'equipo-inverso' }],
    ['la página 0', { pagina: '0' }],
    ['una página negativa', { pagina: '-1' }],
    ['una página con letras', { pagina: '2x' }],
    ['la competición vacía', { competicion: '' }],
  ])('%s es lo de siempre, sin error', (_, query) => {
    expect(viewFromAddress(query)).toEqual(usual)
  })
})

describe('a la dirección', () => {
  test('lo de siempre no se escribe', () => {
    expect(viewToAddress(viewFromAddress({}))).toEqual({})
  })

  test.each(statusOptions.map((option) => option.value))('el estado %s, escrito y vuelto a leer, es el mismo', (status) => {
    const view = { status, competition: 'c1', oldestFirst: true, page: 3 }
    expect(viewFromAddress(viewToAddress(view) as Record<string, string>)).toEqual(view)
  })
})

// El enlace del estado de la ingesta, en la portada y en la ficha del equipo (DW-62), con las palabras de esta pantalla.
test('el enlace de una competición lleva a su temporada, con ella elegida y «Todas»', () => {
  const [path, query] = ingestionPath('2026-27', 'c1').split('?')
  expect(path).toBe('/ingesta')
  const read = Object.fromEntries(new URLSearchParams(query))
  expect(read.temporada).toBe('2026-27')
  expect(viewFromAddress(read)).toEqual({ ...usual, status: 'all', competition: 'c1' })
})
