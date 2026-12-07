// La carga del acta de la Federación, con la ingesta (plan R7, decisiones 1, 8 a 12; D-125 a D-128, D-131 a D-134). La
// Federación falsa publica el acta del partido como la declara cada escenario, con jugadores inventados; la ingesta es
// la de verdad. Lo cargado se lee por la API: lo apuntado, los goles, las tarjetas, el partido y la plantilla.
import { Given, Then, When } from '@cucumber/cucumber'
import { expectApi } from '../support/club-api.ts'
import { addTeamWithoutCompetition, seasonIdOf } from '../support/club-data.ts'
import {
  addCard,
  addGoal,
  appearancesOf,
  cardsOf,
  goalsOf,
  matchOf,
  passIngestion,
  publish,
  reportLine,
  reportShirt,
  standardReport,
  statusFromReport,
  type ActaMatch,
  type ActaPlayer,
  type Appearance,
  type Card,
  type Goal,
} from '../support/acta.ts'
import { fakeFederation } from '../support/fake-federation.ts'
import {
  currentSeason,
  federationPlayerCode,
  fullName,
  inventedPerson,
  published,
  sameNameKey,
  type FederationPlayer,
  type InventedPerson,
  type MatchReport,
  type ReportPlayer,
} from '../support/invented.ts'
import { becomes } from '../support/look.ts'
import { addPlayer, rosterOf, searchProfiles, shownName, syncRoster, type ScenarioPlayer } from '../support/players.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { matchNamed, theMatch } from './acta.steps.ts'
import { lineupRow } from './acta-convocatoria.steps.ts'
import { ensureLineup, ownTeamId, rivalTeamIdOf } from './acta-shared.ts'
import { theCompetition } from './ficha.steps.ts'
import { theTeam } from './portada.steps.ts'

/** Lo que el escenario guarda de la carga. */
interface Notes {
  /** El jugador del que habla el escenario y su línea del acta. */
  line?: ReportPlayer
  /** El que mi club no tiene, el del otro equipo, el dado de baja, el renombrado. */
  newcomer?: { person: InventedPerson; federation: FederationPlayer }
  other?: { player: ScenarioPlayer; federation: FederationPlayer }
  removed?: ActaPlayer
  renamed?: { player: ScenarioPlayer; federation: FederationPlayer }
  /** Lo que había antes de pasar la ingesta. */
  before?: { appearances: Appearance[]; goals: Goal[]; cards: Card[]; roster: string[]; requests: Record<string, number> }
  /** Lo publicado por la ficha del equipo. */
  rosterPublished?: FederationPlayer[]
  clubGoal?: Goal
  clubCard?: Card
  /** Los minutos del acta del jugador del que habla el escenario: cuándo entra, cuándo sale y cuándo le expulsan. */
  marks?: { cameOn?: number; wentOff?: number; sentOff?: number }
}
const notes = (world: ScenarioWorld) => ((world.data.acta.filled as Notes | undefined) ?? (world.data.acta.filled = {})) as Notes

/** El acta estándar del partido con la plantilla: el punto de partida de cada escenario. */
async function baseReport(world: ScenarioWorld, match: ActaMatch): Promise<MatchReport> {
  await ensureLineup(world, 3)
  return standardReport(world, match, world.data.acta.lineup!)
}

/** La línea del club de un jugador en el acta. */
function lineOf(report: MatchReport, federation: FederationPlayer) {
  return report.players.find((p) => p.player.code === federation.code)
}

/** La línea del jugador de la plantilla del que habla el escenario. */
const whoIs = (world: ScenarioWorld, player: ScenarioPlayer) => world.data.acta.lineup!.find((l) => l.player.id === player.id)!

// ── Los datos ────────────────────────────────────────────────────────────────────────────────────────────────

Given('el equipo no sincronizado tiene un partido jugado sin acta, y ninguno con el acta cargada', async function (this: ScenarioWorld) {
  // El equipo de las actas nunca sincroniza su plantilla: la primera ingesta pide las actas, que salen sin cerrar.
  const { addPlayedMatch } = await import('./acta.steps.ts')
  await addPlayedMatch(this)
})

Given('la Federación publica el acta del partido sin cerrar', async function (this: ScenarioWorld) {
  const report = await baseReport(this, theMatch(this))
  publish(this, theMatch(this), { ...report, closed: false })
})

Given('la Federación cierra el acta del partido por jugar', async function (this: ScenarioWorld) {
  const match = matchNamed(this, 'el partido por jugar')
  publish(this, match, await baseReport(this, match))
})

Given(/^la Federación cierra el acta del partido, y (falla|tarda) en la próxima petición del acta$/, async function (this: ScenarioWorld, how: string) {
  const match = theMatch(this)
  publish(this, match, await baseReport(this, match))
  if (how === 'falla') fakeFederation().failReport(match.code)
  else fakeFederation().holdReport(match.code)
  Object.assign(notes(this), { held: how === 'tarda' })
})

Given('la Federación publica la plantilla del equipo y cierra el acta del partido', async function (this: ScenarioWorld) {
  const people: InventedPerson[] = []
  const players: FederationPlayer[] = []
  for (let i = 0; i < 3; i++) {
    const person = inventedPerson(this.random, people)
    people.push(person)
    players.push({ code: federationPlayerCode(this.random, players), published: published(person) })
  }
  fakeFederation().publishRoster(theCompetition(this), players)
  notes(this).rosterPublished = players
  const match = theMatch(this)
  publish(this, match, {
    closed: true,
    players: players.map((player, i) => ({ side: match.side, player, shirt: i + 1, starter: true })),
    goals: [],
    cards: [],
  })
})

