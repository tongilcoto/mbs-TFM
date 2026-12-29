// La pantalla Club (plan R14, §3; DW-63, D-177): los nombres, «Así se verá» y el escudo. Lo de antes se pone por la
// API, y lo guardado se lee por la API (support/crests.ts).
import { Given, Then, When } from '@cucumber/cucumber'
import {
  crestColors,
  crestFile,
  lookInside,
  notACrest,
  putCrest,
  readClub,
  type ClubNotes,
  type CrestFile,
} from '../support/crests.ts'
import { setShortName } from '../support/club-data.ts'
import { ownName } from '../support/expected.ts'
import { clubName } from '../support/invented.ts'
import { becomes, contains, shows } from '../support/look.ts'
import { pathOf, type PickedFile } from '../support/players.ts'
import type { ScenarioWorld } from '../support/world.ts'
import { openFicha, theCompetition } from './ficha.steps.ts'
import { content, theTeam } from './portada.steps.ts'

type NameField = 'Nombre' | 'Nombre corto'
const dataOf = { Nombre: 'name', 'Nombre corto': 'shortName' } as const
const fieldOf = { nombre: 'Nombre', 'nombre corto': 'Nombre corto' } as const

const notes = (world: ScenarioWorld): ClubNotes => (world.data.club ??= {})

/** El club como estaba al abrir la pantalla: «el nombre de mi club», «el que tenía». */
function before(world: ScenarioWorld) {
  const club = notes(world).before
  if (!club) throw new Error('El escenario no ha abierto Club')
  return club
}

// ── La pantalla ──────────────────────────────────────────────────────────────────────────────────────────────

const field = (world: ScenarioWorld, label: NameField) => content(world).getByRole('textbox', { name: `${label} (obligatorio)`, exact: true })
const button = (world: ScenarioWorld, name: string) => content(world).getByRole('button', { name, exact: true })
const section = (world: ScenarioWorld, name: string) => content(world).getByRole('region', { name, exact: true })
const crestSection = (world: ScenarioWorld) => section(world, 'Escudo')
const header = (world: ScenarioWorld) => world.page.getByRole('banner')
const headerCrest = (world: ScenarioWorld) => header(world).locator('img')

async function openClub(world: ScenarioWorld) {
  notes(world).before = await readClub(world.club)
  await world.page.goto(world.clubUrl('/club'))
  await field(world, 'Nombre').waitFor()
}

/** Un nombre de club que no es ninguno de los que tiene ni de los ya escritos. */
function anotherName(world: ScenarioWorld): string {
  const { before: club, name, shortName } = notes(world)
  for (;;) {
    const candidate = clubName(world.random)
    if (![club?.name, club?.shortName, name, shortName].includes(candidate)) return candidate
  }
}

async function write(world: ScenarioWorld, label: NameField) {
  const text = anotherName(world)
  notes(world)[dataOf[label]] = text
  world.note(`«${label}» escrito: «${text}»`)
  await field(world, label).fill(text)
}

Given('mi club tiene un nombre corto distinto de su nombre', async function (this: ScenarioWorld) {
  notes(this).before = await readClub(this.club)
  const shortName = anotherName(this)
  await setShortName(this.club, shortName)
  this.note(`nombre corto «${shortName}»`)
})

for (const step of ['abro Club', 'estoy en Club']) {
  Given(step, async function (this: ScenarioWorld) {
    await openClub(this)
  })
}

Then('se abre Club', async function (this: ScenarioWorld) {
  await this.check('la dirección', () => becomes(this.page, async () => new URL(this.page.url()).pathname, '/club', 'el camino'))
  await this.check('el título', () => shows(this.page.getByRole('heading', { level: 1, name: 'Club', exact: true }), 'el título «Club»'))
})

Then('Club dice la dirección de mi club, su federación y lo que publica', async function (this: ScenarioWorld) {
  for (const [title, text] of [
    ['Dirección', this.club.slug],
    ['Federación', 'Real Federación de Fútbol de Madrid (RFFM)'],
    ['La federación publica', 'Clasificación por jornada, goleadores, plantillas'],
  ] as const) {
    const value = section(this, 'De solo lectura').locator('dt').filter({ hasText: new RegExp(`^${title}$`) }).locator('xpath=following-sibling::dd[1]')
    await this.check(`«${title}»`, () => becomes(this.page, () => value.innerText(), text, `«${title}»`))
  }
})

