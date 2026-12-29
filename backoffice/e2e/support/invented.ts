// Los datos que se inventan los escenarios: temporadas, competiciones de la federación y equipos del club. Se
// eligen al azar (random.ts) entre lo que el sistema acepta; ninguno decide por sí solo qué rama se prueba.
//
// La competición inventada la sirve la federación falsa (fake-federation.ts), y el servidor la da de alta por su
// camino de siempre: el enganche (club-data.ts).
import type { Random } from './random.ts'

export type Category = 'prebenjamin' | 'benjamin' | 'alevin' | 'infantil' | 'cadete' | 'juvenil' | 'senior'
export type Gender = 'masculino' | 'femenino'
// Sin `futbol_playa`: la RFFM no tiene `tipojuego` para él.
export type Modality = 'futbol_11' | 'futbol_7' | 'futbol_sala' | 'futbol_5'

/** De menor a mayor edad: el orden del catálogo, y el de la portada. */
export const categories: Category[] = ['prebenjamin', 'benjamin', 'alevin', 'infantil', 'cadete', 'juvenil', 'senior']
const genders: Gender[] = ['masculino', 'femenino']
const modalities: Modality[] = ['futbol_11', 'futbol_7', 'futbol_sala', 'futbol_5']

/** Cómo la escribe la web (theme/names.ts): es lo que se busca en la pantalla. */
export const categoryLabels: Record<Category, string> = {
  prebenjamin: 'Prebenjamín',
  benjamin: 'Benjamín',
  alevin: 'Alevín',
  infantil: 'Infantil',
  cadete: 'Cadete',
  juvenil: 'Juvenil',
  senior: 'Senior',
}

/** Cómo la escribe la RFFM en el nombre de la competición: de ahí saca el servidor la edad. */
const categoryInFederationNames: Record<Category, string> = {
  prebenjamin: 'PREBENJAMÍN',
  benjamin: 'BENJAMÍN',
  alevin: 'ALEVÍN',
  infantil: 'INFANTIL',
  cadete: 'CADETE',
  juvenil: 'JUVENIL',
  senior: 'AFICIONADO',
}

/** El `tipojuego` de la RFFM de cada modalidad (backend, RFFMGameType). */
export const gameTypes: Record<Modality, string> = { futbol_11: '1', futbol_7: '2', futbol_sala: '3', futbol_5: '4' }

const divisions = ['PRIMERA', 'SEGUNDA', 'PREFERENTE', 'DIVISIÓN DE HONOR', 'SUPERLIGA']
// Competiciones de verdad de la RFFM cuyo nombre no dice la edad (A-12·H-75).
const ageless = ['COPA RFEF FASE AUTONÓMICA', 'TERCERA FEDERACIÓN RFEF', 'COPA DE LA COMUNIDAD']
const rivalNames = ['C.D. LAS ROZAS', 'A.D. ALCORCÓN', 'C.F. POZUELO', 'E.F. TRES CANTOS', 'C.D. LEGANÉS NORTE',
  'U.D. SAN SEBASTIÁN', 'C.D. MÓSTOLES URJC', 'A.D. VILLAVERDE', 'C.F. ARGANDA', 'R.S.D. ALCALÁ']
const clubNames = ['Atlético Ribera', 'Racing Arroyo', 'Unión Valdebebas', 'Deportivo Sierra', 'Sporting Henares',
  'Real Jarama', 'Olímpico Tajo', 'Juventud Manzanares', 'Estrella Guadarrama', 'Fortuna Alberche']

// ── Temporadas ──────────────────────────────────────────────────────────────────────────────────────────────

export interface Season {
  /** El año en que empieza. */
  start: number
  /** `2025/26`: como la escribe la web. */
  label: string
  /** El código de la RFFM: la 21 es la 2025/26. */
  federationId: string
}

export function season(start: number): Season {
  return { start, label: `${start}/${String((start + 1) % 100).padStart(2, '0')}`, federationId: String(start - 2004) }
}

/** La temporada que contiene hoy, en Madrid (`D-103`): de julio a junio. */
export function currentSeason(today = new Date()): Season {
  const madrid = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: 'numeric' })
  const parts = Object.fromEntries(madrid.formatToParts(today).map((p) => [p.type, Number(p.value)]))
  return season(parts.month! >= 7 ? parts.year! : parts.year! - 1)
}

