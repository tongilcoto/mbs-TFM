import { expect, test } from 'vitest'
import { router } from './router'

test('/equipos lleva a la portada, con la dirección cambiada a /', async () => {
  await router.push('/equipos')

  expect(router.currentRoute.value.path).toBe('/')
  expect(router.currentRoute.value.meta.title).toBe('Equipos')
})

test('un camino que la web no conoce es «Esta página no existe»', async () => {
  await router.push('/equipoz')

  expect(router.currentRoute.value.meta.title).toBe('Esta página no existe')
})

test('la ficha sin pestaña lleva a Resultados (LLD-B §6.4)', async () => {
  await router.push('/temporadas/2026-27/equipos/a1b2/')

  expect(router.currentRoute.value.path).toBe('/temporadas/2026-27/equipos/a1b2/resultados')
  expect(router.currentRoute.value.meta.title).toBe('Resultados')
})

test('/equipos/:id, sin temporada, es la ficha; /equipos/nuevo sigue siendo el alta', async () => {
  await router.push('/equipos/a1b2')
  expect(router.currentRoute.value.meta.title).toBe('Resultados')

  await router.push('/equipos/nuevo')
  expect(router.currentRoute.value.meta.title).toBe('Alta de equipo')
})

test('/ingesta es la pantalla Ingesta, con lo elegido detrás de ?', async () => {
  await router.push('/ingesta?estado=todas')

  expect(router.currentRoute.value.meta.title).toBe('Ingesta')
  expect(router.currentRoute.value.query).toEqual({ estado: 'todas' })
})

test('/club es la pantalla Club', async () => {
  await router.push('/club')

  expect(router.currentRoute.value.meta.title).toBe('Club')
})

test('jornada y clasificación de una competición, con la temporada en el camino', async () => {
  await router.push('/temporadas/2026-27/competiciones/a1b2?jornada=5')

  expect(router.currentRoute.value.meta.title).toBe('Jornada y clasificación')
  expect(router.currentRoute.value.query).toEqual({ jornada: '5' })
})

test('el directo y sus titulares cuelgan del acta, sin el marco (DW-53)', async () => {
  await router.push('/temporadas/2026-27/partidos/a1b2/directo')
  expect(router.currentRoute.value.meta).toMatchObject({ title: 'Directo', bare: true })

  await router.push('/temporadas/2026-27/partidos/a1b2/directo/titulares')
  expect(router.currentRoute.value.meta).toMatchObject({ title: 'Titulares', bare: true })

  await router.push('/temporadas/2026-27/partidos/a1b2/directo/gol?equipo=club&minuto=34')
  expect(router.currentRoute.value.meta).toMatchObject({ title: 'Gol', bare: true })

  await router.push('/temporadas/2026-27/partidos/a1b2/directo/tarjeta?minuto=31')
  expect(router.currentRoute.value.meta).toMatchObject({ title: 'Tarjeta', bare: true })

  await router.push('/temporadas/2026-27/partidos/a1b2/directo/cambio?minuto=27')
  expect(router.currentRoute.value.meta).toMatchObject({ title: 'Cambio', bare: true })

  await router.push('/temporadas/2026-27/partidos/a1b2')
  expect(router.currentRoute.value.meta.bare).toBeUndefined()
})
