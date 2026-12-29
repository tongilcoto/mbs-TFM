// Lo que se ve en Ingesta va en la dirección (plan R14, §3; DW-58): el estado, la competición, el orden y la página.
// Aquí se lee y se escribe. Lo que no se entiende es lo de siempre, sin error, como el orden de las demás tablas.
import type { LocationQuery, LocationQueryRaw } from 'vue-router'
import type { components } from '../../api/schema'
import { orderFromAddress, orderToAddress } from '../../sorting'
import { optionsOf } from '../../theme/names'

export type RunFilter = components['schemas']['IngestionRunFilter']
// «Todas» no es un valor del servidor: es no mandarle ninguno.
export type StatusChoice = RunFilter | 'all'

// Cada estado, en la dirección. Con el tipo, si el catálogo gana uno, esto no compila hasta ponerlo.
const words: Record<StatusChoice, string> = {
  review: 'para-revisar',
  failed: 'fallidas',
  warning: 'con-avisos',
  succeeded: 'terminadas-bien',
  accepted: 'pendientes',
  all: 'todas',
}

// Las opciones del filtro «Estado»: las del catálogo, con sus nombres y en su orden, y «Todas».
export const statusOptions: { value: StatusChoice; label: string }[] = [
  ...optionsOf('IngestionRunFilter'),
  { value: 'all', label: 'Todas' },
]

export interface RunsView {
  status: StatusChoice
  // El `id` de la competición elegida; sin ella, todas.
  competition: string | undefined
  // De la más antigua a la más nueva. Sin él, la más nueva primero.
  oldestFirst: boolean
  page: number
}

export function viewFromAddress(query: LocationQuery): RunsView {
  const status = (Object.keys(words) as StatusChoice[]).find((key) => words[key] === query.estado)
  const page = typeof query.pagina === 'string' && /^[1-9]\d{0,5}$/.test(query.pagina) ? Number(query.pagina) : 1
  return {
    status: status ?? 'review',
    competition: typeof query.competicion === 'string' && query.competicion !== '' ? query.competicion : undefined,
    oldestFirst: orderFromAddress(query.orden, ['cuando'])?.reversed ?? false,
    page,
  }
}

// Lo que es lo de siempre no se escribe, para que la dirección diga solo lo que se ha elegido.
export function viewToAddress(view: RunsView): LocationQueryRaw {
  return {
    estado: view.status === 'review' ? undefined : words[view.status],
    competicion: view.competition,
    orden: view.oldestFirst ? orderToAddress({ column: 'cuando', reversed: true }) : undefined,
    pagina: view.page === 1 ? undefined : String(view.page),
  }
}
