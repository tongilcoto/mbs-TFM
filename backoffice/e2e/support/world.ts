// Lo que tiene cada escenario: su propia pestaña del navegador, limpia, y el club con el que trabaja.
import { setWorldConstructor, World, type IWorldOptions } from '@cucumber/cucumber'
import type { BrowserContext, Page } from 'playwright'
import type { ScenarioClub } from './clubs.ts'
import type { HeldRequest } from './hold-request.ts'
import { config } from './config.ts'
import type { Competition, Season, Team } from './invented.ts'
import type { PhotoName, Position, ScenarioPlayer } from './players.ts'
import type { ActaMatch, ActaNotes } from './acta.ts'
import type { ClubNotes } from './crests.ts'
import type { AbsenceNotes } from './absences.ts'
import type { IngestaNotes } from './ingesta.ts'
import type { Random } from './random.ts'

/** Lo que los `Given` han dado de alta, para que los pasos siguientes se refieran a ello («el equipo»…). */
export interface ScenarioData {
  /** El nombre corto que se le puso al club. */
  shortName?: string
  /** Los equipos del club, para no inventar dos iguales. */
  teams: Team[]
  /** El equipo del escenario. */
  team?: Team
  /** La competición que juega, si juega alguna. */
  competition?: Competition
  /** Las temporadas pasadas del club, por orden de alta. */
  pastSeasons: Season[]
  /** La temporada que todavía no ha empezado. */
  futureSeason?: Season
  /** La temporada que se pide en la dirección y el club no tiene. */
  missingSeason?: Season
  /** Las competiciones de las que se ha lanzado una ingesta: al acabar, se espera a que acaben. */
  ingesting: string[]
  /** El equipo que el escenario ha escrito en el formulario de alta (plan R2). */
  entered?: Team
  /** La temporada archivada del club. */
  archivedSeason?: Season
  /** Los equipos de la tabla por el estado de su ingesta: «Al día» → el equipo (bloque T). */
  byHealth: Record<string, Team>
  /** Los dos equipos que se llamarían igual (bloque T). */
  twins?: Team[]
  /** Los equipos de la tabla en el orden en que los manda el servidor (bloque T). */
  inServerOrder?: Team[]
  /** La competición que la Federación tiene para el equipo que se sincroniza (plan R3). */
  offer?: Competition
  /** El otro equipo del club, sin sincronizar, en la competición que juega el equipo (plan R3, D-110). */
  otherTeam?: Team
  /** El nombre que se eligió en la lista del paso 2, como lo escribe la Federación (plan R3). */
  chosen?: string
  /** La jornada que mira el escenario (plan R4). */
  round?: number
  /** Los equipos con su puesto, y el que no tiene, para ordenar por posición (plan R5). */
  placed?: { team: Team; position: number }[]
  unplaced?: Team
  /** Los jugadores que el escenario ha dado de alta, en cualquier plantilla (plan R6). */
  players: ScenarioPlayer[]
  /** El jugador del que habla el escenario («la fila del jugador», «ese jugador»). */
  player?: ScenarioPlayer
  /** «El jugador presente en el club», o «el de la otra plantilla»: el que el buscador del alta encuentra. */
  present?: ScenarioPlayer
  /** Lo que el escenario ha puesto en el diálogo del alta, para comparar después (plan R6). */
  newPlayer?: NewPlayer
  /** Lo último escrito en el buscador del alta. */
  typed?: string
  /** Los nombres de la plantilla antes de abrir el diálogo, o de sincronizar. */
  rosterBefore?: string[]
  /** Lo que la Federación publica y lo que el escenario espera de sincronizar (plan R6, parte D). */
  sync?: SyncData
  /** Los partidos del acta de los que habla el escenario (plan R7), por cómo los nombra: «el partido por jugar»… */
  matches: Record<string, ActaMatch>
  /** El partido del que habla el escenario ahora («ese partido», «el partido»). */
  match?: ActaMatch
  /** Lo que el escenario ha preparado o leído del acta, para comparar después (plan R7). */
  acta: ActaNotes
  /** Las ausencias que el escenario ha apuntado o escrito, para comparar después (plan R8). */
  ausencias: AbsenceNotes
  /** Lo que el escenario ha preparado o escrito en Competiciones, para comparar después (plan R9). */
  competiciones?: CompeticionesNotes
  /** Las pasadas de la ingesta que el escenario ha hecho, para comparar después (plan R14). */
  ingesta?: IngestaNotes
  /** Los nombres y el escudo del club antes del escenario, y lo escrito o elegido en Club (plan R14). */
  club?: ClubNotes
}

