import { fireEvent, screen, waitFor } from '@testing-library/vue'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import CardSheet from './CardSheet.vue'
import { pendingBanner } from './sheet'
import { card, fakeServer, LIVE, MATCH, openSheet, TEAM, writes } from './sheetFixtures'
import { forgetLives } from './store'

// La hoja de la tarjeta del directo (AD.11, maqueta 3; D-45, DW-46).

// Cada prueba, con el almacén vacío: ni copia, ni cola, ni nada en memoria (AD.12).
beforeEach(() => {
  localStorage.clear()
  forgetLives()
})

afterEach(() => {
  vi.unstubAllGlobals()
  pendingBanner.value = undefined
})

const open = () => openSheet('tarjeta', CardSheet, 'minuto=31', /Pablo Gil/)
const button = (name: string | RegExp) => screen.getByRole('button', { name })

describe('la hoja de la tarjeta', () => {
  test('«Guardar» pide la tarjeta y a quién', async () => {
    fakeServer()
    await open()
    expect(button('Guardar')).toBeDisabled()
    await fireEvent.click(button(/Amarilla/))
    expect(button('Elige a quién')).toBeDisabled()
  })

  test('una amarilla, con el id del móvil y el minuto, y la principal lo dirá', async () => {
    fakeServer()
    const router = await open()
    await fireEvent.click(button(/Amarilla/))
    await fireEvent.click(button(/Pablo Gil/))
    await fireEvent.click(button('Guardar · Pablo Gil'))

    await waitFor(() => expect(router.currentRoute.value.path).toBe(LIVE))
    expect(writes[0]).toMatchObject({ method: 'POST', path: '/cards', body: { playerId: 'p9', matchId: MATCH, teamId: TEAM, type: 'amarilla', isSecondYellow: false, minute: 31 } })
    expect(String(writes[0]!.body.id)).toMatch(/^[0-9a-f-]{36}$/)
    expect(pendingBanner.value).toBe("✓ Amarilla · 9 · Pablo Gil · 31'")
  })

  test('una amarilla a quien ya tiene una es la segunda: corrige la primera a roja por segunda amarilla (D-45)', async () => {
    fakeServer({ cards: [card('c1', 'p9', 'amarilla')] })
    await open()
    expect(button(/Pablo Gil/).querySelector('.mark.amarilla')).not.toBeNull()

    await fireEvent.click(button(/Amarilla/))
    await fireEvent.click(button(/Pablo Gil/))
    expect(screen.getByTestId('segunda')).toHaveTextContent('Segunda amarilla: Pablo Gil queda expulsado')
    await fireEvent.click(button('Guardar · Pablo Gil'))

    await waitFor(() => expect(writes[0]).toMatchObject({ method: 'PUT', path: '/cards/c1', body: { type: 'roja', isSecondYellow: true, minute: 31 } }))
    expect(pendingBanner.value).toBe("✓ Segunda amarilla · 9 · Pablo Gil · 31'")
  })

  test('el expulsado sale apagado', async () => {
    fakeServer({ cards: [card('c2', 'p4', 'roja')] })
    await open()
    expect(button(/Hugo Sanz · expulsado/)).toBeDisabled()
  })

  test('el banquillo, tras su tarjeta', async () => {
    fakeServer()
    await open()
    await fireEvent.click(button('🪑 Banquillo'))
    expect(button(/Leo Ruiz/)).toBeInTheDocument()
  })
})
