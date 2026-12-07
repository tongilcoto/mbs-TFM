// El reloj del directo, sin pintar nada (AD.9; D-161, D-166). El minuto sale de la hora real de cada «Comienzo»: no se
// cuenta segundo a segundo, así que aguanta que se bloquee el móvil o se recargue la página. La 2ª parte sigue la
// cuenta (en la mitad + 1), y pasado el tiempo de la parte, el descuento: «30+2'».
import type { components } from '../../api/schema'

type MatchClock = components['schemas']['MatchClock']
export type ClockMark = components['schemas']['ClockMark']

export type Phase = 'before' | 'first' | 'break' | 'second' | 'end'

export function phaseOf(clock: MatchClock): Phase {
  if (!clock.firstHalfStartedAt) return 'before'
  if (!clock.firstHalfEndedAt) return 'first'
  if (!clock.secondHalfStartedAt) return 'break'
  if (!clock.secondHalfEndedAt) return 'second'
  return 'end'
}

// Los minutos enteros que han pasado desde un instante.
function elapsed(since: string, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - Date.parse(since)) / 60000))
}

// El minuto en curso de una parte que empieza en `base` y dura `half`: el 1º es «base + 1»; pasado el tiempo, el
// descuento. Sin duración, sin descuento.
function minuteText(base: number, minutes: number, half: number | undefined): string {
  if (half === undefined || minutes < half) return `${base + minutes + 1}'`
  return `${base + half}+${minutes - half + 1}'`
}

// Lo que dice el reloj: el número grande, debajo la parte, y si va en el descuento (en rojo).
export function clockReading(
  clock: MatchClock,
  now: Date,
  durationMinutes: number | null | undefined,
): { big: string; small: string; overtime: boolean } {
  const half = durationMinutes ? durationMinutes / 2 : undefined
  switch (phaseOf(clock)) {
    case 'before':
      return { big: '—', small: 'sin empezar', overtime: false }
    case 'first': {
      const minutes = elapsed(clock.firstHalfStartedAt!, now)
      return { big: minuteText(0, minutes, half), small: '1ª parte', overtime: half !== undefined && minutes >= half }
    }
    case 'break': {
      const lasted = Math.max(0, Math.floor((Date.parse(clock.firstHalfEndedAt!) - Date.parse(clock.firstHalfStartedAt!)) / 60000) - 1)
      return { big: 'Descanso', small: `1ª parte: ${minuteText(0, lasted, half)}`, overtime: false }
    }
    case 'second': {
      const minutes = elapsed(clock.secondHalfStartedAt!, now)
      return { big: minuteText(half ?? 0, minutes, half), small: '2ª parte', overtime: half !== undefined && minutes >= half }
    }
    case 'end':
      return { big: 'Final', small: '', overtime: false }
  }
}

// **El minuto que se guarda con un evento** (AD.10): el del reloj, y el descuento como el último minuto de la parte
// (30+2' → 30'), porque la 2ª sigue la cuenta y no puede repetirse (D-169). Antes de empezar, 0; en el descanso, el
// final de la 1ª; terminado, el final. Sin duración, el que dé el reloj.
export function eventMinute(clock: MatchClock, now: Date, durationMinutes: number | null | undefined): number {
  const half = durationMinutes ? durationMinutes / 2 : undefined
  const cap = (minute: number, limit: number | undefined) => (limit === undefined ? minute : Math.min(minute, limit))
  switch (phaseOf(clock)) {
    case 'before':
      return 0
    case 'first':
      return cap(elapsed(clock.firstHalfStartedAt!, now) + 1, half)
    case 'break':
      return half ?? 0
    case 'second':
      return cap((half ?? 0) + elapsed(clock.secondHalfStartedAt!, now) + 1, durationMinutes ?? undefined)
    case 'end':
      return durationMinutes ?? 0
  }
}

// El botón del reloj en cada fase: qué dice, qué marca apunta y cómo se pinta. Terminar pide un segundo toque.
export function clockButton(phase: Phase): { label: string; mark?: ClockMark; kind: 'start' | 'end' | 'none' } {
  switch (phase) {
    case 'before':
      return { label: '▶ Comienzo 1ª parte', mark: 'first_half_start', kind: 'start' }
    case 'first':
      return { label: '⏹ Fin 1ª parte', mark: 'first_half_end', kind: 'end' }
    case 'break':
      return { label: '▶ Comienzo 2ª parte', mark: 'second_half_start', kind: 'start' }
    case 'second':
      return { label: '⏹ Fin partido', mark: 'second_half_end', kind: 'end' }
    case 'end':
      return { label: 'Partido terminado', kind: 'none' }
  }
}

// La franja que confirma cada marca.
export const markBanner: Record<ClockMark, string> = {
  first_half_start: '▶ Empieza la 1ª parte',
  first_half_end: '⏸ Descanso',
  second_half_start: '▶ Empieza la 2ª parte',
  second_half_end: '🏁 Final del partido',
}

// La marca guardada en el reloj, sin esperar a volver a pedirlo.
export function withMark(clock: MatchClock, mark: ClockMark, at: string): MatchClock {
  const key = {
    first_half_start: 'firstHalfStartedAt',
    first_half_end: 'firstHalfEndedAt',
    second_half_start: 'secondHalfStartedAt',
    second_half_end: 'secondHalfEndedAt',
  } as const
  return { ...clock, [key[mark]]: clock[key[mark]] ?? at }
}