/** Una temporada que ya terminó, distinta de las de `taken`. Desde la 2005/06, la primera con código de la RFFM. */
export function pastSeason(random: Random, taken: Season[] = []): Season {
  return seasonBetween(random, 2005, currentSeason().start - 1, taken)
}

/** Una temporada que todavía no ha empezado, distinta de las de `taken`. */
export function futureSeason(random: Random, taken: Season[] = []): Season {
  const now = currentSeason().start
  return seasonBetween(random, now + 1, now + 30, taken)
}

/** La temporada que viene después de la en curso: la que un club crea en julio. */
export function nextSeason(): Season {
  return season(currentSeason().start + 1)
}

function seasonBetween(random: Random, from: number, to: number, taken: Season[]): Season {
  for (;;) {
    const start = random.int(from, to)
    if (!taken.some((s) => s.start === start)) return season(start)
  }
}

// ── Equipos del club ────────────────────────────────────────────────────────────────────────────────────────

export interface Team {
  category: Category
  /** `null` si es el único de su edad, género y modalidad. */
  letter: string | null
  gender: Gender
  modality: Modality
  /** Como lo escribe la web en su fila: «Cadete B», o «Cadete» sin letra. */
  name: string
  /** El que le da el servidor al crearlo. */
  id?: string
}

/** Un equipo del club que no choca con ninguno de `taken` (la edad, el género, la modalidad y la letra). */
export function team(random: Random, taken: Team[] = [], accept: (candidate: Team) => boolean = () => true): Team {
  for (;;) {
    const category = random.pick(categories)
    const letter = random.chance(0.2) ? null : random.pick(['A', 'B', 'C', 'D', 'E'])
    const candidate: Team = {
      category,
      letter,
      gender: random.pick(genders),
      modality: random.pick(modalities),
      name: letter ? `${categoryLabels[category]} ${letter}` : categoryLabels[category],
    }
    const same = (t: Team) =>
      t.category === candidate.category && t.letter === candidate.letter && t.gender === candidate.gender &&
      t.modality === candidate.modality
    // Dos filas con el mismo nombre no se distinguen en la pantalla: tampoco se repite el nombre.
    if (accept(candidate) && !taken.some((t) => same(t) || t.name === candidate.name)) return candidate
  }
}

/**
 * Si la carga del acta calcula los minutos de los equipos de esa edad y modalidad: los que tienen línea en el fichero
 * de duraciones del repositorio (`backend/duraciones-partido.txt`, D-145), el que usa el servidor de pruebas. En la
 * RFFM, juvenil y senior de fútbol 11, en los dos géneros.
 */
export const computesMinutes = (t: Pick<Team, 'category' | 'modality'>) =>
  t.modality === 'futbol_11' && (t.category === 'juvenil' || t.category === 'senior')

/**
 * El equipo que se llamaría igual que `of`, con el otro género: mismas edad, letra y modalidad. Es lo que el
 * club puede tener («Alevín A» masculino y femenino), y lo que la portada tiene que distinguir (bloque T del plan R2).
 */
export function twinOf(of: Team): Team {
  return { ...of, id: undefined, gender: of.gender === 'masculino' ? 'femenino' : 'masculino' }
}

/** Un nombre corto de club. */
export function clubName(random: Random): string {
  return random.pick(clubNames)
}

// ── Competiciones de la federación ──────────────────────────────────────────────────────────────────────────

export interface FederationTeam {
  code: string
  /** Como lo publica la RFFM: `C.D. LAS ROZAS 'A'`. */
  rawName: string
}