Given('mi club ha dado de baja a un jugador de la plantilla del equipo', async function (this: ScenarioWorld) {
  await ensureLineup(this, 3)
  const removed = this.data.acta.lineup![0]!
  await expectApi(this.club, 'DELETE', `/players/${removed.player.id}`, undefined, 204)
  notes(this).removed = removed
})

Given('otro equipo de mi club tiene un jugador en la plantilla de la temporada en curso', async function (this: ScenarioWorld) {
  const team = await addTeamWithoutCompetition(this.club, this.random, currentSeason(), this.data.teams)
  this.data.teams.push(team)
  this.data.otherTeam = team
  const person = inventedPerson(this.random)
  const player = await addPlayer(this.club, this.random, team, currentSeason(), this.data.players, { person })
  this.data.players.push(player)
  notes(this).other = { player, federation: { code: federationPlayerCode(this.random), published: published(person) } }
})

Given(
  'un jugador de la plantilla tiene en su perfil el código de la Federación y un nombre distinto del de la Federación',
  async function (this: ScenarioWorld) {
    // El código llega al perfil con la sincronización de la plantilla (D-120); después, el club le cambia el nombre.
    const person = inventedPerson(this.random)
    const federation = { code: federationPlayerCode(this.random), published: published(person) }
    fakeFederation().publishRoster(theCompetition(this), [federation])
    await syncRoster(this.club, theTeam(this), currentSeason())
    const seasonId = await seasonIdOf(this.club, currentSeason())
    const synced = (await rosterOf(this.club, theTeam(this), seasonId)).find((p) => sameNameKey(p.fullName) === sameNameKey(fullName(person)))!
    const renamed = inventedPerson(this.random, [person])
    await expectApi(this.club, 'PUT', `/players/${synced.id}`, { fullName: fullName(renamed), birthYear: synced.birthYear, shirtNumber: synced.shirtNumber, position: synced.position }, 200)
    const player = { ...synced, fullName: fullName(renamed), team: theTeam(this), season: currentSeason() } as ScenarioPlayer
    this.data.players.push(player)
    notes(this).renamed = { player, federation }
    this.data.acta.player = player
  },
)

Given('un jugador de la plantilla no tiene código en su perfil y tiene el mismo nombre que en la Federación', async function (this: ScenarioWorld) {
  const [player] = await ensureLineup(this, 1)
  this.data.acta.player = player
})

Given(/^en el partido jugado sin acta hay apuntado un gol del club con su goleador(?:,|\sy) su minuto( y todo el desglose)?$/, async function (this: ScenarioWorld, breakdown: string | undefined) {
  const [scorer] = await ensureLineup(this, 3)
  const goal = await addGoal(this.club, {
    matchId: theMatch(this).id,
    scoringTeamId: ownTeamId(this),
    scorerPlayerId: scorer!.id,
    minute: 30,
    ...(breakdown ? { zone: 'area_chica', attackSide: 'derecha', shotSide: 'izquierda', bodyPart: 'pie_izquierdo', playType: 'tras_corner', comment: 'Rematado de primeras' } : {}),
  })
  notes(this).clubGoal = goal
  this.data.acta.player = scorer
})

Given('en el partido jugado sin acta hay apuntado un gol del rival, sin goleador, en un minuto', async function (this: ScenarioWorld) {
  await ensureLineup(this, 3)
  notes(this).clubGoal = await addGoal(this.club, { matchId: theMatch(this).id, scoringTeamId: await rivalTeamIdOf(this), minute: 40 })
})

Given('en el partido jugado sin acta hay apuntada una amarilla a un jugador, con un comentario', async function (this: ScenarioWorld) {
  const [player] = await ensureLineup(this, 3)
  notes(this).clubCard = await addCard(this.club, {
    playerId: player!.id,
    matchId: theMatch(this).id,
    teamId: ownTeamId(this),
    type: 'amarilla',
    minute: 50,
    comment: 'Protestar',
  })
  this.data.acta.player = player
})

/** Cómo juega el jugador cuando el escenario mira sus minutos (D-147); con «ese jugador», en otro minuto que los suyos. */
const minutesShape =
  /^con (un jugador de la plantilla|ese jugador) como (titular|titular que sale en un cambio|suplente que entra en un cambio|suplente que entra y sale en dos cambios|titular expulsado)( en un minuto distinto de los suyos)?$/

/**
 * Las líneas del acta cuando el escenario mira los minutos: el jugador como dice, los demás de la plantilla titulares,
 * y cada cambio con su minuto y a quién sustituye, para que ningún otro cambio toque al jugador. Los minutos, lejos
 * del principio y del final, y anotados para el Then. La expulsión, una roja con su minuto.
 */
