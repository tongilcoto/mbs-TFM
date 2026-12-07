<!-- La convocatoria del acta (plan R7, decisiones 3, 5a a 5c, 5h y 6): la plantilla entera y los refuerzos
     apuntados, cada uno con su estado. Se apunta jugador a jugador (D-44): cada cambio, un envío. Con casillas y
     botones en bloque («Apuntar» y, desde la hora de comienzo, «Ha jugado»), con «Apuntar como» en los que no están
     convocados, y con el icono de cada fila («Ha jugado», «Anular»). Los minutos, solo en «Jugado», se guardan al
     salir de su caja. Con el acta cargada, el recuadro ámbar y la marca «Cambiado por el club» (5c); y lo que trajo
     el acta no se quita, se completa (enmienda a D-134): sin «Anular» donde el servidor lo rechazaría.
     Tras cada cambio, la pantalla vuelve a pedir el acta (`changed`): la marca la calcula el servidor.
     El aviso de las ausencias (plan R8, DW-29): junto al nombre, la que cubre el día del partido; y a quien no está
     apuntado, la casilla marcada y «Apuntar como» elegido, una vez por partido: si el club lo cambia, se respeta
     hasta recargar. Nada se apunta hasta «Apuntar (n)». -->
<script setup lang="ts">
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
import { computed, reactive, ref, watch } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult, type Result } from '../../api/result'
import type { components } from '../../api/schema'
import IconAction from '../../components/IconAction.vue'
import NoticeBox from '../../components/NoticeBox.vue'
import { announce } from '../../notice'
import type { MatchNotice } from '../player/absences'
import ReinforcementDialog from './ReinforcementDialog.vue'
import {
  type ApplyAs,
  bulkTargets,
  countsText,
  lineupCounts,
  type LineupRow,
  readMinutes,
  rowActions,
  statusToApply,
} from './lineup'

type Team = components['schemas']['TeamResponse']

const props = defineProps<{
  rows: LineupRow[]
  matchId: string
  teamId: string
  teamTitle: string
  seasonId: string
  // Los equipos del club en la temporada, para el buscador de refuerzos.
  teams: Team[]
  started: boolean
  // Con el acta cargada, el recuadro ámbar.
  reportLoaded: boolean
  // En una temporada archivada, nada se cambia (5f).
  editable: boolean
  // Quién tiene una ausencia que cubre el día del partido, por jugador (DW-29).
  absenceNotices: Map<string, MatchNotice>
}>()
const emit = defineEmits<{ changed: [] }>()

const checked = ref(new Set<string>())
const applyAs = reactive(new Map<string, ApplyAs>())
const busy = ref(false)
const failure = ref<ShownError>()
const searching = ref(false)
// Lo escrito en cada caja de minutos, y por qué no vale.
const minutesText = reactive(new Map<string, string>())
const minutesProblem = reactive(new Map<string, string>())

// Al cambiar las filas (tras guardar, o en otro partido), lo marcado y lo elegido que ya no tocan, fuera.
watch(
  () => props.rows,
  (rows) => {
    const byPlayer = new Map(rows.map((row) => [row.playerId, row]))
    checked.value = new Set([...checked.value].filter((id) => byPlayer.has(id) && actionsOf(byPlayer.get(id)!).check))
    for (const id of [...applyAs.keys()]) if (byPlayer.get(id)?.state !== 'none') applyAs.delete(id)
    minutesText.clear()
    minutesProblem.clear()
  },
)

// Lo que dejan elegido las ausencias, una sola vez por jugador y partido: lo que el club cambie después se respeta.
const preselected = new Set<string>()
watch(
  () => props.matchId,
  () => preselected.clear(),
)
watch(
  [() => props.rows, () => props.absenceNotices],
  ([rows, notices]) => {
    const next = new Set(checked.value)
    for (const row of rows) {
      const notice = notices.get(row.playerId)
      if (!notice?.applyAs || preselected.has(row.playerId)) continue
      preselected.add(row.playerId)
      if (row.state !== 'none' || row.reinforcement || !actionsOf(row).applyAs) continue
      next.add(row.playerId)
      applyAs.set(row.playerId, notice.applyAs)
    }
    checked.value = next
  },
  { immediate: true },
)