export interface Competition {
  season: Season
  category: Category
  gender: Gender
  modality: Modality
  /** `PRIMERA CADETE`: el nombre que publica la RFFM, que el servidor guarda como división. */
  division: string
  /** `Grupo 4`. */
  group: string
  federationCompetitionId: string
  federationGroupId: string
  /** Los equipos del grupo; el primero es el del club. */
  teams: FederationTeam[]
  /** Como la escribe el servidor: «Cadete · PRIMERA CADETE · Grupo 4». */
  displayName: string
  /** Como la enseña la portada, sin la categoría que ya dice el equipo: «PRIMERA CADETE · Grupo 4». */
  rowName: string
  /** La dirección de su calendario en la web de la RFFM: la que se pega para engancharla. */
  calendarUrl: string
  /**
   * Lo que dice su calendario en `temporada`, si no es la de la temporada («2026-2027»): «2027-2029» no se puede
   * leer como etiqueta, y el servidor se queda sin saber de qué temporada es (H-10).
   */
  calendarSeason?: string
  /** El `id` que le da el servidor. */
  id?: string
  /**
   * Su calendario, si se ha jugado algo: jornada a jornada, con fecha, hora y marcador (`playedCompetition`). Sin él,
   * la federación falsa sirve tres jornadas sin jugar.
   */
  schedule?: Round[]
  /**
   * La jornada cuya acta llega antes que el calendario (mini-fase «Mejora del acta», D-143): jugada, pero el calendario
   * aún no trae sus marcadores ni la Federación su clasificación. Solo con `actaFirst`.
   */
  actaFirstRound?: number
}

export interface Round {
  number: number
  /** El día de la jornada; todos sus partidos, ese día. */
  date: Date
  matches: Fixture[]
}

export interface Fixture {
  home: FederationTeam
  away: FederationTeam
  /** `HH:MM`, o nada si la federación todavía no la ha fijado. */
  time?: string
  /** Nada si no se ha jugado. */
  score?: { home: number; away: number }
  /** El campo, si la federación lo publica (plan R7: lo enseña el acta). */
  venue?: string
  /**
   * La jornada de descanso de un grupo impar (D-105): la RFFM empareja al que descansa con un equipo ficticio,
   * `restTeam`, sin fecha, sin hora y sin marcador. No cuenta en la clasificación.
   */
  rest?: true
  /** Un partido que la federación publica sin fecha (plan R14): el servidor no lo guarda hasta que la traiga. */
  undated?: true
}

/** El ficticio de la jornada de descanso, como lo publica la RFFM: código `-1`, «Casa» o «Fuera» según el lado. */
export function restTeam(side: 'home' | 'away'): FederationTeam {
  return { code: '-1', rawName: side === 'home' ? 'Equipo Casa (No asignado)' : 'Equipo Fuera (No asignado)' }
}

// Los rivales ya inventados en el escenario, por edad, género y modalidad. Un equipo de un club juega una sola liga
// por temporada, y la base no deja dos con el mismo club, edad, letra, género y modalidad: si dos ligas del mismo
// escenario repitieran un rival, la ingesta de la segunda fallaría. Se vacía al empezar cada escenario.
const usedRivals = new Set<string>()

export function forgetInventedRivals(): void {
  usedRivals.clear()
}

/** Una letra para el rival que no tenga ya otra liga del escenario de la misma edad, género y modalidad. */
function rivalLetter(random: Random, ageKey: string, name: string): string {
  const free = ['A', 'B', 'C'].filter((letter) => !usedRivals.has(`${ageKey}|${name}|${letter}`))
  if (free.length === 0) throw new Error(`no quedan letras libres para el rival ${name} en ${ageKey}`)
  const letter = random.pick(free)
  usedRivals.add(`${ageKey}|${name}|${letter}`)
  return letter
}

/**
 * Una competición de la temporada, de la edad, el género y la modalidad del equipo. Con `withoutAge`, su nombre no
 * dice la edad, como «COPA RFEF FASE AUTONÓMICA»: el servidor no la puede comprobar y usa la del equipo.
 */