function minutesLines(world: ScenarioWorld, match: ActaMatch, report: MatchReport, [, whose, how]: RegExpExecArray): ReportPlayer[] {
  const lineup = world.data.acta.lineup!
  const who = whose === 'ese jugador' ? whoIs(world, world.data.acta.player!) : lineup[0]!
  world.data.acta.player = who.player
  const others = lineup.filter((l) => l !== who)
  const used: number[] = []
  const line = (l: ActaPlayer): ReportPlayer => {
    const shirt = reportShirt(world, l.player, used)
    used.push(shirt)
    return { side: match.side, player: l.federation, shirt, starter: true }
  }
  // Otro minuto que el que tenía el jugador apuntado, si el escenario lo pide.
  const minute = (from: number, to: number) => {
    for (;;) {
      const m = world.random.int(from, to)
      if (m !== world.data.acta.number) return m
    }
  }
  const mine = line(who)
  const rest = others.map(line)
  const marks: Notes['marks'] = {}
  const comesOn = (l: ReportPlayer, at: number, replaces: FederationPlayer) => Object.assign(l, { starter: false, cameOn: true, cameOnAt: at, replaces })
  if (how === 'titular que sale en un cambio') {
    marks.wentOff = minute(10, 80)
    comesOn(rest[0]!, marks.wentOff, who.federation)
  } else if (how === 'suplente que entra en un cambio') {
    marks.cameOn = minute(10, 80)
    comesOn(mine, marks.cameOn, others[0]!.federation)
  } else if (how === 'suplente que entra y sale en dos cambios') {
    marks.cameOn = minute(10, 40)
    marks.wentOff = minute(50, 80)
    comesOn(mine, marks.cameOn, others[0]!.federation)
    comesOn(rest[1]!, marks.wentOff, who.federation)
  } else if (how === 'titular expulsado') {
    marks.sentOff = minute(10, 80)
    report.cards.push({ side: match.side, player: who.federation, minute: marks.sentOff, type: 'roja' })
  }
  notes(world).line = mine
  notes(world).marks = marks
  world.note(`${how}: ${JSON.stringify(marks)}`)
  return [mine, ...rest, ...report.players.filter((p) => p.side !== match.side)]
}

/** Un titular del club en el acta, el primero. */
const starterOf = (report: MatchReport, side: 'home' | 'away') => report.players.find((p) => p.side === side && p.starter)!

Given(/^la Federación cierra el acta del partido(?:, (con .+|sin ese jugador))?$/, async function (this: ScenarioWorld, what: string | undefined) {
  const match = theMatch(this)
  const report = await baseReport(this, match)
  const rivalSide = match.side === 'home' ? 'away' : 'home'
  const n = notes(this)
  const minute = this.random.int(1, 90)
  const player = this.data.acta.player

  const asTitular = /^con un jugador de la plantilla como (titular|suplente que entra en un cambio|suplente sin cambio) y un dorsal distinto del de la plantilla$/.exec(what ?? '')
  if (asTitular) {
    const who = this.data.acta.lineup![0]!
    this.data.acta.player = who.player
    const how = asTitular[1] === 'titular' ? 'titular' : asTitular[1] === 'suplente sin cambio' ? 'sin cambio' : 'entra'
    const line = reportLine(match.side, who, reportShirt(this, who.player, report.players.map((p) => p.shirt ?? 0)), how)
    report.players = [line, ...report.players.filter((p) => p.player.code !== who.federation.code)]
    // Con un titular delante a quien sustituir.
    if (how === 'entra' && !report.players.some((p) => p.side === match.side && p.starter)) report.players.push(reportLine(match.side, this.data.acta.lineup![1]!, 90, 'titular'))
    n.line = line
  } else if (minutesShape.test(what ?? '')) {
    report.players = minutesLines(this, match, report, minutesShape.exec(what!)!)
  } else if (what === 'con ese jugador como suplente sin cambio') {
    const who = whoIs(this, player!)
    const line = reportLine(match.side, who, reportShirt(this, who.player, []), 'sin cambio')
    report.players = [line, ...report.players.filter((p) => p.player.code !== who.federation.code)]
    n.line = line
  } else if (what === 'sin ese jugador') {
    report.players = report.players.filter((p) => p.player.code !== whoIs(this, player!).federation.code)
  } else if (what === 'con un jugador que mi club no tiene') {
    const person = inventedPerson(this.random, this.data.acta.lineup!.map((l) => l.person))
    const federation = { code: federationPlayerCode(this.random), published: published(person) }
    n.newcomer = { person, federation }
    n.line = { side: match.side, player: federation, shirt: 77, starter: true }
    report.players.push(n.line)
  } else if (what === 'con el jugador del otro equipo') {
    n.line = { side: match.side, player: n.other!.federation, shirt: 78, starter: true }
    report.players.push(n.line)
  } else if (what === 'con el jugador dado de baja') {
    n.line = lineOf(report, n.removed!.federation)
  } else if (what === 'con ese jugador') {
    const federation = n.renamed?.federation ?? whoIs(this, player!).federation
    n.line = { side: match.side, player: federation, shirt: 79, starter: true }
    report.players = [n.line, ...report.players.filter((p) => p.player.code !== federation.code)]
  } else if (what && /^con un gol (normal|de penalti|en propia puerta) de un jugador del club$/.test(what)) {
    const type = what.includes('penalti') ? 'penalti' : what.includes('propia') ? 'propia' : 'normal'
    n.line = starterOf(report, match.side)
    report.goals.push({ side: match.side, player: n.line.player, minute, type })
  } else if (what === 'con un gol del rival') {
    n.line = starterOf(report, rivalSide)
    report.goals.push({ side: rivalSide, player: n.line.player, minute })
  } else if (what === 'con ese gol, del mismo goleador en el mismo minuto' || what === 'con un gol del mismo goleador en otro minuto') {
    const scorer = whoIs(this, player!).federation
    const goalMinute = what.includes('mismo minuto') ? n.clubGoal!.minute! : n.clubGoal!.minute! + 10
    report.goals.push({ side: match.side, player: scorer, minute: goalMinute })
    n.line = lineOf(report, scorer)
  } else if (what === 'con ese gol, del mismo goleador tres minutos después') {
    // El borde del margen (D-167): tres minutos o menos es el mismo gol.
    const scorer = whoIs(this, player!).federation
    report.goals.push({ side: match.side, player: scorer, minute: n.clubGoal!.minute! + 3 })
    n.line = lineOf(report, scorer)
  } else if (what === 'con un gol del rival dos minutos después') {
    n.line = starterOf(report, rivalSide)
    report.goals.push({ side: rivalSide, player: n.line.player, minute: n.clubGoal!.minute! + 2 })
  } else if (what && /^con una tarjeta (amarilla|roja|amarilla y una segunda amarilla) a un jugador del club$/.test(what)) {
    n.line = starterOf(report, match.side)
    if (what.includes('roja')) report.cards.push({ side: match.side, player: n.line.player, minute, type: 'roja' })
    else report.cards.push({ side: match.side, player: n.line.player, minute, type: 'amarilla' })
    if (what.includes('segunda')) report.cards.push({ side: match.side, player: n.line.player, minute: minute + 1, type: 'amarilla', secondYellow: true })
  } else if (what === 'con una amarilla al mismo jugador') {
    n.line = lineOf(report, whoIs(this, player!).federation)
    report.cards.push({ side: match.side, player: n.line!.player, minute: 50, type: 'amarilla' })
  } else if (what === 'con una tarjeta a un jugador del rival') {
    n.line = starterOf(report, rivalSide)
    report.cards.push({ side: rivalSide, player: n.line.player, minute, type: 'amarilla' })
  } else if (what) {
    throw new Error(`No sé cerrar el acta «${what}»`)
  }
  publish(this, match, report)
})