const counts = computed(() => countsText(lineupCounts(props.rows)))
const targets = computed(() => bulkTargets(props.rows, checked.value))
const known = computed(() => new Set(props.rows.map((row) => row.playerId)))

function actionsOf(row: LineupRow) {
  return rowActions(row.state, props.started, props.editable, row.fromReport)
}

function toggle(row: LineupRow, on: boolean) {
  const next = new Set(checked.value)
  if (on) next.add(row.playerId)
  else {
    next.delete(row.playerId)
    applyAs.delete(row.playerId)
  }
  checked.value = next
}

// Elegir un «Apuntar como» marca la casilla; pulsar otra vez el elegido lo quita (decisión 5a).
function choose(row: LineupRow, choice: ApplyAs) {
  if (applyAs.get(row.playerId) === choice) {
    applyAs.delete(row.playerId)
    return
  }
  applyAs.set(row.playerId, choice)
  toggle(row, true)
}

// Cada envío, uno tras otro; si uno falla, se para y se dice. Al acabar, la pantalla vuelve a pedir el acta.
async function run(steps: (() => Promise<Result<unknown>>)[]) {
  busy.value = true
  failure.value = undefined
  try {
    for (const step of steps) {
      const done = await step()
      if (!done.ok) {
        failure.value = done.error
        break
      }
    }
    if (!failure.value) announce('Guardado')
    checked.value = new Set()
    emit('changed')
  } finally {
    busy.value = false
  }
}

function create(row: LineupRow) {
  return () =>
    asResult(
      api.POST('/appearances', {
        body: { playerId: row.playerId, matchId: props.matchId, teamId: props.teamId, status: statusToApply(applyAs.get(row.playerId)) },
      }),
    )
}

function update(appearanceId: string, body: components['schemas']['UpdateAppearanceRequest']) {
  return () => asResult(api.PATCH('/appearances/{appearanceId}', { params: { path: { appearanceId } }, body }))
}

function remove(appearanceId: string) {
  return () => asResult(api.DELETE('/appearances/{appearanceId}', { params: { path: { appearanceId } } }))
}

function applyMarked() {
  return run(targets.value.apply.map(create))
}

function playedMarked() {
  return run(targets.value.played.map((row) => update(row.appearanceId!, { status: 'jugado' })))
}

// El titular (D-170, DW-56): solo en «Jugado»; el servidor no deja quitar el del acta.
function setStarter(row: LineupRow, starter: boolean) {
  return run([update(row.appearanceId!, { starter })])
}

function played(row: LineupRow) {
  return run([update(row.appearanceId!, { status: 'jugado' })])
}

// Anular: un «Jugado» vuelve a convocado sin minutos, que le quita los minutos (P4); los demás, sin fila.
function cancel(row: LineupRow) {
  return run([row.state === 'jugado' ? update(row.appearanceId!, { status: 'convocado_sin_minutos' }) : remove(row.appearanceId!)])
}

function minutesShown(row: LineupRow): string {
  return minutesText.get(row.playerId) ?? (row.minutes == null ? '' : String(row.minutes))
}

// Al salir de la caja (o con Intro). Vacía, «jugó, no sé cuánto»: el servidor no borra los minutos al corregir, así
// que se pasa por «Convocado sin minutos» y se vuelve a «Jugado» (decisión 1 de R7.16).
function saveMinutes(row: LineupRow) {
  const text = minutesText.get(row.playerId)
  if (text === undefined) return
  const read = readMinutes(text)
  if (!read.ok) {
    minutesProblem.set(row.playerId, read.reason)
    return
  }
  minutesProblem.delete(row.playerId)
  if (read.minutes === row.minutes) return
  const id = row.appearanceId!
  if (read.minutes === undefined) {
    return run([update(id, { status: 'convocado_sin_minutos' }), update(id, { status: 'jugado' })])
  }
  return run([update(id, { minutes: read.minutes })])
}