// ── Los nombres ──────────────────────────────────────────────────────────────────────────────────────────────

Given(/^en Club he escrito un (nombre|nombre corto) distinto del que tiene$/, async function (this: ScenarioWorld, what: keyof typeof fieldOf) {
  await openClub(this)
  await write(this, fieldOf[what])
})

Given('en Club he escrito un nombre y un nombre corto distintos de los que tiene', async function (this: ScenarioWorld) {
  await openClub(this)
  await write(this, 'Nombre')
  await write(this, 'Nombre corto')
})

Given(/^en Club he vaciado el campo «(Nombre|Nombre corto)»$/, async function (this: ScenarioWorld, label: NameField) {
  await openClub(this)
  await field(this, label).fill('')
})

When(/^escribo un (?:nombre|nombre corto) distinto del que tiene en el campo «(Nombre|Nombre corto)» de Club$/, async function (this: ScenarioWorld, label: NameField) {
  await write(this, label)
})

When('pulso el botón {string} de Club', async function (this: ScenarioWorld, name: string) {
  await button(this, name).click()
})

Then('el botón {string} de Club está apagado', async function (this: ScenarioWorld, name: string) {
  await this.check(`«${name}»`, async () => {
    await shows(button(this, name), `el botón «${name}»`)
    await becomes(this.page, () => button(this, name).isDisabled(), true, `que «${name}» esté apagado`)
  })
})

Then(/^el campo «(Nombre|Nombre corto)» de Club tiene el (?:nombre|nombre corto) de mi club$/, async function (this: ScenarioWorld, label: NameField) {
  await this.check(`«${label}»`, () => becomes(this.page, () => field(this, label).inputValue(), before(this)[dataOf[label]], `«${label}»`))
})

Then('la cabecera dice el nombre corto nuevo', async function (this: ScenarioWorld) {
  const text = notes(this).shortName!
  await this.check('la cabecera', () => shows(header(this).getByText(text, { exact: true }), `«${text}» en la cabecera`))
})

Then('la pestaña del navegador dice {string} y el nombre corto nuevo', async function (this: ScenarioWorld, screen: string) {
  await this.check('la pestaña', () => becomes(this.page, () => this.page.title(), `${screen} · ${notes(this).shortName!}`, 'la pestaña'))
})

Then('el club, leído del servidor, tiene el nombre corto nuevo', async function (this: ScenarioWorld) {
  await this.check('el nombre corto guardado', () =>
    becomes(this.page, async () => (await readClub(this.club)).shortName, notes(this).shortName!, 'el nombre corto'),
  )
})

Then(/^el club, leído del servidor, tiene el (nombre|nombre corto|nombre y el nombre corto) que tenía$/, async function (this: ScenarioWorld, what: string) {
  const now = await readClub(this.club)
  for (const label of ['Nombre', 'Nombre corto'] as const) {
    if (what !== 'nombre y el nombre corto' && fieldOf[what as keyof typeof fieldOf] !== label) continue
    await this.check(`«${label}» guardado`, async () => {
      const [seen, expected] = [now[dataOf[label]], before(this)[dataOf[label]]]
      if (seen !== expected) throw new Error(`es «${seen}», y se esperaba «${expected}»`)
    })
  }
})

Then(/^Club avisa bajo «(Nombre|Nombre corto)» de que no puede quedar vacío$/, async function (this: ScenarioWorld, label: NameField) {
  const [id, text] = label === 'Nombre' ? ['club-name-error', 'Escribe el nombre'] : ['club-short-name-error', 'Escribe el nombre corto']
  await this.check(`el aviso de «${label}»`, () => shows(content(this).locator(`#${id}`).getByText(text, { exact: true }), `«${text}» bajo «${label}»`))
})

Then(
  'en la pestaña Resultados de la ficha del equipo, sus partidos llevan el nombre nuevo con la letra del equipo',
  async function (this: ScenarioWorld) {
    // Hasta que se ha guardado: si no, la ficha se abriría antes.
    await this.page.getByRole('status').getByText('Guardado', { exact: true }).waitFor()
    await openFicha(this)
    const name = ownName(theTeam(this), notes(this).name!)
    // Todos contra todos, a una vuelta y sin jugar: el equipo tiene un partido con cada rival.
    const expected = theCompetition(this).teams.length - 1
    const cells = this.page.getByRole('region', { name: 'Resultados' }).getByRole('table').getByText(name, { exact: true })
    await this.check(`«${name}» en cada partido`, () => becomes(this.page, () => cells.count(), expected, 'el número de partidos con el nombre nuevo'))
  },
)