export function competition(
  random: Random,
  of: Season,
  forTeam: Pick<Team, 'category' | 'gender' | 'modality'>,
  withoutAge = false,
  teamCount = 4,
): Competition {
  const words = withoutAge ? [random.pick(ageless)] : [random.pick(divisions), categoryInFederationNames[forTeam.category]]
  if (forTeam.gender === 'femenino') words.push('FEMENINO')
  const division = words.join(' ')
  const group = `Grupo ${random.int(1, 12)}`
  const federationCompetitionId = String(random.int(10_000_000, 99_999_999))
  const federationGroupId = String(Number(federationCompetitionId) + random.int(1, 50))

  const codes = new Set<string>()
  while (codes.size < teamCount) codes.add(String(random.int(100, 9_999_999)))
  const [own, ...rivals] = [...codes]
  const rivalPool = [...rivalNames]
  const ageKey = `${forTeam.category}|${forTeam.gender}|${forTeam.modality}`
  const teams: FederationTeam[] = [
    { code: own!, rawName: `CLUB DEL ESCENARIO '${random.pick(['A', 'B', 'C'])}'` },
    ...rivals.map((code) => {
      const name = rivalPool.splice(random.int(0, rivalPool.length - 1), 1)[0]!
      return { code, rawName: `${name} '${rivalLetter(random, ageKey, name)}'` }
    }),
  ]

  const query = new URLSearchParams({
    temporada: of.federationId,
    tipojuego: gameTypes[forTeam.modality],
    competicion: federationCompetitionId,
    grupo: federationGroupId,
  })
  return {
    season: of,
    ...forTeam,
    division,
    group,
    federationCompetitionId,
    federationGroupId,
    teams,
    displayName: `${categoryLabels[forTeam.category]} · ${division} · ${group}`,
    rowName: `${division} · ${group}`,
    calendarUrl: `https://www.rffm.es/competicion/calendario?${query}`,
  }
}

// ── Competiciones con jornadas jugadas (plan R4) ────────────────────────────────────────────────────────────

const DAY = 24 * 60 * 60 * 1000

/** Hoy en Madrid, como fecha sin hora (a medianoche UTC): con ella se cuentan los días de las jornadas. */
function todayInMadrid(today: Date): Date {
  const madrid = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: 'numeric', day: 'numeric' })
  const parts = Object.fromEntries(madrid.formatToParts(today).map((p) => [p.type, Number(p.value)]))
  return new Date(Date.UTC(parts.year!, parts.month! - 1, parts.day!))
}

/** Lo que un escenario puede pedirle a una competición con jornadas jugadas (plan R5). */
export interface PlayedOptions {
  /**
   * Un grupo impar, de cinco equipos, en el que el del club descansa (D-105) en una jornada: una jugada que no es
   * la última (`'played'`), la última jugada (`'lastPlayed'`) o la jornada en curso (`'next'`).
   */
  ownRests?: 'played' | 'lastPlayed' | 'next'
  /** Todas las jornadas jugadas: la temporada se ha acabado y no hay jornada en curso. */
  allPlayed?: boolean
  /** La jornada en curso, sin hora todavía. */
  nextWithoutTime?: boolean
  /**
   * La última jornada jugada, sin marcadores en el calendario (y así sin clasificación): lo de los fines de semana, en
   * que la Federación cierra las actas antes de poner los resultados (D-143). Su acta la publica el escenario.
   */
  actaFirst?: boolean
}

/** Las jornadas de un grupo a ida y vuelta, por el método del círculo; con `null`, el hueco del que descansa. */
function doubleRoundRobin(teams: (FederationTeam | null)[]): [FederationTeam | null, FederationTeam | null][][] {
  // El primero se queda quieto y los demás giran; cada vuelta es una jornada.
  const firstLeg: [FederationTeam | null, FederationTeam | null][][] = []
  let ring = teams.slice(1)
  for (let r = 0; r < teams.length - 1; r++) {
    const order = [teams[0]!, ...ring]
    const pairs: [FederationTeam | null, FederationTeam | null][] = []
    for (let i = 0; i < order.length / 2; i++) {
      const pair: [FederationTeam | null, FederationTeam | null] = [order[i]!, order[order.length - 1 - i]!]
      pairs.push(r % 2 === 0 ? pair : [pair[1], pair[0]])
    }
    firstLeg.push(pairs)
    ring = [ring[ring.length - 1]!, ...ring.slice(0, -1)]
  }
  return [...firstLeg, ...firstLeg.map((pairs) => pairs.map(([home, away]) => [away, home] as [FederationTeam | null, FederationTeam | null]))]
}

