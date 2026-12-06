<!-- Las ausencias de un jugador en su ficha (plan R8, §3 y decisión 4, DW-30): en el título, «NO DISPONIBLE» si tiene
     alguna en curso, o «DISPONIBLE»; y la tabla, con las abiertas arriba y las cerradas debajo. En el móvil, cada
     ausencia es una ficha. Si la petición falla, la sección lo dice y deja volver a pedirla; la ficha se ve igual.
     Donde se puede escribir (todas las temporadas menos la archivada, D-140), «+ Apuntar ausencia» y, en cada fila,
     «Corregir». Junto a una sanción ligada a una tarjeta que ya no cuadra, su ⚠ (plan R10, decisión 10; DW-44): la
     tarjeta se borró, o con los tramos de ahora ya no lleva sanción. El club decide si la borra o la cambia. -->
<script setup lang="ts">
import Button from 'primevue/button'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import IconAction from '../../components/IconAction.vue'
import LoadError from '../../components/LoadError.vue'
import { announce } from '../../notice'
import AbsenceDialog from './AbsenceDialog.vue'
import DeleteAbsenceDialog from './DeleteAbsenceDialog.vue'
import DischargeDialog from './DischargeDialog.vue'
import { type Absence, absenceNames, absenceState, formatAbsenceDay, isOpen, sheetOrder } from './absences'
import { cardCheckText } from './sanctionNotice'

type Season = components['schemas']['SeasonResponse']

const props = defineProps<{ playerId: string; teamId: string; today: string; season: Season }>()

type State = { kind: 'loading' } | { kind: 'error'; error: ShownError } | { kind: 'ready'; absences: Absence[] }

const state = ref<State>({ kind: 'loading' })
let pending: AbortController | undefined
onBeforeUnmount(() => pending?.abort())

async function load() {
  pending?.abort()
  const leaving = new AbortController()
  pending = leaving
  state.value = { kind: 'loading' }
  try {
    const found = await asResult(
      api.GET('/absences', { params: { query: { playerId: props.playerId } }, signal: leaving.signal }),
    )
    state.value = found.ok ? { kind: 'ready', absences: found.data } : { kind: 'error', error: found.error }
  } catch (error) {
    if (leaving.signal.aborted) return
    throw error
  }
}

watch(() => props.playerId, () => load(), { immediate: true })

// Todo menos la archivada (D-140): la pasada sin archivar también se completa.
const editable = computed(() => !props.season.archivedAt)
// El diálogo abierto: el formulario, vacío para apuntar o con la ausencia que se corrige; dar de alta; o borrar.
const dialog = ref<{ kind: 'form'; absence?: Absence } | { kind: 'discharge' | 'delete'; absence: Absence }>()

function done(notice: string) {
  dialog.value = undefined
  announce(notice)
  load()
}

function open(kind: 'form' | 'discharge' | 'delete', id: string) {
  const absence = absenceById(id)
  if (absence) dialog.value = { kind, absence }
}

function absenceById(id: string): Absence | undefined {
  return state.value.kind === 'ready' ? state.value.absences.find((absence) => absence.id === id) : undefined
}

const rows = computed(() => {
  if (state.value.kind !== 'ready') return []
  return sheetOrder(state.value.absences, props.today).map((absence) => ({
    id: absence.id,
    reason: absenceNames[absence.type],
    // Para distinguir los botones de cada fila en el lector de pantalla: «Corregir, Lesión desde 5 dic 2026».
    subject: `${absenceNames[absence.type]} desde ${formatAbsenceDay(absence.startDate)}`,
    start: formatAbsenceDay(absence.startDate),
    expected: absence.expectedReturnDate ? formatAbsenceDay(absence.expectedReturnDate) : undefined,
    state: absenceState(absence, props.today),
    // «Dar de alta», solo en las abiertas (DW-30).
    open: isOpen(absence, props.today),
    // «EMPIEZA EL 13 DIC».
    startsOn: formatAbsenceDay(absence.startDate, false).toUpperCase(),
    back: absence.actualReturnDate ? formatAbsenceDay(absence.actualReturnDate) : undefined,
    comment: absence.comment ?? undefined,
    check: cardCheckText(absence.cardCheck),
  }))
})

// «NO DISPONIBLE» con alguna en curso; la que aún no ha empezado no cuenta (D-38).
const available = computed(
  () => state.value.kind !== 'ready' || !state.value.absences.some((a) => absenceState(a, props.today) === 'enCurso'),
)
</script>