function reinforcementSaved() {
  searching.value = false
  announce('Guardado')
  emit('changed')
}
</script>

<template>
  <section
    aria-labelledby="lineup-title"
    class="lineup"
  >
    <div class="heading">
      <h2 id="lineup-title">
        Convocatoria
      </h2>
      <p
        class="counts"
        data-testid="cuenta-convocatoria"
      >
        {{ counts }}
      </p>
    </div>

    <NoticeBox
      v-if="reportLoaded"
      kind="warning"
      class="report-box"
      data-testid="recuadro-acta"
    >
      <p>Es la convocatoria del acta de la Federación. Se puede corregir, pero lo que cambies dejará de coincidir con el acta oficial.</p>
    </NoticeBox>

    <p
      v-if="failure"
      role="alert"
      class="failure"
    >
      No se ha podido guardar: {{ failure.message }}
    </p>

    <div
      v-if="editable"
      class="bulk"
    >
      <Button
        :label="`Apuntar (${targets.apply.length})`"
        :disabled="busy || targets.apply.length === 0"
        @click="applyMarked"
      />
      <Button
        v-if="started"
        :label="`Ha jugado (${targets.played.length})`"
        :disabled="busy || targets.played.length === 0"
        @click="playedMarked"
      />
      <Button
        label="+ De otro equipo del club"
        severity="secondary"
        :disabled="busy"
        @click="searching = true"
      />
    </div>

    <table
      v-if="rows.length > 0"
      class="lineup-table"
    >
      <caption class="visually-hidden">
        Convocatoria del {{ teamTitle }}
      </caption>
      <thead>
        <tr>
          <th
            v-if="editable"
            scope="col"
          >
            <span class="visually-hidden">Marcar</span>
          </th>
          <th
            scope="col"
            class="number"
          >
            Dorsal
          </th>
          <th scope="col">
            Jugador
          </th>
          <th scope="col">
            Demarcación
          </th>
          <th scope="col">
            Estado
          </th>
          <th
            v-if="editable"
            scope="col"
          >
            Apuntar como
          </th>
          <th scope="col">
            Minutos
          </th>
          <th
            v-if="editable"
            scope="col"
          >
            <span class="visually-hidden">Acciones</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in rows"
          :key="row.playerId"
          :class="['row', `state-${row.state}`]"
          :data-player="row.playerId"
        >
          <td
            v-if="editable"
            class="check"
          >
            <Checkbox
              v-if="actionsOf(row).check"
              binary
              :input-id="`check-${row.playerId}`"
              :aria-label="`Marcar a ${row.name}`"
              :model-value="checked.has(row.playerId)"
              :disabled="busy"
              @update:model-value="(on: boolean) => toggle(row, on)"
            />
          </td>
          <td class="number shirt">
            {{ row.shirtNumber }}
          </td>
          <td class="name">
            <span>{{ row.name }}</span>
            <span
              v-if="row.reinforcement"
              class="tag"
            ><span class="visually-hidden">, </span>{{ row.reinforcement }}</span>
            <span
              v-if="!row.reinforcement && absenceNotices.get(row.playerId)"
              class="absence"
            ><span class="visually-hidden">, </span>{{ absenceNotices.get(row.playerId)!.text }}</span>
          </td>
          <td class="position">
            {{ row.position }}
          </td>
          <td class="status">
            <span :class="['state', row.state]">{{ row.label }}</span>
            <!-- El titular (D-170, DW-56): en «Jugado», se marca y se quita; el que trajo el acta, no se quita. -->
            <template v-if="row.state === 'jugado'">
              <button
                v-if="editable"
                type="button"
                class="starter-toggle"
                :aria-pressed="row.starter"
                :aria-label="`Titular, ${row.name}`"
                :disabled="busy || (row.starter && row.reportStarter)"
                @click="setStarter(row, !row.starter)"
              >
                Titular
              </button>
              <span
                v-else-if="row.starter"
                class="starter-text"
              ><span class="visually-hidden">, </span>Titular</span>
            </template>
            <span
              v-if="row.changed"
              class="changed"
            ><span class="visually-hidden">, </span>Cambiado por el club</span>
          </td>
          <td
            v-if="editable"
            class="apply-as"
          >
            <div
              v-if="actionsOf(row).applyAs"
              class="choices"
              role="group"
              :aria-label="`Apuntar como, ${row.name}`"
            >
              <button
                v-for="choice in (['baja_medica', 'sancionado'] as const)"
                :key="choice"
                type="button"
                class="choice"
                :aria-pressed="applyAs.get(row.playerId) === choice"
                :disabled="busy"
                @click="choose(row, choice)"
              >
                {{ choice === 'baja_medica' ? 'Baja médica' : 'Sancionado' }}
              </button>
            </div>
          </td>
          <td class="minutes">
            <template v-if="actionsOf(row).minutes">
              <input
                :id="`minutes-${row.playerId}`"
                class="minutes-box"
                type="text"
                inputmode="numeric"
                :aria-label="`Minutos de ${row.name}`"
                :aria-invalid="minutesProblem.has(row.playerId)"
                :aria-describedby="minutesProblem.has(row.playerId) ? `minutes-problem-${row.playerId}` : undefined"
                :value="minutesShown(row)"
                :disabled="busy"
                @input="minutesText.set(row.playerId, ($event.target as HTMLInputElement).value)"
                @change="saveMinutes(row)"
                @keydown.enter="saveMinutes(row)"
              >
              <small
                v-if="minutesProblem.has(row.playerId)"
                :id="`minutes-problem-${row.playerId}`"
                class="problem"
              >{{ minutesProblem.get(row.playerId) }}</small>
            </template>
            <template v-else-if="!editable && row.minutes != null">
              {{ row.minutes }}
            </template>
          </td>
          <td
            v-if="editable"
            class="actions"
          >
            <IconAction
              v-if="actionsOf(row).played"
              label="Ha jugado"
              :subject="row.name"
              icon="check"
              :disabled="busy"
              @press="played(row)"
            />
            <IconAction
              v-if="actionsOf(row).cancel"
              label="Anular"
              :subject="row.name"
              icon="undo-2"
              :disabled="busy"
              @press="cancel(row)"
            />
          </td>
        </tr>
      </tbody>
    </table>
    <p
      v-else
      class="empty"
    >
      El {{ teamTitle }} no tiene jugadores en la plantilla de esta temporada.
    </p>

    <ReinforcementDialog
      v-if="searching"
      :match-id="matchId"
      :team-id="teamId"
      :season-id="seasonId"
      :teams="teams"
      :known="known"
      :started="started"
      @close="searching = false"
      @saved="reinforcementSaved"
    />
  </section>