/** Competiciones (plan R9). */
export interface CompeticionesNotes {
  /** Las competiciones de los equipos de la temporada en curso, cuando el escenario da de alta más de uno. */
  current?: Competition[]
  /** Los umbrales guardados antes del escenario; vacío, sin tramos. */
  thresholds?: number[]
  /** Lo escrito en la ventana: la división, el grupo y los umbrales. */
  division?: string
  group?: string
  written?: number[]
}

/** Un jugador que publica la ficha de equipo de la Federación falsa. */
export interface PublishedPlayer {
  code: string
  /** Tal cual va en la ficha: «APELLIDOS, NOMBRE», con o sin marcas, o un nombre que no vale. */
  published: string
  /** Como lo guarda el servidor: «NOMBRE APELLIDOS», con las marcas del diccionario. Vacío si no vale. */
  fullName: string
}

export interface SyncData {
  /** Lo que publica la ficha, en orden. */
  published: PublishedPlayer[]
  /** Los que había en la plantilla al empezar (los ya sincronizados). */
  before: number
  /** Los dados de baja por el club que la Federación sigue publicando. */
  removed: string[]
  /** El jugador del que habla el escenario. */
  player?: PublishedPlayer
  /** Lo que el resumen tiene que nombrar. */
  duplicates: string[]
  otherTeam: { fullName: string; teamId: string }[]
  invalid: string[]
  /** Si la ficha se ha retenido: entonces sincronizar no espera al resultado. */
  held?: boolean
}

/** Lo puesto en el diálogo del alta. `undefined`, no se ha tocado; `null`, se ha dejado vacío. */
export interface NewPlayer {
  /** En mayúsculas, como lo guarda el servidor. */
  fullName?: string
  birthYear?: number
  shirtNumber?: number | null
  position?: Position | null
  photo?: PhotoName | null
}

export class ScenarioWorld extends World {
  context!: BrowserContext
  page!: Page
  /** El club de este escenario, recién creado y solo suyo. */
  club!: ScenarioClub
  /** Lo que ha fallado en los `Then`: se apunta y se sigue, y el escenario falla al final con todo. */
  failures: string[] = []
  /** La petición que el escenario tiene retenida, si tiene alguna (DW-17). */
  held?: HeldRequest
  /** El azar del escenario (random.ts): con la misma semilla, los mismos datos. */
  random!: Random
  data: ScenarioData = { teams: [], pastSeasons: [], ingesting: [], byHealth: {}, players: [], matches: {}, acta: {}, ausencias: { all: [] } }
  /** Los datos que le tocaron al escenario, en palabras: salen en el informe si falla. */
  chosen: string[] = []

  constructor(options: IWorldOptions) {
    super(options)
  }

  /**
   * Una comprobación de un `Then` que no para el escenario si falla (la skill de escenarios, principio 5):
   * todos los `Then` miran el mismo trozo de pantalla en el mismo estado, y parar en el primero escondería
   * los demás. Lo que falle se apunta, y el escenario falla al final con la lista entera.
   */
  async check(what: string, assertion: () => Promise<void>): Promise<void> {
    try {
      await assertion()
    } catch (error) {
      const reason = error instanceof Error ? error.message.split('\n')[0] : String(error)
      this.failures.push(`${what}: ${reason}`)
    }
  }

  /** Apunta un dato elegido al azar, para poder repetir el escenario si falla. */
  note(text: string): void {
    this.chosen.push(text)
  }

  /** La dirección de la web de pruebas para el club del escenario: el club va en el nombre (LLD-B §8). */
  clubUrl(path = '/'): string {
    return `http://${this.club.slug}.localhost:${config.webPort}${path}`
  }
}

setWorldConstructor(ScenarioWorld)
