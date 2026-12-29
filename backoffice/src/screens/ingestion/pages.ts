// Los botones de página, recortados si son muchos (plan R14, §3): la primera, la última, la que se ve y sus vecinas.
// Un salto es `gap`, que se pinta «…»; si solo se saltaría una página, se pone ella.
export type PageButton = number | 'gap'

export function pageButtons(current: number, last: number): PageButton[] {
  const shown = new Set([1, last, current - 1, current, current + 1].filter((page) => page >= 1 && page <= last))
  const buttons: PageButton[] = []
  let previous = 0
  for (const page of [...shown].sort((a, b) => a - b)) {
    if (page - previous === 2) buttons.push(page - 1)
    else if (page - previous > 2) buttons.push('gap')
    buttons.push(page)
    previous = page
  }
  return buttons
}

export function lastPage(total: number, perPage: number): number {
  return Math.max(1, Math.ceil(total / perPage))
}
