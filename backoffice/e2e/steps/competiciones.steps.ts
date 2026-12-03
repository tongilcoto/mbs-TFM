// Competiciones: la lista de una temporada y la ventana del nombre y los tramos (plan R9, §3; DW-38, D-51).
// Los tramos de antes de cada escenario y el nombre ya corregido se ponen por la API, nunca por la pantalla que se
// prueba (`replaceSanctionBrackets`, `updateCompetition`).
import { Given, Then, When } from '@cucumber/cucumber'
import { passIngestion } from '../support/acta.ts'
import { expectApi } from '../support/club-api.ts'
import type { Competition } from '../support/invented.ts'
import { currentSeason } from '../support/invented.ts'
import { absent, becomes, shows } from '../support/look.ts'
import type { CompeticionesNotes, ScenarioWorld } from '../support/world.ts'
import { addTeamPlaying, chooseSeason, lastPastSeason, theTeam } from './portada.steps.ts'

const modalityLabels = { futbol_11: 'Fútbol 11', futbol_7: 'Fútbol 7', futbol_sala: 'Fútbol sala', futbol_5: 'Fútbol 5' }

// ── Dónde mirar ──────────────────────────────────────────────────────────────────────────────────────────────

const content = (world: ScenarioWorld) => world.page.getByRole('main')
// La fila de una competición: la que tiene su nombre como cabecera.
const rowNamed = (world: ScenarioWorld, name: string) =>
  content(world)
    .getByRole('row')
    .filter({ has: world.page.getByRole('rowheader', { name, exact: true }) })
// Sus celdas, después de la cabecera: Modalidad, Equipo del club y Tramos de sanción.
const bracketsCell = (world: ScenarioWorld, name: string) => rowNamed(world, name).getByRole('cell').nth(2)
const dialog = (world: ScenarioWorld) => world.page.getByRole('dialog', { name: 'Competición' })
const field = (world: ScenarioWorld, label: 'División' | 'Grupo') => dialog(world).getByLabel(label)
const thresholdsField = (world: ScenarioWorld) => dialog(world).getByLabel('Amarillas que llevan a un partido de sanción')
const preview = (world: ScenarioWorld) => dialog(world).locator('#competition-thresholds-preview')

function theCompetition(world: ScenarioWorld): Competition {
  const competition = world.data.competition
  if (!competition) throw new Error('El equipo del escenario no juega ninguna competición')
  return competition
}

function notes(world: ScenarioWorld): CompeticionesNotes {
  world.data.competiciones ??= {}
  return world.data.competiciones
}

// La categoría con la que empieza el nombre: «Cadete · PRIMERA CADETE · Grupo 4» → «Cadete».
const categoryOf = (competition: Competition) => competition.displayName.split(' · ')[0]!

// ── Los datos ────────────────────────────────────────────────────────────────────────────────────────────────

// Umbrales al azar, de menor a mayor: de uno a cuatro, el primero entre 2 y 6 y cada uno de 1 a 5 más.
function randomThresholds(world: ScenarioWorld, unlike: number[] = []): number[] {
  for (;;) {
    const values: number[] = []
    let last = 0
    for (let i = world.random.int(1, 4); i > 0; i--) {
      last += values.length === 0 ? world.random.int(2, 6) : world.random.int(1, 5)
      values.push(last)
    }
    if (values.join() !== unlike.join()) return values
  }
}

async function putThresholds(world: ScenarioWorld, thresholds: number[]) {
  const id = theCompetition(world).id!
  await expectApi(world.club, 'PUT', `/sanction-brackets?competitionId=${id}`, { thresholds }, 200)
  notes(world).thresholds = thresholds
  world.note(`umbrales guardados ${thresholds.join(', ') || 'ninguno'}`)
}

// Una división y un grupo que no son los que tiene.
function otherName(world: ScenarioWorld, competition: Competition): { division: string; group: string } {
  const division = `${world.random.pick(['TERCERA', 'CUARTA', 'AUTONÓMICA'])} CORREGIDA ${world.random.int(1, 99)}`
  const group = `Grupo ${world.random.int(100, 999)}`
  if (division === competition.division || group === competition.group) return otherName(world, competition)
  return { division, group }
}

Given('en la temporada en curso de mi club juegan dos equipos', async function (this: ScenarioWorld) {
  await addTeamPlaying(this, currentSeason())
  const first = theCompetition(this)
  await addTeamPlaying(this, currentSeason())
  notes(this).current = [first, theCompetition(this)]
})