// ── «Así se verá» ────────────────────────────────────────────────────────────────────────────────────────────

const previewRows = (world: ScenarioWorld) => section(world, 'Así se verá').getByRole('listitem')

// Cómo empieza la fila de cada sitio.
const places: Record<string, string> = {
  'la cabecera': 'La cabecera',
  'la pestaña': 'La pestaña del navegador',
  'la ficha del jugador': 'La ficha del jugador',
  'los refuerzos': 'Los refuerzos de un equipo',
  'la búsqueda de jugadores': 'La búsqueda de jugadores',
  'la ficha de un equipo que no jugó la temporada': 'La ficha de un equipo en una temporada que no jugó',
  'los avisos': 'Los avisos al sincronizar',
  'los marcadores': 'Los marcadores',
}

async function readPreview(world: ScenarioWorld) {
  return previewRows(world).evaluateAll((rows) =>
    rows.map((li) => ({ text: li.textContent!.replace(/\s+/g, ' ').trim(), marks: Array.from(li.querySelectorAll('mark'), (m) => m.textContent!) })))
}

/** Los sitios que nombra el paso, para que el siguiente sepa cuáles son «las demás filas». */
const named = new WeakMap<ScenarioWorld, string[]>()

Then(/^«Así se verá» lleva el (nombre|nombre corto) nuevo, marcado, en (.+)$/, async function (this: ScenarioWorld, what: keyof typeof fieldOf, where: string) {
  const starts = where.trim().split(/, | y /).map((place) => {
    if (!places[place]) throw new Error(`No sé qué fila de «Así se verá» es «${place}»`)
    return places[place]
  })
  named.set(this, starts)
  const text = notes(this)[dataOf[fieldOf[what]]]!
  await previewRows(this).locator('mark').first().waitFor()
  const rows = await readPreview(this)
  for (const start of starts) {
    await this.check(`«${start}»`, async () => {
      const row = rows.find((r) => r.text.startsWith(start))
      if (!row) throw new Error('no hay esa fila')
      // La cabecera sale dos veces, una por modo.
      const expected = start === places['la cabecera'] ? `${text} | ${text}` : text
      if (row.marks.join(' | ') !== expected) throw new Error(`tiene marcado «${row.marks.join(' | ')}», y se esperaba «${expected}»`)
    })
  }
})

Then('las demás filas de «Así se verá» no llevan nada marcado', async function (this: ScenarioWorld) {
  const others = (await readPreview(this)).filter((row) => !named.get(this)!.some((start) => row.text.startsWith(start)))
  if (others.length === 0) throw new Error('«Así se verá» no tiene más filas')
  for (const row of others) {
    await this.check(`«${row.text}»`, async () => {
      if (row.marks.length > 0) throw new Error(`tiene marcado «${row.marks.join(' | ')}»`)
    })
  }
})

// ── El escudo ────────────────────────────────────────────────────────────────────────────────────────────────

// El club de cada escenario se crea sin escudo: aquí se comprueba.
Given('mi club no tiene escudo', async function (this: ScenarioWorld) {
  if ((await readClub(this.club)).crestUrl) throw new Error('El club del escenario ya tiene escudo')
})

Given('mi club tiene escudo', async function (this: ScenarioWorld) {
  await putCrest(this.club)
  notes(this).picked = 'escudo.png'
})

/** Pulsa el botón y elige el fichero en la ventana del ordenador que se abre. */
async function pick(world: ScenarioWorld, label: string, file: string | PickedFile) {
  const chooser = world.page.waitForEvent('filechooser')
  await crestSection(world).getByRole('button', { name: label, exact: true }).click()
  await (await chooser).setFiles(file)
}

When(/^elijo un escudo (PNG|PDF) transparente con «(Poner escudo)»$/, async function (this: ScenarioWorld, type: 'PNG' | 'PDF', label: string) {
  const name: CrestFile = type === 'PNG' ? 'escudo.png' : 'escudo.pdf'
  notes(this).picked = name
  await pick(this, label, crestFile(name))
})