<template>
  <section
    class="absences"
    aria-labelledby="absences-title"
  >
    <div class="title-line">
      <h2 id="absences-title">
        Ausencias
      </h2>
      <span
        v-if="state.kind === 'ready'"
        :class="['availability', available ? 'available' : 'unavailable']"
      >{{ available ? 'DISPONIBLE' : 'NO DISPONIBLE' }}</span>
      <Button
        v-if="editable && state.kind === 'ready'"
        class="add"
        label="+ Apuntar ausencia"
        size="small"
        @click="dialog = { kind: 'form' }"
      />
    </div>

    <p
      v-if="state.kind === 'loading'"
      role="status"
    >
      Cargando ausencias…
    </p>
    <LoadError
      v-else-if="state.kind === 'error'"
      :message="`No se han podido pedir las ausencias: ${state.error.message}`"
      :code="state.error.code"
      :retry="state.error.retry"
      @retry="load()"
    />
    <p
      v-else-if="rows.length === 0"
      class="empty"
    >
      No tiene ausencias apuntadas en esta temporada.
    </p>
    <table
      v-else
      class="absences-table"
    >
      <thead>
        <tr>
          <th scope="col">
            Motivo
          </th>
          <th scope="col">
            Estado
          </th>
          <th scope="col">
            Desde
          </th>
          <th scope="col">
            Vuelta prevista
          </th>
          <th scope="col">
            Vuelta
          </th>
          <th scope="col">
            Comentario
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
          class="row"
        >
          <th
            scope="row"
            class="reason"
          >
            {{ row.reason }}
            <span
              v-if="row.check"
              class="check"
            ><span aria-hidden="true">⚠ </span>{{ row.check }}</span>
          </th>
          <td class="state">
            <span
              v-if="row.state === 'enCurso'"
              class="running"
            >EN CURSO</span>
            <span
              v-else-if="row.state === 'porEmpezar'"
              class="coming"
            >EMPIEZA EL {{ row.startsOn }}</span>
            <span
              v-else
              class="closed"
            >Cerrada</span>
          </td>
          <td class="start">
            <span class="label">Desde </span>{{ row.start }}
          </td>
          <td class="expected">
            <span class="label">Vuelta prevista </span>{{ row.expected ?? '—' }}
          </td>
          <td class="back">
            <span class="label">Vuelta </span>{{ row.back ?? '—' }}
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
            <Button
              v-if="row.open"
              class="discharge"
              label="Dar de alta"
              size="small"
              severity="secondary"
              :aria-label="`Dar de alta, ${row.subject}`"
              @click="open('discharge', row.id)"
            />
            <IconAction
              label="Corregir"
              :subject="row.subject"
              icon="pencil"
              @press="open('form', row.id)"
            />
            <IconAction
              label="Borrar"
              :subject="row.subject"
              icon="trash-2"
              @press="open('delete', row.id)"
            />
          </td>
        </tr>
      </tbody>
    </table>

    <AbsenceDialog
      v-if="dialog?.kind === 'form'"
      :player-id="playerId"
      :team-id="teamId"
      :season="season"
      :absence="dialog.absence"
      @close="dialog = undefined"
      @saved="done('Guardado')"
    />
    <DischargeDialog
      v-else-if="dialog?.kind === 'discharge'"
      :absence="dialog.absence"
      :today="today"
      @close="dialog = undefined"
      @saved="done('Dado de alta')"
    />
    <DeleteAbsenceDialog
      v-else-if="dialog?.kind === 'delete'"
      :absence="dialog.absence"
      @close="dialog = undefined"
      @deleted="done('Borrada')"
    />
  </section>
</template>

<style scoped>
.absences {
  margin: 1.5rem 0 1rem;
}
.title-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 1rem;
}
h2 {
  margin: 0;
  font-size: 1.25rem;
}
/* La disponibilidad, con su color y siempre con su texto (LLD-B §9.4). */
.availability {
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.03em;
}
.available {
  color: var(--p-estado-bien);
}
.unavailable,
.running {
  color: var(--p-estado-fallo);
  font-weight: 700;
}
.coming {
  color: var(--p-estado-aviso);
  font-weight: 700;
}
.closed {
  color: var(--p-text-muted-color);
}
.empty {
  color: var(--p-text-muted-color);
}
.absences-table {
  width: 100%;
  margin-top: 0.75rem;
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
.reason {
  font-weight: 600;
}
.state,
.start,
.expected,
.back {
  white-space: nowrap;
}
/* En la tabla, la cabecera ya dice qué es cada fecha; en la ficha del móvil, lo dice delante. */
.label {
  display: none;
}
/* El comentario, cortado en la tabla; entero al pasar el ratón (D-141). */
.comment {
  max-width: 16rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* «+ Apuntar ausencia», al otro lado del título. */
.add {
  margin-left: auto;
}
.row-actions {
  width: 1px;
  white-space: nowrap;
}
.row-actions > * {
  vertical-align: middle;
}
.discharge {
  margin-right: 0.25rem;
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
/* En el móvil, cada ausencia es una ficha: el motivo y el estado; las dos fechas previstas; la vuelta; y el
   comentario. */
@media (max-width: 40rem) {
  .absences-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .absences-table,
  .absences-table tbody {
    display: block;
  }
  .absences-table tr.row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    grid-template-areas:
      'reason state'
      'start expected'
      'back back'
      'comment comment'
      'actions actions';
    gap: 0.25rem 0.5rem;
    padding: 0.5rem;
    border-bottom: 1px solid var(--p-content-border-color);
  }
  .absences-table th,
  .absences-table td {
    padding: 0;
    border: none;
  }
  .label {
    display: inline;
    color: var(--p-text-muted-color);
  }
  .reason {
    grid-area: reason;
  }
  .state {
    grid-area: state;
    text-align: right;
  }
  .back {
    grid-area: back;
  }
  .start {
    grid-area: start;
  }
  .expected {
    grid-area: expected;
    text-align: right;
  }
  .comment {
    grid-area: comment;
    max-width: none;
    white-space: normal;
  }
  .comment:empty {
    display: none;
  }
  .row-actions {
    grid-area: actions;
    width: auto;
    text-align: right;
  }
}
/* La sanción que ya no cuadra con su tarjeta, debajo de su tipo, en ámbar. */
.check {
  display: block;
  max-width: 16rem;
  font-size: 0.8125rem;
  font-weight: 600;
  color: var(--p-estado-aviso);
  white-space: normal;
}
</style>
