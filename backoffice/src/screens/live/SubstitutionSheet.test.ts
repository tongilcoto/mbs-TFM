import { fireEvent, screen, waitFor } from '@testing-library/vue'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { pendingBanner } from './sheet'
import { fakeServer, LIVE, MATCH, openSheet, TEAM, writes } from './sheetFixtures'
import SubstitutionSheet from './SubstitutionSheet.vue'
import { forgetLives } from './store'

// La hoja del cambio del directo (AD.11, maqueta 4; D-169).

// Cada prueba, con el almacén vacío: ni copia, ni cola, ni nada en memoria (AD.12).
beforeEach(() => {
  localStorage.clear()
  forgetLives()
})

afterEach(() => {
  vi.unstubAllGlobals()
  pendingBanner.value = undefined
})

const open = () => openSheet('cambio', SubstitutionSheet, 'minuto=27', /Pablo Gil/)
const button = (name: string | RegExp) => screen.getByRole('button', { name })

describe('la hoja del cambio', () => {
  test('salen dos, entran dos, sin emparejar: un cambio con el id del móvil y el minuto', async () => {
    fakeServer()
    const router = await open()
    expect(button('Sustituidos por →')).toBeDisabled()
    await fireEvent.click(button(/Pablo Gil/))
    await fireEvent.click(button(/Hugo Sanz/))
    await fireEvent.click(button('Sustituidos por →'))

    await fireEvent.click(await screen.findByRole('button', { name: /Leo Ruiz/ }))
    expect(screen.getByText('falta 1')).toBeInTheDocument()
    expect(button('Guardar 2 cambios')).toBeDisabled()
    await fireEvent.click(button(/Saúl Gil/))
    await fireEvent.click(button('Guardar 2 cambios'))

    await waitFor(() => expect(router.currentRoute.value.path).toBe(LIVE))
    expect(writes[0]).toMatchObject({ method: 'POST', path: '/substitutions', body: { matchId: MATCH, teamId: TEAM, minute: 27, playersOut: ['p9', 'p4'], playersIn: ['p12', 'p13'] } })
    expect(String(writes[0]!.body.id)).toMatch(/^[0-9a-f-]{36}$/)
    expect(pendingBanner.value).toBe("✓ Salen Pablo Gil, Hugo Sanz · entran Leo Ruiz, Saúl Gil · 27'")
  })

  test('tocar la franja de los que salen vuelve a la 1ª pantalla', async () => {
    fakeServer()
    await open()
    await fireEvent.click(button(/Pablo Gil/))
    await fireEvent.click(button('Sustituido por →'))
    await fireEvent.click(await screen.findByRole('button', { name: /Salen 1/ }))

    expect(screen.getByRole('heading', { name: 'Toca a todos los que salen' })).toBeInTheDocument()
  })
})