Given('la Federación cambia el acta del partido, con un gol más', async function (this: ScenarioWorld) {
  const match = theMatch(this)
  const report = structuredClone(this.data.acta.report!)
  report.goals.push({ side: match.side, player: starterOf(report, match.side).player, minute: 89 })
  publish(this, match, report)
})

// ── Lo que se hace ───────────────────────────────────────────────────────────────────────────────────────────

When('pasa la ingesta', async function (this: ScenarioWorld) {
  const match = theMatch(this)
  const seasonId = await seasonIdOf(this.club, currentSeason())
  const codes = Object.values(this.data.matches).map((m) => m.code)
  notes(this).before = {
    appearances: await appearancesOf(this.club, match.id),
    goals: await goalsOf(this.club, match.id),
    cards: await cardsOf(this.club, match.id),
    roster: (await rosterOf(this.club, theTeam(this), seasonId)).map((p) => p.id).sort(),
    requests: Object.fromEntries(codes.map((code) => [code, fakeFederation().reportRequests(code)])),
  }
  this.data.acta.startedAt = new Date()
  const held = (this.data.acta.filled as { held?: boolean }).held
  await passIngestion(this, theCompetition(this), !held)
  if (held) await fakeFederation().heldReportArrived(match.code)
})

// ── Lo que se ve, por la API ─────────────────────────────────────────────────────────────────────────────────

const loadedAt = async (world: ScenarioWorld, match: ActaMatch) => (await matchOf(world.club, match.id)).reportLoadedAt ?? null

Then('el partido tiene el acta cargada, con la fecha de ahora', async function (this: ScenarioWorld) {
  await this.check('el acta cargada', async () => {
    const at = await loadedAt(this, theMatch(this))
    if (!at) throw new Error('no está cargada')
    const since = this.data.acta.startedAt!.getTime() - 2_000
    if (new Date(at).getTime() < since || new Date(at).getTime() > Date.now() + 2_000) throw new Error(`se cargó el ${at}`)
  })
})

Then(/^el partido (por jugar )?no tiene el acta cargada$/, async function (this: ScenarioWorld, toPlay: string | undefined) {
  const match = toPlay ? matchNamed(this, 'el partido por jugar') : theMatch(this)
  await this.check('el acta', async () => {
    const at = await loadedAt(this, match)
    if (at) throw new Error(`está cargada (${at})`)
  })
})

Then(/^la Federación no ha recibido ninguna petición del acta del partido( por jugar)?$/, async function (this: ScenarioWorld, toPlay: string | undefined) {
  const match = toPlay ? matchNamed(this, 'el partido por jugar') : theMatch(this)
  const before = notes(this).before!.requests[match.code] ?? 0
  await this.check('las peticiones', async () => {
    const asked = fakeFederation().reportRequests(match.code) - before
    if (asked !== 0) throw new Error(`ha recibido ${asked}`)
  })
})

/** Lo apuntado del partido, del equipo de la página. */
const appearances = async (world: ScenarioWorld) => (await appearancesOf(world.club, theMatch(world).id)).filter((a) => a.teamId === ownTeamId(world))

const sameRows = <T extends { id: string }>(a: T[], b: T[]) => JSON.stringify([...a].sort((x, y) => x.id.localeCompare(y.id))) === JSON.stringify([...b].sort((x, y) => x.id.localeCompare(y.id)))