/**
 * Una competición de la temporada en curso con **jornadas jugadas**: seis equipos a ida y vuelta (diez jornadas, una
 * por semana). Las primeras ya se jugaron, con marcador al azar; la siguiente, la jornada en curso, tiene hora; el
 * resto, sin hora. Las fechas, alrededor de hoy: la última jugada hace tres días y la en curso dentro de cuatro, para
 * que el servidor la marque como tal (`Round.isCurrent`). El primer equipo es el del club, y juega todas.
 *
 * Con `options` (plan R5): un grupo impar con la jornada en la que descansa el del club, todas jugadas, o la jornada
 * en curso sin hora.
 */
export function playedCompetition(
  random: Random,
  of: Season,
  forTeam: Pick<Team, 'category' | 'gender' | 'modality'>,
  today = new Date(),
  options: PlayedOptions = {},
): Competition {
  const odd = options.ownRests !== undefined
  const plays = competition(random, of, forTeam, false, odd ? 5 : 6)
  const base = todayInMadrid(today)
  const teams = plays.teams
  let legs = doubleRoundRobin(odd ? [...teams, null] : teams)
  let played = options.allPlayed ? legs.length : random.int(3, 5)
  if (odd) {
    // El del club descansa en dos jornadas, una por vuelta. Se mueve la de la ida a la que pide el escenario, y la de
    // la vuelta tiene que quedar después de la jornada en curso, para que no se vea.
    const restsOf = (rounds: typeof legs) => rounds.flatMap((pairs, index) => (pairs.some((pair) => pair.includes(teams[0]!) && pair.includes(null)) ? [index] : []))
    const [first] = restsOf(legs)
    for (let attempt = 0; ; attempt++) {
      played = options.allPlayed ? legs.length : random.int(3, 5)
      const target = options.ownRests === 'played' ? random.int(0, played - 2) : options.ownRests === 'lastPlayed' ? played - 1 : played
      const moved = [...legs]
      moved.splice(target, 0, moved.splice(first!, 1)[0]!)
      const visible = restsOf(moved).filter((index) => index <= played)
      if (visible.length === 1 && visible[0] === target) {
        legs = moved
        break
      }
      if (attempt > 50) throw new Error('No se ha podido colocar el descanso del club donde pide el escenario')
    }
  }
  plays.schedule = legs.map((pairs, index) => {
    const number = index + 1
    const date = new Date(base.getTime() + (7 * (number - played) - 3) * DAY)
    const hasTime = number <= played || (number === played + 1 && !options.nextWithoutTime)
    return {
      number,
      date,
      matches: pairs.map(([home, away]): Fixture => {
        if (!home || !away) return home ? { home, away: restTeam('away'), rest: true } : { home: restTeam('home'), away: away!, rest: true }
        return {
          home,
          away,
          ...(hasTime ? { time: random.pick(['09:30', '11:00', '12:15', '16:45', '18:30']) } : {}),
          // El campo, del de casa, sin tirar del azar: así los datos de los escenarios de antes no cambian.
          venue: `CAMPO MUNICIPAL ${home.code}`,
          ...(number <= played ? { score: { home: random.int(0, 4), away: random.int(0, 4) } } : {}),
          // Se sortea igual, para que el resto de la competición sea el mismo, y se quita.
          ...(options.actaFirst && number === played ? { score: undefined } : {}),
        }
      }),
    }
  })
  if (options.actaFirst) plays.actaFirstRound = played
  return plays
}

export interface StandingRow {
  position: number
  team: FederationTeam
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  points: number
}

/**
 * La clasificación tras una jornada, como la da la RFFM: tres puntos la victoria y uno el empate; a igualdad, la
 * diferencia de goles, los goles a favor y el nombre. Vacía si esa jornada no se ha jugado.
 */