When('elijo con «Poner escudo» un fichero que no es una imagen ni un PDF', async function (this: ScenarioWorld) {
  await pick(this, 'Poner escudo', notACrest)
})

When('pulso el botón {string} del escudo de Club', async function (this: ScenarioWorld, name: string) {
  await crestSection(this).getByRole('button', { name, exact: true }).click()
})

/** El camino del escudo guardado; cada lectura firma la dirección de nuevo, pero el fichero es el mismo. */
async function savedCrestPath(world: ScenarioWorld): Promise<string> {
  const { crestUrl } = await readClub(world.club)
  return crestUrl ? pathOf(crestUrl) : 'ninguno'
}

/** Que por dentro sea el fichero elegido: su color, opaco, en el centro. */
function isThePicked(world: ScenarioWorld, center: number[]) {
  const [color, alpha] = [crestColors[notes(world).picked!], center[3]]
  if (alpha !== 255 || color.some((value, i) => Math.abs(value - center[i]!) > 3)) {
    throw new Error(`el color del centro es ${center.join(', ')}, y se esperaba ${color.join(', ')}, 255`)
  }
}

Then('la cabecera tiene el escudo nuevo', async function (this: ScenarioWorld) {
  await this.check('el escudo de la cabecera', async () => {
    await shows(headerCrest(this), 'el escudo en la cabecera')
    const src = (await headerCrest(this).getAttribute('src'))!
    const saved = await savedCrestPath(this)
    if (pathOf(src) !== saved) throw new Error(`es «${pathOf(src)}», y el guardado es «${saved}»`)
    await becomes(this.page, () => headerCrest(this).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), true, 'que esté cargado')
    isThePicked(this, (await lookInside(this.page, src)).center)
  })
})

Then('el escudo del club, leído del servidor, es un PNG con el fondo transparente y sin el margen vacío', async function (this: ScenarioWorld) {
  const { crestUrl } = await readClub(this.club)
  const look = await lookInside(this.page, crestUrl!)
  this.note(`escudo guardado: ${look.width} × ${look.height}`)
  await this.check('un PNG', async () => {
    if (!look.isPng) throw new Error('lo que sirve el servidor no es un PNG')
  })
  await this.check('el fondo transparente', async () => {
    if (look.corners.some((alpha) => alpha !== 0)) throw new Error(`la opacidad de las esquinas es ${look.corners.join(', ')}, y se esperaba 0`)
  })
  // Un punto de más por lado, por el redondeo al recortar.
  await this.check('sin margen', async () => {
    if (look.margins.some((margin) => margin > 1)) throw new Error(`hay un margen de ${look.margins.join(', ')} puntos por lado`)
  })
})

Then('la cabecera no tiene escudo', async function (this: ScenarioWorld) {
  await this.check('la cabecera', async () => {
    await becomes(this.page, () => headerCrest(this).count(), 0, 'el número de escudos de la cabecera')
    await shows(header(this).getByText(before(this).shortName, { exact: true }), 'el nombre corto en la cabecera')
  })
})

Then('el club, leído del servidor, no tiene escudo', async function (this: ScenarioWorld) {
  await this.check('el escudo guardado', () => becomes(this.page, () => savedCrestPath(this), 'ninguno', 'el escudo'))
})

Then('la muestra {string} tiene el escudo y el nombre corto de mi club', async function (this: ScenarioWorld, name: string) {
  const sample = crestSection(this).getByRole('figure', { name, exact: true })
  await this.check('el nombre corto', () => shows(sample.getByText(before(this).shortName, { exact: true }), `el nombre corto en «${name}»`))
  await this.check('el escudo', async () => {
    const image = sample.locator('img')
    await shows(image, `el escudo en «${name}»`)
    const [src, saved] = [pathOf((await image.getAttribute('src'))!), await savedCrestPath(this)]
    if (src !== saved) throw new Error(`es «${src}», y el guardado es «${saved}»`)
  })
})

Then('Club avisa de que el escudo tiene que ser PNG, JPEG o PDF', async function (this: ScenarioWorld) {
  await this.check('el aviso', () => contains(this.page, async () => (await crestSection(this).getByRole('alert').allInnerTexts()).join(), 'tiene que ser PNG, JPEG o PDF', 'el aviso'))
})
