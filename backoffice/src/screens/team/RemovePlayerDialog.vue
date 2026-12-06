<!-- La confirmación de la baja de un jugador (plan R6, decisión 7). Dice qué pasa: deja de salir en la plantilla y su
     dorsal queda libre, sus goles y tarjetas siguen contando, y sincronizar no lo vuelve a añadir (D-120). La fila
     solo se esconde (D-36): el perfil del jugador sigue ahí (D-119). El foco empieza en «Cancelar», el botón que no
     cambia nada, como al salir sin guardar.
     Sus ausencias abiertas se dan de alta antes de darle de baja, y se dice cuáles (decisión de R8.13): sin ficha, no
     tendrían por dónde cerrarse. Si no se pueden pedir, la baja sigue y se avisa. -->
<script setup lang="ts">
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import LoadError from '../../components/LoadError.vue'
import { type Absence, absenceNames, closingOnLeave, formatAbsenceDay, madridToday } from '../player/absences'

const props = defineProps<{
  playerId: string
  // «Marcos Díaz» y «Cadete A», para la pregunta.
  playerName: string
  teamTitle: string
}>()
const emit = defineEmits<{ close: []; removed: [] }>()

const removing = ref(false)
const failure = ref<ShownError>()

// Sus ausencias, para darle de alta de las abiertas.
const today = madridToday()
const absences = ref<Absence[]>()
const absencesFailed = ref(false)
const leaving = new AbortController()
onBeforeUnmount(() => leaving.abort())

async function loadAbsences() {
  try {
    const found = await asResult(
      api.GET('/absences', { params: { query: { playerId: props.playerId } }, signal: leaving.signal }),
    )
    if (found.ok) absences.value = found.data
    else absencesFailed.value = true
  } catch (error) {
    if (leaving.signal.aborted) return
    throw error
  }
}
onMounted(loadAbsences)

const closing = computed(() => closingOnLeave(absences.value ?? [], today))
// «Tiene una lesión abierta (desde el 20 nov 2026): se le da de alta con fecha de hoy.»
const closingLines = computed(() =>
  closing.value.map(({ absence, returnDate }) => {
    const when = returnDate === today ? 'con fecha de hoy' : `con fecha del ${formatAbsenceDay(returnDate)}, el día que empieza`
    return `Tiene ${openPhrase[absence.type]} (desde el ${formatAbsenceDay(absence.startDate)}): se le da de alta ${when}.`
  }),
)
const openPhrase: Record<Absence['type'], string> = {
  lesion: 'una lesión abierta',
  enfermedad: 'una enfermedad abierta',
  sancion: 'una sanción abierta',
  otro: `una ausencia abierta por ${absenceNames.otro.toLowerCase()}`,
}

// Al montarse y otra vez al acabar de aparecer: la ventana lleva el foco a su ✕ al terminar de mostrarse.
async function focusCancel() {
  await nextTick()
  document.getElementById('remove-player-cancel')?.focus()
}
onMounted(focusCancel)

async function remove() {
  removing.value = true
  failure.value = undefined
  try {
    // Primero las altas: si la baja falla después, se puede volver a intentar sin dejar nada a medias que no se vea.
    for (const { absence, returnDate } of closing.value) {
      const { type, startDate, expectedReturnDate, comment, cardId } = absence
      const body = { type, startDate, expectedReturnDate: expectedReturnDate ?? null, actualReturnDate: returnDate, comment: comment ?? null, cardId: cardId ?? null }
      const done = await asResult(api.PUT('/absences/{absenceId}', { params: { path: { absenceId: absence.id } }, body }))
      if (!done.ok) {
        failure.value = done.error
        return
      }
    }
    absences.value = absences.value?.filter((absence) => !closing.value.some((c) => c.absence.id === absence.id))
    const removed = await asResult(api.DELETE('/players/{playerId}', { params: { path: { playerId: props.playerId } } }))
    if (removed.ok) emit('removed')
    else failure.value = removed.error
  } finally {
    removing.value = false
  }
}
</script>

<template>
  <Dialog
    visible
    modal
    header="Dar de baja"
    :style="{ width: '30rem' }"
    :breakpoints="{ '640px': '95vw' }"
    @update:visible="emit('close')"
    @show="focusCancel"
  >
    <div class="remove">
      <LoadError
        v-if="failure"
        :message="failure.message"
        :code="failure.code"
        :retry="failure.retry"
        @retry="remove"
      />
      <p class="question">
        ¿Dar de baja a {{ playerName }} del {{ teamTitle }}?
      </p>
      <ul>
        <li>Deja de salir en la plantilla, y su dorsal queda libre.</li>
        <li>Sus goles y tarjetas siguen contando para el equipo.</li>
        <li>Sincronizar con la Federación no lo volverá a añadir.</li>
        <li
          v-for="line in closingLines"
          :key="line"
        >
          {{ line }}
        </li>
        <li v-if="absencesFailed">
          No se han podido mirar sus ausencias: si tiene alguna abierta, se quedará sin cerrar.
        </li>
      </ul>
    </div>
    <template #footer>
      <Button
        label="Dar de baja"
        severity="danger"
        :loading="removing"
        @click="remove"
      />
      <Button
        id="remove-player-cancel"
        label="Cancelar"
        severity="secondary"
        @click="emit('close')"
      />
    </template>
  </Dialog>
</template>

<style scoped>
.remove p,
.remove ul {
  margin: 0 0 0.5rem;
}
.question {
  font-weight: 600;
}
</style>