</template>

<style scoped>
.heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 1rem;
}
h2 {
  margin: 1.5rem 0 0.5rem;
  font-size: 1.125rem;
}
.counts {
  margin: 0;
  color: var(--p-text-muted-color);
}
.report-box {
  margin: 0.5rem 0;
}
.failure {
  margin: 0.5rem 0;
  color: var(--p-estado-fallo);
  font-weight: 600;
}
.bulk {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0.5rem 0;
}
.lineup-table {
  width: 100%;
  border-collapse: collapse;
  background: var(--p-content-background);
  font-size: 0.9375rem;
}
th,
td {
  padding: 0.375rem 0.5rem;
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid var(--p-content-border-color);
}
thead th {
  font-size: 0.8125rem;
  color: var(--p-text-muted-color);
  white-space: nowrap;
}
.number {
  width: 1px;
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.check,
.actions {
  width: 1px;
  white-space: nowrap;
}
.tag {
  display: block;
  font-size: 0.8125rem;
  color: var(--p-text-muted-color);
}
/* El estado, con su color y siempre con su texto (LLD-B §9.4). */
.state {
  font-weight: 600;
}
.state.none {
  font-weight: 400;
  color: var(--p-text-muted-color);
}
.state.convocado {
  color: var(--p-estado-en-marcha);
}
.state.jugado {
  color: var(--p-estado-bien);
}
.state.baja_medica,
.state.sancionado {
  color: var(--p-estado-fallo);
}
/* El aviso de la ausencia, debajo del nombre, en ámbar: es un aviso, no lo apuntado (DW-29). */
.absence {
  display: block;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--p-estado-aviso);
}
.changed {
  display: block;
  font-size: 0.8125rem;
  color: var(--p-estado-aviso);
}
/* «Apuntar como»: uno encima de otro (decisión 5a); el elegido, relleno. */
.choices {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  align-items: flex-start;
}
.choice {
  padding: 0.125rem 0.5rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: 1rem;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 0.8125rem;
  cursor: pointer;
}
.choice[aria-pressed='true'] {
  border-color: var(--p-primary-color);
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
}
.minutes-box {
  width: 3.5rem;
  padding: 0.25rem 0.375rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: 4px;
  background: var(--p-content-background);
  color: inherit;
  font: inherit;
  text-align: right;
}
.minutes-box[aria-invalid='true'] {
  border-color: var(--p-estado-fallo);
}
.problem {
  display: block;
  color: var(--p-estado-fallo);
}
.empty {
  color: var(--p-text-muted-color);
}
/* En el móvil, cada jugador es una ficha de dos o tres renglones (decisión 5h): la casilla a la izquierda; el
   dorsal, el nombre y los iconos; el estado y los minutos; y «Apuntar como». */
