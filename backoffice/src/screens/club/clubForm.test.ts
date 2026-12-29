import { describe, expect, test } from 'vitest'
import { namesPatch, namesProblems, publishedText } from './clubForm'

// El formulario de Club (plan R14, §3; DW-63): qué se manda, qué no vale y qué publica la federación.

const saved = { name: 'Celtic Castilla', shortName: 'Celtic' }

describe('namesPatch', () => {
  test('sin cambios, o solo con espacios a los lados, nada que mandar', () => {
    expect(namesPatch(saved, saved)).toEqual({})
    expect(namesPatch(saved, { name: ' Celtic Castilla ', shortName: 'Celtic ' })).toEqual({})
  })

  test('solo lo que cambió, sin los espacios de los lados', () => {
    expect(namesPatch(saved, { ...saved, shortName: ' Castilla ' })).toEqual({ shortName: 'Castilla' })
    expect(namesPatch(saved, { ...saved, name: 'Celtic de Castilla' })).toEqual({ name: 'Celtic de Castilla' })
  })

  test('vaciar un nombre es un cambio', () => {
    expect(namesPatch(saved, { ...saved, name: '  ' })).toEqual({ name: '' })
  })
})

describe('namesProblems', () => {
  test('vacíos, cada uno con su aviso', () => {
    expect(namesProblems({ name: '', shortName: '' })).toEqual({
      name: 'Escribe el nombre',
      shortName: 'Escribe el nombre corto',
    })
  })

  // Los topes son los del catálogo (UpdateClubRequest).
  test('120 letras el nombre y 40 el corto valen; una más, no', () => {
    expect(namesProblems({ name: 'a'.repeat(120), shortName: 'a'.repeat(40) })).toEqual({})
    expect(namesProblems({ name: 'a'.repeat(121), shortName: 'a'.repeat(41) })).toEqual({
      name: 'Como máximo 120 caracteres',
      shortName: 'Como máximo 40 caracteres',
    })
  })
})

describe('publishedText', () => {
  const club = (roundStandings: boolean, scorers: boolean, rosters: boolean) =>
    ({
      federationProvidesRoundStandings: roundStandings,
      federationProvidesScorers: scorers,
      federationProvidesTeamRoster: rosters,
    }) as Parameters<typeof publishedText>[0]

  test.each([
    [club(true, true, true), 'Clasificación por jornada, goleadores, plantillas'],
    [club(false, true, false), 'Goleadores'],
    [club(false, false, false), 'Ni clasificación por jornada, ni goleadores, ni plantillas'],
  ])('lo que publica la federación, con sus palabras', (it, text) => {
    expect(publishedText(it)).toBe(text)
  })
})
