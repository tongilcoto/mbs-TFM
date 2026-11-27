<!-- Los goles del acta (plan R7, decisiones 5d y 7; D-135, D-137): la tabla, con el icono «Completar» de cada gol y
     el «Borrar» de los que apuntó el club, y «+ Añadir gol». Con el acta cargada los goles son los de la Federación:
     no se añaden, y los suyos no se borran; el club los completa. En una temporada archivada, nada (5f).
     Tras cada cambio, la pantalla vuelve a pedir el acta (`changed`). -->
<script setup lang="ts">
import Button from 'primevue/button'
import { computed, ref } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import IconAction from '../../components/IconAction.vue'
import ScrollBox from '../../components/ScrollBox.vue'
import { announce } from '../../notice'
import GoalDialog from './GoalDialog.vue'
import { type GoalRow, goalRows } from './goals'
import type { LineupRow } from './lineup'

type Match = components['schemas']['MatchDetailResponse']
type Player = components['schemas']['PlayerResponse']
type Goal = components['schemas']['GoalResponse']

const props = defineProps<{
  goals: Goal[]
  match: Match
  teamId: string
  lineup: LineupRow[]
  players: Map<string, Player>
  reportLoaded: boolean
  editable: boolean
}>()
const emit = defineEmits<{ changed: [] }>()

// El formulario abierto: uno nuevo, o el de un gol.
const dialog = ref<{ goal?: Goal }>()
const failure = ref<ShownError>()
const busy = ref(false)

const rows = computed(() => goalRows(props.goals, props.match, props.players))
const canAdd = computed(() => props.editable && !props.reportLoaded)

// «el gol de Luis Pérez en el 23'»: con el nombre detrás, para que los iconos de cada fila se distingan.
function subjectOf(row: GoalRow): string {
  return `el gol de ${row.scorer === '—' ? 'goleador sin elegir' : row.scorer}${row.minute === '—' ? '' : ` en el ${row.minute}`}`
}

function saved() {
  dialog.value = undefined
  announce('Guardado')
  emit('changed')
}

async function remove(row: GoalRow) {
  busy.value = true
  failure.value = undefined
  try {
    const done = await asResult(api.DELETE('/goals/{goalId}', { params: { path: { goalId: row.id } } }))
    if (done.ok) announce('Borrado')
    else failure.value = done.error
    emit('changed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-labelledby="goals-title">
    <div class="heading">
      <h2 id="goals-title">
        Goles
      </h2>
      <Button
        v-if="canAdd"
        label="+ Añadir gol"
        severity="secondary"
        size="small"
        @click="dialog = {}"
      />
    </div>

    <p
      v-if="failure"
      role="alert"
      class="failure"
    >
      No se ha podido borrar: {{ failure.message }}
    </p>

    <ScrollBox
      v-if="rows.length > 0"
      label="Goles"
    >
      <table class="report-table">
        <caption class="visually-hidden">
          Goles
        </caption>
        <thead>
          <tr>
            <th
              scope="col"
              class="number"
            >
              Minuto
            </th>
            <th scope="col">
              Equipo
            </th>
            <th scope="col">
              Goleador
            </th>
            <th scope="col">
              Tipo
            </th>
            <th scope="col">
              Desglose
            </th>
            <th scope="col">
              Comentarios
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
            :key="row.id"
            :data-goal="row.id"
          >
            <td class="number">
              {{ row.minute }}
            </td>
            <td>{{ row.team }}</td>
            <td>{{ row.scorer }}</td>
            <td :class="{ muted: row.playType === 'Sin elegir' }">
              {{ row.playType }}
            </td>
            <td class="breakdown">
              {{ row.breakdown }}
            </td>
            <td
              class="comment"
              :title="row.comment"
            >
              {{ row.comment ?? '' }}
            </td>
            <td
              v-if="editable"
              class="row-actions"
            >
              <IconAction
                label="Completar"
                :subject="subjectOf(row)"
                icon="pencil"
                @press="dialog = { goal: goals.find((goal) => goal.id === row.id) }"
              />
              <IconAction
                v-if="!row.fromReport"
                label="Borrar"
                :subject="subjectOf(row)"
                icon="trash-2"
                :disabled="busy"
                @press="remove(row)"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </ScrollBox>
    <p
      v-else
      class="empty"
    >
      No hay goles apuntados.
    </p>

    <GoalDialog
      v-if="dialog"
      :match="match"
      :team-id="teamId"
      :lineup="lineup"
      :players="players"
      :goal="dialog.goal"
      @close="dialog = undefined"
      @saved="saved"
    />
  </section>
</template>

<style scoped>
.heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.5rem 1rem;
}
h2 {
  margin: 1.5rem 0 0.5rem;
  font-size: 1.125rem;
}
.failure {
  margin: 0.5rem 0;
  color: var(--p-estado-fallo);
  font-weight: 600;
}
.report-table {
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
.muted {
  color: var(--p-text-muted-color);
}
.breakdown {
  min-width: 10rem;
}
/* El comentario, cortado en la tabla; entero al pasar el ratón (decisión 5d). */
.comment {
  max-width: 16rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.row-actions {
  width: 1px;
  white-space: nowrap;
}
.empty {
  color: var(--p-text-muted-color);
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
</style>