Then('lo apuntado del partido está como antes de la ingesta', async function (this: ScenarioWorld) {
  await this.check('lo apuntado', async () => {
    if (!sameRows(await appearancesOf(this.club, theMatch(this).id), notes(this).before!.appearances)) throw new Error('ha cambiado')
  })
})

Then('lo apuntado, los goles apuntados y las tarjetas apuntadas del partido están como antes', async function (this: ScenarioWorld) {
  const before = notes(this).before!
  const id = theMatch(this).id
  await this.check('lo apuntado', async () => {
    if (!sameRows(await appearancesOf(this.club, id), before.appearances)) throw new Error('ha cambiado')
  })
  await this.check('los goles', async () => {
    if (!sameRows(await goalsOf(this.club, id), before.goals)) throw new Error('han cambiado')
  })
  await this.check('las tarjetas', async () => {
    if (!sameRows(await cardsOf(this.club, id), before.cards)) throw new Error('han cambiado')
  })
})

Then('la convocatoria del acta tiene a los jugadores del equipo que publica el acta', async function (this: ScenarioWorld) {
  const report = this.data.acta.report!
  const rows = await appearances(this)
  for (const who of this.data.acta.lineup!) {
    const line = lineOf(report, who.federation)
    if (!line) continue
    await this.check(`${who.player.fullName} en el acta`, async () => {
      const row = rows.find((a) => a.playerId === who.player.id)
      if (row?.reportStatus !== statusFromReport(line)) throw new Error(`está ${JSON.stringify(row?.reportStatus ?? 'sin apuntar')}, y se esperaba ${statusFromReport(line)}`)
    })
  }
})

const statusWords: Record<string, Appearance['status']> = { jugado: 'jugado', 'convocado sin minutos': 'convocado_sin_minutos', 'baja médica': 'baja_medica' }

const rowOf = async (world: ScenarioWorld, playerId: string) => (await appearances(world)).find((a) => a.playerId === playerId)

Then(/^lo apuntado tiene al jugador como (jugado|convocado sin minutos), con el dorsal del acta y sin minutos$/, async function (this: ScenarioWorld, state: string) {
  const row = await rowOf(this, this.data.acta.player!.id)
  const line = notes(this).line!
  await this.check('el estado', async () => {
    if (row?.status !== statusWords[state]) throw new Error(`es ${row?.status ?? 'nada'}`)
  })
  await this.check('el dorsal', async () => {
    if (row?.shirtNumber !== line.shirt) throw new Error(`es ${row?.shirtNumber}, y el del acta ${line.shirt}`)
  })
  await this.check('sin minutos', async () => {
    if ((row?.minutes ?? null) !== null) throw new Error(`tiene ${row?.minutes}`)
  })
})

Then(/^la convocatoria del acta tiene al jugador como (jugado|convocado sin minutos)$/, async function (this: ScenarioWorld, state: string) {
  const row = await rowOf(this, this.data.acta.player!.id)
  await this.check('en el acta', async () => {
    if (row?.reportStatus !== statusWords[state]) throw new Error(`es ${row?.reportStatus ?? 'nada'}`)
  })
})

Then('lo apuntado tiene al jugador como jugado, con los minutos que tenía y el dorsal del acta', async function (this: ScenarioWorld) {
  const row = await rowOf(this, this.data.acta.player!.id)
  await this.check('el estado', async () => {
    if (row?.status !== 'jugado') throw new Error(`es ${row?.status ?? 'nada'}`)
  })
  await this.check('los minutos', async () => {
    if (row?.minutes !== this.data.acta.number) throw new Error(`son ${row?.minutes ?? 'ninguno'}, y tenía ${this.data.acta.number}`)
  })
  await this.check('el dorsal', async () => {
    if (row?.shirtNumber !== notes(this).line!.shirt) throw new Error(`es ${row?.shirtNumber}, y el del acta ${notes(this).line!.shirt}`)
  })
})

// Los minutos que calcula la carga (D-147), con la duración del partido que da el servidor (D-145).
Then(
  /^lo apuntado tiene al jugador como jugado, con (la duración del partido|el minuto del cambio|la duración del partido menos el minuto del cambio|los minutos entre sus dos cambios|el minuto de la expulsión)$/,
  async function (this: ScenarioWorld, which: string) {
    const row = await rowOf(this, this.data.acta.player!.id)
    const duration = ((await matchOf(this.club, theMatch(this).id)) as { matchDurationMinutes?: number | null }).matchDurationMinutes
    const marks = notes(this).marks ?? {}
    const expected: Record<string, number | undefined> = {
      'la duración del partido': duration ?? undefined,
      'el minuto del cambio': marks.wentOff,
      'la duración del partido menos el minuto del cambio': duration == null || marks.cameOn === undefined ? undefined : duration - marks.cameOn,
      'los minutos entre sus dos cambios': marks.wentOff === undefined || marks.cameOn === undefined ? undefined : marks.wentOff - marks.cameOn,
      'el minuto de la expulsión': marks.sentOff,
    }
    await this.check('el estado', async () => {
      if (row?.status !== 'jugado') throw new Error(`es ${row?.status ?? 'nada'}`)
    })
    await this.check('los minutos', async () => {
      if (expected[which] === undefined) throw new Error(`no se sabe cuántos esperar: duración ${duration}, minutos del acta ${JSON.stringify(marks)}`)
      if (row?.minutes !== expected[which]) throw new Error(`son ${row?.minutes ?? 'ninguno'}, y se esperaban ${expected[which]}`)
    })
  },
)