Given('en la temporada en curso de mi club juega un equipo en una competición sin tramos', async function (this: ScenarioWorld) {
  await addTeamPlaying(this, currentSeason())
  notes(this).thresholds = []
})

Given('en la temporada en curso de mi club juega un equipo en una competición con tramos', async function (this: ScenarioWorld) {
  await addTeamPlaying(this, currentSeason())
  await putThresholds(this, randomThresholds(this))
})

Given(
  'en la temporada en curso de mi club juega un equipo en una competición con la división y el grupo corregidos',
  async function (this: ScenarioWorld) {
    await addTeamPlaying(this, currentSeason())
    const competition = theCompetition(this)
    const { division, group } = otherName(this, competition)
    await expectApi(this.club, 'PATCH', `/competitions/${competition.id}`, { divisionLabel: division, groupLabel: group }, 200)
    Object.assign(notes(this), { division, group })
    this.note(`corregida a «${division} · ${group}»`)
  },
)

When('pasa la ingesta de la competición', async function (this: ScenarioWorld) {
  await passIngestion(this, theCompetition(this))
})

// ── Abrir la pantalla y la ventana ───────────────────────────────────────────────────────────────────────────

async function openCompetitions(world: ScenarioWorld, path = '/competiciones') {
  await world.page.goto(world.clubUrl(path))
  await world.page.locator('h1').first().waitFor()
  await content(world).getByRole('status').filter({ hasText: 'Cargando' }).waitFor({ state: 'detached' })
}

async function openDialog(world: ScenarioWorld) {
  await openCompetitions(world)
  await rowNamed(world, theCompetition(world).displayName).getByRole('button').click()
  await dialog(world).waitFor()
}

When('pulso el enlace {string} del menú', async function (this: ScenarioWorld, name: string) {
  await this.page.getByRole('navigation', { name: 'Menú principal' }).getByRole('link', { name, exact: true }).click()
})

When('abro Competiciones', async function (this: ScenarioWorld) {
  await openCompetitions(this)
})

Given('estoy en Competiciones', async function (this: ScenarioWorld) {
  await openCompetitions(this)
})

Given('estoy en Competiciones, en la ventana de la competición', async function (this: ScenarioWorld) {
  await openDialog(this)
})

When('abro la ventana de la competición en Competiciones', async function (this: ScenarioWorld) {
  await openDialog(this)
})

When('elijo la temporada pasada en el selector de Competiciones', async function (this: ScenarioWorld) {
  await chooseSeason(this, lastPastSeason(this).label)
})

// ── Escribir en la ventana ───────────────────────────────────────────────────────────────────────────────────

async function writeName(world: ScenarioWorld) {
  const { division, group } = otherName(world, theCompetition(world))
  Object.assign(notes(world), { division, group })
  await field(world, 'División').fill(division)
  await field(world, 'Grupo').fill(group)
}

async function writeThresholds(world: ScenarioWorld, values: number[]) {
  notes(world).written = values
  await thresholdsField(world).fill(values.join(', '))
}

Given(
  'en Competiciones, en la ventana de la competición, he escrito una división y un grupo distintos de los que tiene',
  async function (this: ScenarioWorld) {
    await openDialog(this)
    await writeName(this)
  },
)

Given(
  'en Competiciones, en la ventana de la competición, he escrito otra división y unos umbrales de menor a mayor',
  async function (this: ScenarioWorld) {
    await openDialog(this)
    await writeName(this)
    await writeThresholds(this, randomThresholds(this, notes(this).thresholds))
  },
)

Given(
  'en Competiciones, en la ventana de la competición, he escrito otros umbrales de menor a mayor',
  async function (this: ScenarioWorld) {
    await openDialog(this)
    await writeThresholds(this, randomThresholds(this, notes(this).thresholds))
  },
)

Given(/^en Competiciones, en la ventana de la competición, he vaciado «(División|Grupo)»$/, async function (
  this: ScenarioWorld,
  label: 'División' | 'Grupo',
) {
  await openDialog(this)
  await field(this, label).fill('')
})

Given('en Competiciones, en la ventana de la competición, he vaciado el campo de los tramos', async function (this: ScenarioWorld) {
  await openDialog(this)
  await thresholdsField(this).fill('')
})