@media (max-width: 40rem) {
  .lineup-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .lineup-table,
  .lineup-table tbody {
    display: block;
  }
  .lineup-table tr.row {
    display: grid;
    /* La columna de la casilla, siempre: así las filas sin casilla quedan alineadas con las demás. */
    grid-template-columns: 1.75rem 1.75rem 1fr auto;
    grid-template-areas:
      'check shirt name actions'
      'check status status minutes'
      'check apply apply apply';
    align-items: center;
    gap: 0.25rem 0.5rem;
    padding: 0.5rem;
    border-bottom: 1px solid var(--p-content-border-color);
  }
  .lineup-table td {
    width: auto;
    padding: 0;
    border: none;
  }
  .shirt {
    text-align: left;
  }
  .lineup-table td:empty {
    display: none;
  }
  .check {
    grid-area: check;
  }
  .shirt {
    grid-area: shirt;
  }
  .name {
    grid-area: name;
  }
  .status {
    grid-area: status;
  }
  .minutes {
    grid-area: minutes;
  }
  .apply-as {
    grid-area: apply;
  }
  .actions {
    grid-area: actions;
  }
  .choices {
    flex-direction: row;
  }
}
/* Lo lee el lector de pantalla y no se ve. */
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* El titular (DW-56): marcado, con el verde del club y ✓; no depende solo del color. */
.starter-toggle {
  margin-left: 0.5rem;
  padding: 0.125rem 0.5rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: 999px;
  background: var(--p-content-background);
  color: var(--p-text-muted-color);
  font: inherit;
  font-size: 0.85rem;
  cursor: pointer;
}
.starter-toggle[aria-pressed='true'] {
  border-color: var(--p-primary-color);
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
  font-weight: 700;
}
.starter-toggle[aria-pressed='true']::before {
  content: '✓ ';
}
.starter-toggle:disabled {
  cursor: default;
}
.starter-text {
  margin-left: 0.5rem;
  font-weight: 700;
}
</style>