export function standingsAfter(plays: Competition, roundNumber: number): StandingRow[] {
  const rounds = plays.schedule ?? []
  const round = rounds.find((r) => r.number === roundNumber)
  if (!round || round.matches.some((m) => !m.score && !m.rest)) return []
  const rows = new Map(plays.teams.map((team) => [team.code, { team, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0 }]))
  for (const { matches } of rounds.filter((r) => r.number <= roundNumber)) {
    for (const { home, away, score } of matches) {
      if (!score) continue // sin jugar, o el descanso
      for (const [team, scored, conceded] of [[home, score.home, score.away], [away, score.away, score.home]] as const) {
        const row = rows.get(team.code)!
        row.played++
        row.goalsFor += scored
        row.goalsAgainst += conceded
        if (scored > conceded) {
          row.won++
          row.points += 3
        } else if (scored === conceded) {
          row.drawn++
          row.points++
        } else {
          row.lost++
        }
      }
    }
  }
  return [...rows.values()]
    .sort((a, b) =>
      b.points - a.points ||
      b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) ||
      b.goalsFor - a.goalsFor ||
      a.team.rawName.localeCompare(b.team.rawName, 'es'))
    .map((row, index) => ({ position: index + 1, ...row }))
}

/** `dd-mm-aaaa`, como escribe las fechas la RFFM. */
export function federationDate(date: Date): string {
  return `${String(date.getUTCDate()).padStart(2, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${date.getUTCFullYear()}`
}


// ── Jugadores de la ficha de equipo de la federación (plan R6, R6.15) ───────────────────────────────────────

// Con las formas de los 46 medidos en dos fichas de verdad (plan R6, decisión 9): en mayúsculas, con tildes, eñe y
// diéresis, nombres compuestos, apellidos con partícula o con guion, y alguno con un solo apellido. En la RFFM la
// mayoría van sin tildes ni eñes, aunque las lleven («FERNANDEZ»): así los publica la federación falsa, salvo cuando
// el escenario pide la marca (`asTheRFFM`, decisión 3 de R6.18). El servidor se las pone con su diccionario (D-123), y
// cada palabra con marca de estas listas está en él tal cual, así que lo guardado es el nombre como se inventó.
// «ÍÑIGO», con tilde, como lo escribe el diccionario desde R6.19.
const givenNames = ['JUAN', 'PABLO', 'HUGO', 'MARIO', 'DANIEL', 'LUCAS', 'DIEGO', 'MARCOS', 'ADRIÁN', 'ÁLVARO', 'IVÁN',
  'RUBÉN', 'JESÚS', 'SAÚL', 'NOÉ', 'JOSÉ MARÍA', 'JUAN CARLOS', 'MIGUEL ÁNGEL', 'IÑAKI', 'ÍÑIGO', 'JOEL', 'NICOLÁS']
const surnameList = ['GARCÍA', 'LÓPEZ', 'MARTÍN', 'SÁNCHEZ', 'PÉREZ', 'GÓMEZ', 'RUIZ', 'DÍAZ', 'MORENO', 'ALONSO',
  'NAVARRO', 'TORRES', 'SANZ', 'VIDAL', 'ROMERO', 'MUÑOZ', 'IBÁÑEZ', 'CASTAÑO', 'PEÑA', 'GÜELL', 'ARGÜELLES',
  'SIGÜENZA', 'DE LA FUENTE', 'DEL RÍO', 'GARCÍA-PATIÑO', 'SAN JOSÉ']

/** Un jugador como lo publica la ficha de equipo de la RFFM: su código y su nombre, «APELLIDOS, NOMBRE». */
export interface FederationPlayer {
  code: string
  /** Tal cual va en la ficha: «GARCÍA DE LA FUENTE, JUAN CARLOS». Puede no valer (`invalidFederationName`). */
  published: string
}

// ── El acta de un partido (plan R7, R7.13) ──────────────────────────────────────────────────────────────────────

/** El código del acta de un partido de una competición inventada: el `codacta` que publica su calendario. */
export function reportCode(competition: Competition, roundNumber: number, matchIndex: number): string {
  return `${competition.federationGroupId}${roundNumber - 1}${matchIndex}`
}

/** Un jugador en el acta: el lado de su equipo, su dorsal, si es titular y, si no lo es, si entra en un cambio. */
export interface ReportPlayer {
  side: 'home' | 'away'
  player: FederationPlayer
  shirt?: number
  starter: boolean
  /** Solo para un suplente: entra en un cambio. */
  cameOn?: boolean
  /** El minuto del cambio en que entra (D-147). Sin él, el acta no lo dice. */
  cameOnAt?: number
  /** A quién sustituye. Sin él, a un titular de su equipo, el primero libre. */
  replaces?: FederationPlayer
}