// Uno de cada clase que la ventana no lee (D-51): la regla entera está en las pruebas de piezas.
Given(
  /^en Competiciones, en la ventana de la competición, he escrito unos umbrales (con uno menor que el anterior|con uno repetido|con un cero|con algo que no es un número)$/,
  async function (this: ScenarioWorld, how: string) {
    await openDialog(this)
    const value = this.random.int(5, 12)
    const text = {
      'con uno menor que el anterior': `${value}, ${this.random.int(1, value - 1)}`,
      'con uno repetido': `${value}, ${value}`,
      'con un cero': `0, ${value}`,
      'con algo que no es un número': `${value}, ${this.random.pick(['diez', 'quince', 'x'])}`,
    }[how]!
    this.note(`umbrales escritos «${text}»`)
    await thresholdsField(this).fill(text)
  },
)

When('escribo unos umbrales de menor a mayor en el campo de los tramos', async function (this: ScenarioWorld) {
  await writeThresholds(this, randomThresholds(this))
})

When('vacío el campo de los tramos', async function (this: ScenarioWorld) {
  await thresholdsField(this).fill('')
})

When('pulso el botón {string} de la ventana de la competición', async function (this: ScenarioWorld, name: string) {
  await dialog(this).getByRole('button', { name, exact: true }).click()
})

// ── La lista ─────────────────────────────────────────────────────────────────────────────────────────────────

// «Se abre» y no «estoy en»: ese texto es el Given que abre la pantalla, y Cucumber no distingue Given de Then.
Then('se abre Competiciones', async function (this: ScenarioWorld) {
  await this.check('la dirección', () =>
    becomes(this.page, async () => new URL(this.page.url()).pathname, '/competiciones', 'el camino'),
  )
  await this.check('el título', () =>
    shows(this.page.getByRole('heading', { level: 1, name: 'Competiciones' }), 'el título «Competiciones»'),
  )
})

Then('Competiciones tiene la fila de la competición de cada equipo de la temporada en curso', async function (this: ScenarioWorld) {
  for (const competition of notes(this).current ?? []) {
    await this.check(competition.displayName, () =>
      shows(rowNamed(this, competition.displayName), `la fila de «${competition.displayName}»`),
    )
  }
})

Then('Competiciones no tiene la fila de la competición de la temporada pasada', async function (this: ScenarioWorld) {
  const past = theCompetition(this)
  await this.check('la de la temporada pasada', () => absent(rowNamed(this, past.displayName), `la fila de «${past.displayName}»`))
})

Then('Competiciones tiene la fila de la competición del equipo de la temporada pasada', async function (this: ScenarioWorld) {
  const past = theCompetition(this)
  await this.check('la de la temporada pasada', () => shows(rowNamed(this, past.displayName), `la fila de «${past.displayName}»`))
})

Then('Competiciones dice que no hay competiciones en la temporada en curso', async function (this: ScenarioWorld) {
  const text = `No hay competiciones en la temporada ${currentSeason().label}.`
  await this.check('el mensaje', () => shows(content(this).getByText(text, { exact: true }), `«${text}»`))
})

Then('la fila de la competición tiene su {string}', async function (this: ScenarioWorld, what: string) {
  const competition = theCompetition(this)
  if (what === 'nombre') {
    await this.check('el nombre', () => shows(rowNamed(this, competition.displayName), `la fila de «${competition.displayName}»`))
  } else if (what === 'modalidad') {
    const label = modalityLabels[competition.modality]
    await this.check('la modalidad', () =>
      shows(rowNamed(this, competition.displayName).getByRole('cell', { name: label, exact: true }), `«${label}» en su fila`),
    )
  } else {
    throw new Error(`No sé mirar «${what}» en la fila de la competición`)
  }
})

Then('la fila de la competición tiene el nombre del equipo de mi club', async function (this: ScenarioWorld) {
  const name = theTeam(this).name
  await this.check('el equipo', () =>
    shows(rowNamed(this, theCompetition(this).displayName).getByRole('cell', { name, exact: true }), `«${name}» en su fila`),
  )
})

Then('la columna «Tramos de sanción» de la fila de la competición dice {string}', async function (this: ScenarioWorld, text: string) {
  const name = theCompetition(this).displayName
  await this.check('los tramos', () =>
    becomes(this.page, async () => (await bracketsCell(this, name).textContent())?.trim(), text, `los tramos de «${name}»`),
  )
})

async function bracketsSay(world: ScenarioWorld, values: number[]) {
  const name = theCompetition(world).displayName
  const expected = values.join(' · ')
  await world.check('los tramos', () =>
    becomes(world.page, async () => (await bracketsCell(world, name).textContent())?.trim(), expected, `los tramos de «${name}»`),
  )
}