Then('lo apuntado tiene al jugador marcado como cambiado por el club', async function (this: ScenarioWorld) {
  const row = await rowOf(this, this.data.acta.player!.id)
  await this.check('la marca', async () => {
    if (!row?.changedFromReport) throw new Error('no está marcado')
  })
})

Then('lo apuntado tiene al jugador con baja médica', async function (this: ScenarioWorld) {
  const row = await rowOf(this, this.data.acta.player!.id)
  await this.check('el estado', async () => {
    if (row?.status !== 'baja_medica') throw new Error(`es ${row?.status ?? 'nada'}`)
  })
})

Then('la convocatoria del acta no tiene al jugador', async function (this: ScenarioWorld) {
  const row = await rowOf(this, this.data.acta.player!.id)
  await this.check('en el acta', async () => {
    if (row?.reportStatus) throw new Error(`lo trae como ${row.reportStatus}`)
  })
})

/** La plantilla del equipo, por la API. */
const roster = async (world: ScenarioWorld) => rosterOf(world.club, theTeam(world), await seasonIdOf(world.club, currentSeason()))

/** El perfil de un nombre, preguntando desde otra plantilla: el buscador quita los de la del equipo. */
async function profileNamed(world: ScenarioWorld, name: string) {
  const other = world.data.otherTeam ?? (world.data.otherTeam = await addTeamWithoutCompetition(world.club, world.random, currentSeason(), world.data.teams))
  const found = await searchProfiles(world.club, name, other.id!, await seasonIdOf(world.club, currentSeason()))
  return found.find((p) => sameNameKey(p.fullName) === sameNameKey(name))
}

Then('la plantilla tiene al jugador nuevo, con el nombre y el código de la Federación', async function (this: ScenarioWorld) {
  const { person, federation } = notes(this).newcomer!
  const name = fullName(person)
  await this.check('en la plantilla', async () => {
    if (!(await roster(this)).some((p) => sameNameKey(p.fullName) === sameNameKey(name))) throw new Error(`no está ${name}`)
  })
  await this.check('su código', async () => {
    const profile = await profileNamed(this, name)
    if (profile?.federationPlayerId !== federation.code) throw new Error(`es ${profile?.federationPlayerId ?? 'ninguno'}`)
  })
})

/** El estado que el acta le da al jugador de la línea del escenario. */
const reportStatus = (world: ScenarioWorld) => statusFromReport(notes(world).line!)

Then(/^lo apuntado tiene al jugador (nuevo )?con el estado que dice el acta$/, async function (this: ScenarioWorld, isNew: string | undefined) {
  const n = notes(this)
  const name = isNew ? fullName(n.newcomer!.person) : n.removed!.player.fullName
  const player = (await roster(this)).find((p) => sameNameKey(p.fullName) === sameNameKey(name))
  await this.check('lo apuntado', async () => {
    if (!player) throw new Error('no está en la plantilla')
    const row = await rowOf(this, player.id)
    if (row?.status !== reportStatus(this)) throw new Error(`es ${row?.status ?? 'nada'}, y el acta dice ${reportStatus(this)}`)
  })
})

Then('la plantilla del equipo no tiene al jugador del otro equipo', async function (this: ScenarioWorld) {
  const other = notes(this).other!.player
  await this.check('la plantilla', async () => {
    if ((await roster(this)).some((p) => p.profileId === other.profileId)) throw new Error('lo tiene')
  })
})

Then('lo apuntado tiene al jugador del otro equipo, con el equipo del partido', async function (this: ScenarioWorld) {
  const other = notes(this).other!.player
  await this.check('lo apuntado', async () => {
    const row = (await appearancesOf(this.club, theMatch(this).id)).find((a) => a.playerId === other.id)
    if (!row) throw new Error('no está')
    if (row.teamId !== ownTeamId(this)) throw new Error('con otro equipo')
  })
})

Then('la plantilla tiene otra vez al jugador', async function (this: ScenarioWorld) {
  const name = notes(this).removed!.player.fullName
  await this.check('la plantilla', async () => {
    if (!(await roster(this)).some((p) => sameNameKey(p.fullName) === sameNameKey(name))) throw new Error(`no está ${name}`)
  })
})

Then('lo apuntado tiene a ese jugador de la plantilla', async function (this: ScenarioWorld) {
  await this.check('lo apuntado', async () => {
    if (!(await rowOf(this, this.data.acta.player!.id))) throw new Error('no está')
  })
})

Then('la plantilla tiene los mismos jugadores que antes de la ingesta', async function (this: ScenarioWorld) {
  await this.check('la plantilla', async () => {
    const now = (await roster(this)).map((p) => p.id).sort()
    if (JSON.stringify(now) !== JSON.stringify(notes(this).before!.roster)) throw new Error(`son ${now.length}, y antes ${notes(this).before!.roster.length}`)
  })
})

Then('el perfil del jugador tiene el código de la Federación', async function (this: ScenarioWorld) {
  const player = this.data.acta.player!
  const code = whoIs(this, player).federation.code
  await this.check('su código', async () => {
    const profile = await profileNamed(this, player.fullName)
    if (profile?.federationPlayerId !== code) throw new Error(`es ${profile?.federationPlayerId ?? 'ninguno'}`)
  })
})

