import { expect, test } from 'vitest'
import { lastPage, pageButtons } from './pages'

// Los botones de página de Ingesta (plan R14, §3): «1 2 3 … 23».

test.each([
  [1, 1, [1]],
  [1, 3, [1, 2, 3]],
  [1, 23, [1, 2, 'gap', 23]],
  [12, 23, [1, 'gap', 11, 12, 13, 'gap', 23]],
  [23, 23, [1, 'gap', 22, 23]],
  // Si el salto fuera de una sola página, se pone ella en vez de «…».
  [4, 23, [1, 2, 3, 4, 5, 'gap', 23]],
  [20, 23, [1, 'gap', 19, 20, 21, 22, 23]],
])('en la página %i de %i', (current, last, buttons) => {
  expect(pageButtons(current, last)).toEqual(buttons)
})

test.each([
  [0, 1],
  [1, 1],
  [20, 1],
  [21, 2],
  [40, 2],
  [41, 3],
])('%i pasadas, de 20 en 20, son %i páginas', (total, pages) => {
  expect(lastPage(total, 20)).toBe(pages)
})