/**
 * Un gol en el acta, **en la lista del equipo del jugador**, como la RFFM: el de propia puerta va en la lista del que
 * lo mete y suma al otro equipo. Sin `type`, un gol normal. Sin `minute`, el acta no lo dice.
 */
export interface ReportGoal {
  side: 'home' | 'away'
  player: FederationPlayer
  minute?: number
  type?: 'normal' | 'penalti' | 'propia'
}

/**
 * Una tarjeta en el acta, en la lista del equipo del jugador. La doble amarilla, como la RFFM: dos amarillas del mismo
 * jugador, la segunda con `secondYellow`; el servidor la lee como una roja.
 */
export interface ReportCard {
  side: 'home' | 'away'
  player: FederationPlayer
  minute?: number
  type: 'amarilla' | 'roja'
  secondYellow?: boolean
}

/** El acta que publica la federación de un partido. Sin cerrar, la RFFM no publica jugadores ni marcador. */
export interface MatchReport {
  closed: boolean
  players: ReportPlayer[]
  goals: ReportGoal[]
  cards: ReportCard[]
}

/** Una persona inventada, en mayúsculas como la publica la RFFM. */
export interface InventedPerson {
  given: string
  surnames: string
}

/** Sin tildes, diéresis ni eñes: como manda la RFFM la mayoría de los nombres («MUÑOZ» → «MUNOZ»). */
export function withoutAnyMark(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC')
}

/**
 * El nombre como lo publica la ficha de equipo, a la manera de la RFFM (decisión 3 de R6.18): cuatro de cada cinco,
 * sin ninguna marca; con `keepMarks`, tal cual, para los escenarios que piden que la Federación ponga la tilde.
 */
export function asTheRFFM(random: Random, person: InventedPerson, keepMarks = false): string {
  const text = published(person)
  return keepMarks || !random.chance(0.8) ? text : withoutAnyMark(text)
}

/** «APELLIDOS, NOMBRE»: como la escribe la ficha de equipo. */
export function published(person: InventedPerson): string {
  return `${person.surnames}, ${person.given}`
}

/** «NOMBRE APELLIDOS», en mayúsculas: como lo guarda el servidor tras darle la vuelta por la coma. */
export function fullName(person: InventedPerson): string {
  return `${person.given} ${person.surnames}`
}