Then('la columna «Tramos de sanción» de la fila de la competición dice sus umbrales, separados por « · »', async function (this: ScenarioWorld) {
  await bracketsSay(this, notes(this).thresholds ?? [])
})

Then('la columna «Tramos de sanción» de la fila de la competición dice los umbrales nuevos, separados por « · »', async function (this: ScenarioWorld) {
  await bracketsSay(this, notes(this).written ?? [])
})

function correctedName(world: ScenarioWorld): string {
  const { division, group } = notes(world)
  return `${categoryOf(theCompetition(world))} · ${division} · ${group}`
}

Then('la fila de la competición tiene el nombre con la división y el grupo nuevos', async function (this: ScenarioWorld) {
  const name = correctedName(this)
  await this.check('el nombre', () => shows(rowNamed(this, name), `la fila de «${name}»`))
})

Then('la fila de la competición tiene el nombre que tenía', async function (this: ScenarioWorld) {
  const name = theCompetition(this).displayName
  await this.check('el nombre', () => shows(rowNamed(this, name), `la fila de «${name}»`))
})

Then(
  'la fila de la competición en Competiciones tiene el nombre con la división y el grupo corregidos',
  async function (this: ScenarioWorld) {
    await openCompetitions(this)
    const name = correctedName(this)
    await this.check('el nombre', () => shows(rowNamed(this, name), `la fila de «${name}»`))
  },
)

// La portada se mira después de que la ventana haya acabado de guardar (se cierra al acabar).
Then(
  'la fila del equipo en la portada tiene el nombre de la competición con la división y el grupo nuevos',
  async function (this: ScenarioWorld) {
    await dialog(this).waitFor({ state: 'detached' })
    await this.page.goto(this.clubUrl())
    await this.page.locator('main').getByRole('status').filter({ hasText: 'Cargando' }).waitFor({ state: 'detached' })
    const { division, group } = notes(this)
    const name = `${division} · ${group}`
    const team = theTeam(this).name
    const teamRow = this.page
      .getByRole('row')
      .filter({ has: this.page.getByRole('rowheader', { name: team, exact: true }) })
    await this.check('la competición en la portada', () =>
      shows(teamRow.getByRole('cell', { name, exact: true }), `«${name}» en la fila del ${team}`),
    )
  },
)

// ── La ventana ───────────────────────────────────────────────────────────────────────────────────────────────

Then('la ventana de la competición sigue abierta', async function (this: ScenarioWorld) {
  await this.check('la ventana', () => shows(dialog(this), 'la ventana «Competición»'))
})

Then(/^la ventana de la competición avisa bajo «(División|Grupo)» de que no puede quedar vacío$/, async function (
  this: ScenarioWorld,
  label: 'División' | 'Grupo',
) {
  const id = label === 'División' ? 'competition-division-error' : 'competition-group-error'
  await this.check(`el aviso de «${label}»`, () =>
    shows(dialog(this).locator(`#${id}`).getByText('No puede quedar vacío'), `«No puede quedar vacío» bajo «${label}»`),
  )
})

Then('la ventana de la competición avisa bajo el campo de los tramos de que van de menor a mayor', async function (this: ScenarioWorld) {
  await this.check('el aviso de los tramos', () =>
    shows(dialog(this).locator('#competition-thresholds-error').getByText('de menor a mayor'), '«de menor a mayor» bajo el campo'),
  )
})

Then('la ventana de la competición dice {string}', async function (this: ScenarioWorld, text: string) {
  await this.check(`«${text}»`, () => shows(dialog(this).getByText(text), `«${text}» en la ventana`))
})

Then(
  'debajo del campo de los tramos dice cada tramo, «De 0 a» el primer umbral y cada uno desde el anterior más uno',
  async function (this: ScenarioWorld) {
    const values = notes(this).written ?? []
    const expected = values.map((value, i) => `${i === 0 ? 'De' : 'de'} ${i === 0 ? 0 : values[i - 1]! + 1} a ${value}`).join(' · ')
    await this.check('los tramos que salen', () =>
      becomes(this.page, async () => (await preview(this).textContent())?.trim(), expected, 'lo que dice debajo'),
    )
  },
)

Then('debajo del campo de los tramos dice {string}', async function (this: ScenarioWorld, text: string) {
  await this.check(`«${text}»`, () =>
    becomes(this.page, async () => (await preview(this).textContent())?.trim(), text, 'lo que dice debajo'),
  )
})