Then('la plantilla tiene a los jugadores que publica la Federación en la plantilla del equipo', async function (this: ScenarioWorld) {
  const keys = new Set((await roster(this)).map((p) => sameNameKey(p.fullName)))
  for (const player of notes(this).rosterPublished!) {
    const [surnames, given] = player.published.split(', ')
    const name = `${given} ${surnames}`
    await this.check(name, async () => {
      if (!keys.has(sameNameKey(name))) throw new Error('no está')
    })
  }
})

Then('la plantilla dice cuándo se sincronizó, con la fecha de ahora', async function (this: ScenarioWorld) {
  const seasonId = await seasonIdOf(this.club, currentSeason())
  const registration = await expectApi<{ rosterSyncedAt?: string | null }>(this.club, 'GET', `/teams/${theTeam(this).id}/registrations/${seasonId}`, undefined, 200)
  await this.check('la sincronización', async () => {
    const at = registration.rosterSyncedAt
    if (!at || new Date(at).getTime() < this.data.acta.startedAt!.getTime() - 2_000) throw new Error(`es ${at ?? 'ninguna'}`)
  })
})

// ── Los goles y las tarjetas cargados ──

/** El jugador de la plantilla de una línea del acta. */
const playerOfLine = (world: ScenarioWorld, line: ReportPlayer) => world.data.acta.lineup!.find((l) => l.federation.code === line.player.code)!.player

async function goalsLike(world: ScenarioWorld, what: string, match: (g: Goal) => boolean, count = 1) {
  await world.check(what, async () => {
    const found = (await goalsOf(world.club, theMatch(world).id)).filter(match)
    if (found.length !== count) throw new Error(`hay ${found.length}, y se esperaba ${count}`)
  })
}

const goalMinute = (world: ScenarioWorld) => world.data.acta.report!.goals[world.data.acta.report!.goals.length - 1]!.minute

Then(/^los goles apuntados tienen el gol del club, con su goleador y (sin tipo de jugada|como penalti), con el minuto del acta$/, async function (this: ScenarioWorld, how: string) {
  const scorer = playerOfLine(this, notes(this).line!)
  const type = how === 'como penalti' ? 'penalti' : null
  await goalsLike(this, 'el gol', (g) => g.scoringTeamId === ownTeamId(this) && g.scorerPlayerId === scorer.id && (g.playType ?? null) === type && g.minute === goalMinute(this) && g.fromReport)
})

// En propia puerta es una marca aparte del tipo de jugada desde la R10 (D-152, enmienda a D-52).
Then('los goles apuntados tienen el gol del rival, en propia puerta y a nombre del jugador del club que lo mete, con el minuto del acta', async function (this: ScenarioWorld) {
  const scorer = playerOfLine(this, notes(this).line!)
  const rival = await rivalTeamIdOf(this)
  await goalsLike(this, 'el gol', (g) => g.scoringTeamId === rival && g.ownGoal === true && g.scorerPlayerId === scorer.id && g.minute === goalMinute(this))
})

Then('los goles apuntados tienen el gol del rival, sin goleador y con el minuto del acta', async function (this: ScenarioWorld) {
  const rival = await rivalTeamIdOf(this)
  await goalsLike(this, 'el gol', (g) => g.scoringTeamId === rival && !g.scorerPlayerId && g.minute === goalMinute(this))
})

Then('los goles apuntados tienen ese gol una sola vez', async function (this: ScenarioWorld) {
  const scorer = this.data.acta.player!
  const minute = notes(this).clubGoal!.minute
  await goalsLike(this, 'el gol', (g) => g.scorerPlayerId === scorer.id && g.minute === minute)
})

Then('el gol conserva el desglose y el comentario que tenía', async function (this: ScenarioWorld) {
  const before = notes(this).clubGoal!
  await this.check('el gol', async () => {
    const now = (await goalsOf(this.club, theMatch(this).id)).find((g) => g.id === before.id)
    if (!now) throw new Error('ya no está')
    for (const field of ['zone', 'attackSide', 'shotSide', 'bodyPart', 'playType', 'comment'] as const) {
      if (now[field] !== before[field]) throw new Error(`${field} es ${JSON.stringify(now[field])}, y era ${JSON.stringify(before[field])}`)
    }
  })
})

/** El gol del club sigue siendo el mismo (su `id`), una sola vez, y con el minuto del acta. */
async function sameGoalWithReportMinute(world: ScenarioWorld, of: (g: Goal) => boolean, minute: number | undefined) {
  const before = notes(world).clubGoal!
  const found = (await goalsOf(world.club, theMatch(world).id)).filter(of)
  await world.check('una sola vez', async () => {
    if (found.length !== 1) throw new Error(`hay ${found.length}`)
  })
  await world.check('el gol del club', async () => {
    if (found[0]?.id !== before.id) throw new Error('no es el que apuntó el club')
  })
  await world.check('el minuto del acta', async () => {
    if (found[0]?.minute !== minute) throw new Error(`tiene el ${found[0]?.minute}, y el acta el ${minute}`)
  })
}

Then('los goles apuntados tienen ese gol una sola vez, con el minuto del acta', async function (this: ScenarioWorld) {
  const scorer = this.data.acta.player!
  await sameGoalWithReportMinute(this, (g) => g.scorerPlayerId === scorer.id, goalMinute(this))
})

Then('los goles apuntados tienen un solo gol del rival, con el minuto del acta', async function (this: ScenarioWorld) {
  const rival = await rivalTeamIdOf(this)
  await sameGoalWithReportMinute(this, (g) => g.scoringTeamId === rival, goalMinute(this))
})

