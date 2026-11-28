<!-- Las tarjetas del acta (plan R7, decisión 5e; D-136, D-137): la tabla, con el icono «Corregir» de cada tarjeta y
     el «Borrar» de las que apuntó el club, y «+ Añadir tarjeta». Con el acta cargada las tarjetas son las de la
     Federación: no se añaden, y las suyas no se borran; el club escribe su comentario. En una temporada archivada,
     nada (5f). Tras cada cambio, la pantalla vuelve a pedir el acta (`changed`). -->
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
import CardDialog from './CardDialog.vue'
import CardMark from './CardMark.vue'
import { type CardRow, cardRows } from './cards'
import type { LineupRow } from './lineup'

type Player = components['schemas']['PlayerResponse']
type Card = components['schemas']['CardResponse']

const props = defineProps<{
  cards: Card[]
  matchId: string
  teamId: string
  lineup: LineupRow[]
  players: Map<string, Player>
  reportLoaded: boolean
  editable: boolean
}>()
const emit = defineEmits<{ changed: [] }>()

// El formulario abierto: uno nuevo, o el de una tarjeta.
const dialog = ref<{ card?: Card }>()
const failure = ref<ShownError>()
const busy = ref(false)

const rows = computed(() => cardRows(props.cards, props.players))
const canAdd = computed(() => props.editable && !props.reportLoaded)

// «la amarilla de Luis Pérez en el 23'»: con el nombre detrás, para que los iconos de cada fila se distingan.
function subjectOf(row: CardRow): string {
  return `la ${row.card.toLowerCase()} de ${row.player}${row.minute === '—' ? '' : ` en el ${row.minute}`}`
}

function saved() {
  dialog.value = undefined
  announce('Guardado')
  emit('changed')
}

async function remove(row: CardRow) {
  busy.value = true
  failure.value = undefined
  try {
    const done = await asResult(api.DELETE('/cards/{cardId}', { params: { path: { cardId: row.id } } }))
    if (done.ok) announce('Borrado')
    else failure.value = done.error
    emit('changed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-labelledby="cards-title">
    <div class="heading">
      <h2 id="cards-title">
        Tarjetas
      </h2>
      <Button
        v-if="canAdd"
        label="+ Añadir tarjeta"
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
      label="Tarjetas"
    >
      <table class="report-table">
        <caption class="visually-hidden">
          Tarjetas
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
              Jugador
            </th>
            <th scope="col">
              Tarjeta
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
            :data-card="row.id"
          >
            <td class="number">
              {{ row.minute }}
            </td>
            <td>{{ row.player }}</td>
            <td class="card">
              <CardMark :kind="row.kind" />
              {{ row.card }}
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
                label="Corregir"
                :subject="subjectOf(row)"
                icon="pencil"
                @press="dialog = { card: cards.find((card) => card.id === row.id) }"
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
      No hay tarjetas apuntadas.
    </p>

    <CardDialog
      v-if="dialog"
      :match-id="matchId"
      :team-id="teamId"
      :lineup="lineup"
      :players="players"
      :card="dialog.card"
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
.card {
  white-space: nowrap;
}
.card :deep(.mark) {
  margin-right: 0.375rem;
}
/* El comentario, cortado en la tabla; entero al pasar el ratón (decisión 5e). */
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