/** Sin tildes ni diéresis, pero con la eñe: «GÜELL MUÑOZ» → «GUELL MUÑOZ». */
export function withoutMarks(text: string): string {
  return text
    .normalize('NFD')
    // La eñe es una letra (D-120, punto 4): su virgulilla se queda.
    .replace(/([nN])̃/g, '$1')
    .replace(/[̀-ͯ]/g, '')
    .replace(//g, '̃')
    .normalize('NFC')
}

/**
 * «El mismo nombre», como casa la sincronización (D-120, punto 4): en mayúsculas, un solo espacio entre palabras y
 * sin tildes ni diéresis; la eñe, distinta. Para no inventar dos que el servidor tomaría por el mismo.
 */
export function sameNameKey(name: string): string {
  return withoutMarks(name.toLocaleUpperCase('es-ES').trim().replace(/\s+/g, ' '))
}

/** Lo que tiene que llevar el nombre: lo pide el caso del escenario (la tilde que una de las dos partes quita…). */
export type NameMark = 'tilde' | 'diéresis' | 'eñe' | 'ninguna'

const marks: Record<NameMark, (name: string) => boolean> = {
  // Con tilde, pero sin eñe ni diéresis: así quitar la tilde no cambia nada más.
  tilde: (name) => /[ÁÉÍÓÚ]/.test(name) && !/[ÑÜ]/.test(name),
  diéresis: (name) => /Ü/.test(name) && !/Ñ/.test(name),
  eñe: (name) => /Ñ/.test(name),
  ninguna: (name) => /^[A-Z -]+$/.test(name),
}

/**
 * Una persona que no se llama como ninguna de `taken` (con «el mismo nombre» de la sincronización). Con `mark`, su
 * nombre lleva esa marca; sin ella, cualquiera. Uno de cada cinco, con un solo apellido.
 */
export function inventedPerson(random: Random, taken: InventedPerson[] = [], mark?: NameMark): InventedPerson {
  const takenKeys = new Set(taken.map((person) => sameNameKey(fullName(person))))
  for (;;) {
    const first = random.pick(surnameList)
    const second = random.pick(surnameList.filter((s) => s !== first))
    const person = { given: random.pick(givenNames), surnames: random.chance(0.2) ? first : `${first} ${second}` }
    if (mark && !marks[mark](fullName(person))) continue
    if (!takenKeys.has(sameNameKey(fullName(person)))) return person
  }
}

/** Un código de jugador de la RFFM (ocho cifras) que no está en `taken`. */
export function federationPlayerCode(random: Random, taken: FederationPlayer[] = []): string {
  for (;;) {
    const code = String(random.int(10_000_000, 99_999_999))
    if (!taken.some((player) => player.code === code)) return code
  }
}

/** Cómo es un nombre que no vale (D-120, punto 6): los casos del escenario. */
export type InvalidName = 'vacío' | 'de una sola palabra' | 'con un número' | 'con un símbolo' | 'de más de 120 letras'

/**
 * Un nombre de la ficha que no vale, como lo publicaría la federación. El servidor no lo añade y el resumen lo nombra
 * tal cual.
 */
export function invalidFederationName(random: Random, how: InvalidName): string {
  const person = inventedPerson(random)
  switch (how) {
    case 'vacío':
      return ''
    case 'de una sola palabra':
      // Sin coma no hay vuelta que dar: una palabra sola.
      return random.pick(surnameList.filter((s) => !s.includes(' ') && !s.includes('-')))
    case 'con un número':
      return published({ ...person, given: `${person.given} ${random.int(2, 9)}` })
    case 'con un símbolo':
      // Ni guion ni apóstrofo, que sí valen.
      return published({ ...person, given: `${person.given}${random.pick(['*', '#', '@', '!', '?', '+', '/'])}` })
    case 'de más de 120 letras': {
      // Letras y espacios, que son válidos: lo único que falla es el largo (el servidor admite hasta 120).
      let surnames = person.surnames
      while (fullName({ ...person, surnames }).length <= 120) surnames += ` ${random.pick(surnameList)}`
      return published({ ...person, surnames })
    }
  }
}

// ── Un calendario con un descanso, para los partidos de sanción (plan R8, DW-28) ────────────────────────────────

/**
 * Una competición de cinco equipos de la temporada en curso con tres jornadas por jugar desde `fromDay` (un día
 * `AAAA-MM-DD`): a los dos días, el del club juega; a los nueve, descansa (D-105); a los dieciséis, juega otra vez.
 * Devuelve también el día de cada partido del club, para comparar lo que cuenta la web.
 */
export function calendarWithRest(
  random: Random,
  of: Season,
  forTeam: Pick<Team, 'category' | 'gender' | 'modality'>,
  fromDay: string,
): { plays: Competition; ownMatchDays: string[] } {
  const plays = competition(random, of, forTeam, false, 5)
  const [own, t1, t2, t3, t4] = plays.teams as [FederationTeam, FederationTeam, FederationTeam, FederationTeam, FederationTeam]
  const [year, month, day] = fromDay.split('-').map(Number) as [number, number, number]
  const dateIn = (days: number) => new Date(Date.UTC(year, month - 1, day + days))
  const time = () => random.pick(['09:30', '11:00', '12:15', '16:45', '18:30'])
  const match = (home: FederationTeam, away: FederationTeam): Fixture => ({ home, away, time: time(), venue: `CAMPO MUNICIPAL ${home.code}` })
  plays.schedule = [
    { number: 1, date: dateIn(2), matches: [match(own, t1), match(t2, t3), { home: t4, away: restTeam('away'), rest: true }] },
    { number: 2, date: dateIn(9), matches: [{ home: own, away: restTeam('away'), rest: true }, match(t1, t2), match(t3, t4)] },
    { number: 3, date: dateIn(16), matches: [match(t3, own), match(t4, t1), { home: t2, away: restTeam('away'), rest: true }] },
  ]
  const asDay = (date: Date) => date.toISOString().slice(0, 10)
  return { plays, ownMatchDays: [asDay(dateIn(2)), asDay(dateIn(16))] }
}