Then(/^lo apuntado tiene al jugador (titular|no titular) del acta$/, async function (this: ScenarioWorld, how: string) {
  const row = await rowOf(this, this.data.acta.player!.id)
  const wanted = how === 'titular'
  await this.check('titular', async () => {
    if ((row?.starter ?? false) !== wanted) throw new Error(`titular es ${row?.starter}`)
  })
  await this.check('titular del acta', async () => {
    if ((row?.reportStarter ?? false) !== wanted) throw new Error(`titular del acta es ${row?.reportStarter}`)
  })
})

/** El jugador de la plantilla que el acta cargada trae de una manera: titular, o suplente que entra. */
function lineupPlayerAs(world: ScenarioWorld, how: 'titular' | 'entra') {
  const lines = world.data.acta.report!.players.filter((p) => (how === 'titular' ? p.starter : p.cameOn))
  const who = world.data.acta.lineup!.find((l) => lines.some((line) => line.player.code === l.federation.code))
  if (!who) throw new Error(`El acta no trae ningún jugador de la plantilla como ${how}`)
  return who.player
}

const starterButton = (world: ScenarioWorld, player: ScenarioPlayer) =>
  lineupRow(world, player).getByRole('button', { name: `Titular, ${shownName(player.fullName)}`, exact: true })

Then('en la fila de un titular del acta, «Titular» está marcado y bloqueado', async function (this: ScenarioWorld) {
  const button = starterButton(this, lineupPlayerAs(this, 'titular'))
  await this.check('marcado', () => becomes(this.page, () => button.getAttribute('aria-pressed'), 'true', 'marcado'))
  await this.check('bloqueado', () => becomes(this.page, () => button.isDisabled(), true, 'bloqueado'))
})

Then('en la fila del suplente del acta que entró en un cambio, «Titular» está sin marcar y no está bloqueado', async function (this: ScenarioWorld) {
  const button = starterButton(this, lineupPlayerAs(this, 'entra'))
  await this.check('sin marcar', () => becomes(this.page, () => button.getAttribute('aria-pressed'), 'false', 'marcado'))
  await this.check('no bloqueado', () => becomes(this.page, () => button.isDisabled(), false, 'bloqueado'))
})

Then('los goles apuntados tienen los dos goles del goleador, cada uno con su minuto', async function (this: ScenarioWorld) {
  const scorer = this.data.acta.player!
  const minute = notes(this).clubGoal!.minute!
  await goalsLike(this, 'el del club', (g) => g.scorerPlayerId === scorer.id && g.minute === minute)
  await goalsLike(this, 'el del acta', (g) => g.scorerPlayerId === scorer.id && g.minute === minute + 10)
})

Then('los goles apuntados del partido son los mismos que antes', async function (this: ScenarioWorld) {
  await this.check('los goles', async () => {
    if (!sameRows(await goalsOf(this.club, theMatch(this).id), notes(this).before!.goals)) throw new Error('han cambiado')
  })
})

const cardKinds: Record<string, { type: 'amarilla' | 'roja'; isSecondYellow: boolean }> = {
  Amarilla: { type: 'amarilla', isSecondYellow: false },
  'Roja directa': { type: 'roja', isSecondYellow: false },
  'Segunda amarilla': { type: 'roja', isSecondYellow: true },
}

const cardsOfPlayer = async (world: ScenarioWorld, playerId: string) => (await cardsOf(world.club, theMatch(world).id)).filter((c) => c.playerId === playerId)

Then(/^las tarjetas apuntadas tienen al jugador con una tarjeta «(Amarilla|Roja directa|Segunda amarilla)», con el minuto del acta$/, async function (this: ScenarioWorld, kind: string) {
  const player = playerOfLine(this, notes(this).line!)
  const lines = this.data.acta.report!.cards
  const minute = lines[lines.length - 1]!.minute
  await this.check('la tarjeta', async () => {
    const found = (await cardsOfPlayer(this, player.id)).filter((c) => c.type === cardKinds[kind]!.type && c.isSecondYellow === cardKinds[kind]!.isSecondYellow && c.minute === minute)
    if (found.length !== 1) throw new Error(`hay ${found.length}`)
  })
})

Then('las tarjetas apuntadas no tienen más tarjetas del jugador', async function (this: ScenarioWorld) {
  const player = playerOfLine(this, notes(this).line!)
  await this.check('las tarjetas', async () => {
    const all = await cardsOfPlayer(this, player.id)
    if (all.length !== 1) throw new Error(`tiene ${all.length}`)
  })
})

Then('las tarjetas apuntadas tienen una sola amarilla del jugador, con el comentario que tenía', async function (this: ScenarioWorld) {
  await this.check('la amarilla', async () => {
    const yellows = (await cardsOfPlayer(this, this.data.acta.player!.id)).filter((c) => c.type === 'amarilla')
    if (yellows.length !== 1) throw new Error(`tiene ${yellows.length}`)
    if (yellows[0]!.comment !== notes(this).clubCard!.comment) throw new Error(`el comentario es ${JSON.stringify(yellows[0]!.comment)}`)
  })
})

Then('las tarjetas apuntadas del partido no tienen ninguna tarjeta', async function (this: ScenarioWorld) {
  await this.check('las tarjetas', async () => {
    const all = await cardsOf(this.club, theMatch(this).id)
    if (all.length !== 0) throw new Error(`hay ${all.length}`)
  })
})
