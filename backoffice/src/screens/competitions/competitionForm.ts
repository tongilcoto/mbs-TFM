// La ventana «Competición» (plan R9, §3; D-51): leer los umbrales del campo, lo que sale debajo, y qué se manda al
// guardar. La regla de los umbrales es la del servidor (`SanctionBracket.derive`): aquí se comprueba antes, para
// avisar bajo el campo sin preguntarle.

export type ThresholdsRead = { ok: true; values: number[] } | { ok: false; reason: string }

export const thresholdsReason = 'Escribe números enteros mayores que 0, de menor a mayor, separados por comas'

// Números separados por comas. Una coma de más no es un umbral; vacío, ninguno, y se borran los tramos.
export function readThresholds(text: string): ThresholdsRead {
  const pieces = text
    .split(',')
    .map((piece) => piece.trim())
    .filter((piece) => piece !== '')
  const values: number[] = []
  for (const piece of pieces) {
    // Solo cifras: ni signo, ni decimales, ni letras.
    if (!/^\d+$/.test(piece)) return { ok: false, reason: thresholdsReason }
    const value = Number(piece)
    if (value <= (values.at(-1) ?? 0)) return { ok: false, reason: thresholdsReason }
    values.push(value)
  }
  return { ok: true, values }
}

// Debajo del campo, los tramos que salen: «De 0 a 5 · de 6 a 10».
export function bracketsPreview(values: number[]): string {
  if (values.length === 0) return 'Sin sanción por acumulación de amarillas'
  return values
    .map((value, index) => {
      const from = index === 0 ? 0 : values[index - 1]! + 1
      return `${index === 0 ? 'De' : 'de'} ${from} a ${value}`
    })
    .join(' · ')
}

// El campo empieza con los umbrales guardados: el final de cada tramo.
export function thresholdsInput(brackets: { yellowTo: number }[]): string {
  return brackets.map((bracket) => bracket.yellowTo).join(', ')
}

export function sameThresholds(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index])
}

export interface NamePatch {
  divisionLabel?: string
  groupLabel?: string
}

export type NameRead =
  | { ok: true; patch: NamePatch }
  | { ok: false; problems: { division?: string; group?: string } }

const emptyName = 'No puede quedar vacío'

// Solo lo que cambió (plan R9, §3: «Guardar manda solo lo que cambió»), sin los espacios de los lados. Ninguno de
// los dos puede quedar vacío.
export function namePatch(
  current: { divisionLabel: string; groupLabel: string },
  division: string,
  group: string,
): NameRead {
  const [divisionLabel, groupLabel] = [division.trim(), group.trim()]
  if (!divisionLabel || !groupLabel) {
    return {
      ok: false,
      problems: { ...(divisionLabel ? {} : { division: emptyName }), ...(groupLabel ? {} : { group: emptyName }) },
    }
  }
  return {
    ok: true,
    patch: {
      ...(divisionLabel !== current.divisionLabel ? { divisionLabel } : {}),
      ...(groupLabel !== current.groupLabel ? { groupLabel } : {}),
    },
  }
}
