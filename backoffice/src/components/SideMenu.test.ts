import { render, screen } from '@testing-library/vue'
import { expect, test } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import SideMenu from './SideMenu.vue'

// El menú lleva enlaces de verdad, así que necesita un mapa de pantallas; aquí, uno mínimo en memoria.
test('el menú tiene «Equipos», que lleva a la portada y la marca como abierta, y debajo «Competiciones», «Ingesta» y «Club»', async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/', component: { render: () => null } },
    { path: '/competiciones', component: { render: () => null } },
    { path: '/ingesta', component: { render: () => null } },
    { path: '/club', component: { render: () => null } },
  ] })
  await router.push('/')

  render(SideMenu, { global: { plugins: [router] } })

  const links = screen.getAllByRole('link')
  expect(links.map((link) => link.textContent?.trim())).toEqual(['Equipos', 'Competiciones', 'Ingesta', 'Club'])
  expect(links[0]).toHaveAttribute('href', '/')
  expect(links[0]).toHaveAttribute('aria-current', 'page')
  expect(links[1]).toHaveAttribute('href', '/competiciones')
  expect(links[1]).not.toHaveAttribute('aria-current')
  expect(links[2]).toHaveAttribute('href', '/ingesta')
  expect(links[3]).toHaveAttribute('href', '/club')
  expect(screen.getByRole('navigation', { name: 'Menú principal' })).toBeInTheDocument()
})
