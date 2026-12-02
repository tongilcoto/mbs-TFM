import { describe, expect, test } from 'vitest'
import { bracketsPreview, namePatch, readThresholds, sameThresholds, thresholdsInput } from './competitionForm'

// La ventana «Competición» (plan R9, §3; D-51): leer los umbrales, lo que sale debajo, y qué se manda al guardar.

describe('readThresholds', () => {
  test.each([
    ['5, 10, 13, 16', [5, 10, 13, 16]],
    ['5,10', [5, 10]],
    ['  7  ', [7]],
    // Una coma de más, al final o repetida, no es un umbral: se salta.
    ['5, 10,', [5, 10]],
    ['5,,10', [5, 10]],
  ])('«%s» son los umbrales %j', (text, values) => {
    expect(readThresholds(text)).toEqual({ ok: true, values })
  })

  test.each(['', '   ', ','])('«%s», vacío, no tiene umbrales: borra los tramos', (text) => {
    expect(readThresholds(text)).toEqual({ ok: true, values: [] })
  })

  test.each([
    ['uno menor que el anterior', '5, 3'],
    ['uno repetido', '5, 5'],
    ['un cero', '0, 5'],
    ['uno negativo', '-2, 5'],
    ['uno con decimales', '5.5, 10'],
    ['algo que no es un número', '5, diez'],
    ['un número pegado a letras', '5a'],
  ])('con %s («%s») no se leen, y el aviso dice que van de menor a mayor', (_, text) => {
    const read = readThresholds(text)
    expect(read.ok).toBe(false)
    if (!read.ok) expect(read.reason).toContain('de menor a mayor')
  })
})

describe('bracketsPreview', () => {
  test('cada tramo, «De 0 a» el primer umbral y cada uno desde el anterior más uno', () => {
    expect(bracketsPreview([5, 10, 13, 16])).toBe('De 0 a 5 · de 6 a 10 · de 11 a 13 · de 14 a 16')
  })

  test('sin umbrales, sin sanción', () => {
    expect(bracketsPreview([])).toBe('Sin sanción por acumulación de amarillas')
  })
})

describe('thresholdsInput', () => {
  test('el campo empieza con los umbrales guardados, el final de cada tramo', () => {
    expect(thresholdsInput([{ yellowTo: 5 }, { yellowTo: 10 }])).toBe('5, 10')
    expect(thresholdsInput([])).toBe('')
  })
})

describe('sameThresholds', () => {
  test('los mismos umbrales, en el mismo orden', () => {
    expect(sameThresholds([5, 10], [5, 10])).toBe(true)
    expect(sameThresholds([5, 10], [5, 11])).toBe(false)
    expect(sameThresholds([5], [5, 10])).toBe(false)
    expect(sameThresholds([], [])).toBe(true)
  })
})

describe('namePatch', () => {
  const current = { divisionLabel: 'PRIMERA CADETE', groupLabel: 'Grupo 4' }

  test('solo lo que cambió, sin los espacios de los lados', () => {
    expect(namePatch(current, ' Primera Cadete ', 'Grupo 4')).toEqual({ ok: true, patch: { divisionLabel: 'Primera Cadete' } })
    expect(namePatch(current, 'PRIMERA CADETE', 'Grupo Cuatro')).toEqual({ ok: true, patch: { groupLabel: 'Grupo Cuatro' } })
  })

  test('sin cambios, nada que mandar', () => {
    expect(namePatch(current, 'PRIMERA CADETE ', 'Grupo 4')).toEqual({ ok: true, patch: {} })
  })

  test('vacío o solo con espacios, el campo no puede quedar vacío', () => {
    expect(namePatch(current, '  ', '')).toEqual({
      ok: false,
      problems: { division: 'No puede quedar vacío', group: 'No puede quedar vacío' },
    })
  })
})
