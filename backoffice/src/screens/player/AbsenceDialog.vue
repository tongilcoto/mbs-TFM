<!-- El formulario de una ausencia (plan R8, §3 y decisión 4f, DW-30): «+ Apuntar ausencia» lo abre vacío y
     «Corregir», con lo que tiene. Arriba, «Baja | Sanción»; con «Baja», el motivo (Lesión, Enfermedad, Otro motivo).
     Después «Desde» (obligatoria, solo días de la temporada de la ficha, D-140 punto 4), «Vuelta prevista», «Vuelta» y
     «Comentario». Se guarda la ausencia entera (D-139). La fecha incoherente se dice junto a su campo antes de enviar;
     la segunda abierta del mismo tipo la rechaza el servidor, y el formulario lo dice arriba con su tipo (D-39).
     Con «Sanción», «Partidos de sanción» rellena la vuelta prevista con el calendario del equipo (DW-28, sanction.ts):
     se vuelve a calcular al cambiar el número o «Desde»; escrita a mano después, se queda la escrita.
     Desde un aviso de sanción (plan R10, decisiones 9 a 14; DW-44), «Apuntar sanción» lo abre rellenado: «Sanción»,
     desde el día siguiente al partido, los partidos que propone y ligado a la tarjeta. Si el jugador ya tiene una
     sanción abierta, la cierra con vuelta real el día del partido y crea la nueva (decisión 13); si la abierta no
     tiene tarjeta, antes pregunta si es la de esta tarjeta, y si lo es, solo la liga (decisión 14). -->
<script setup lang="ts">
import Button from 'primevue/button'
import DatePicker from 'primevue/datepicker'
import Dialog from 'primevue/dialog'
import InputNumber from 'primevue/inputnumber'
import Textarea from 'primevue/textarea'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { api } from '../../api/client'
import { placeSaveError, type ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import FormField from '../../components/FormField.vue'
import LoadError from '../../components/LoadError.vue'
import {
  absenceBody,
  absenceDraftOf,
  type AbsenceDraft,
  type AbsenceField,
  absenceFormFields,
  absenceProblems,
  type AbsenceProblems,
  alreadyOpenMessage,
  dateOf,
  dayOf,
  emptyAbsenceDraft,
  type LeaveReason,
} from './absenceForm'
import { type Absence, absenceNames } from './absences'
import { askLinks, closingText, openSanctionOf, type SanctionNotice, sanctionDraftOf, shortDay } from './sanctionNotice'
import { countSanction, sanctionNote } from './sanction'
import { fetchAllMatches } from '../team/matches'

type Season = components['schemas']['SeasonResponse']

const props = defineProps<{
  playerId: string
  // Su equipo: el calendario de los partidos de sanción.
  teamId: string
  // La temporada de la ficha: «Desde» solo deja sus días.
  season: Season
  // La ausencia que se corrige; sin ella, una nueva.
  absence?: Absence
  // El aviso de sanción de «Apuntar sanción»: el formulario sale rellenado con él.
  notice?: SanctionNotice
}>()
const emit = defineEmits<{ close: []; saved: [] }>()

const draft = ref<AbsenceDraft>(
  props.absence ? absenceDraftOf(props.absence) : props.notice ? sanctionDraftOf(props.notice) : emptyAbsenceDraft(),
)
const problems = ref<AbsenceProblems>({})
const saving = ref(false)
const failure = ref<ShownError>()

// «Apuntar baja» o «Apuntar sanción» en cuanto se elige (DW-30).
const title = computed(() => {
  const verb = props.absence ? 'Corregir' : 'Apuntar'
  return draft.value.group === 'baja' ? `${verb} baja` : draft.value.group === 'sancion' ? `${verb} sanción` : `${verb} ausencia`
})
const groups = [
  { value: 'baja', label: 'Baja' },
  { value: 'sancion', label: 'Sanción' },
] as const
const reasons: { value: LeaveReason; label: string }[] = (['lesion', 'enfermedad', 'otro'] as const).map((value) => ({
  value,
  label: absenceNames[value],
}))

// Lo que falla deja de decirse en cuanto se cambia.
for (const field of ['group', 'reason', 'startDate', 'expectedReturnDate', 'actualReturnDate'] as const) {
  watch(
    () => draft.value[field],
    () => delete problems.value[field],
  )
}

// ── Los partidos de sanción (DW-28) ──
type Match = components['schemas']['MatchResponse']
type Calendar = { kind: 'idle' | 'loading' | 'error' } | { kind: 'ready'; matches: Match[] }

// No se guarda: al corregir una sanción, vacío; desde un aviso, los que propone.
const games = ref<number | null>(props.notice?.proposedMatches ?? null)
const calendar = ref<Calendar>({ kind: 'idle' })
const leaving = new AbortController()
onBeforeUnmount(() => leaving.abort())

// El calendario del equipo en la temporada, la primera vez que se elige «Sanción».
watch(
  () => draft.value.group,
  async (group) => {
    if (group !== 'sancion' || calendar.value.kind !== 'idle') return
    calendar.value = { kind: 'loading' }
    try {
      const found = await fetchAllMatches({ teamId: props.teamId, seasonId: props.season.id }, leaving.signal)
      calendar.value = found.ok ? { kind: 'ready', matches: found.data } : { kind: 'error' }
    } catch (error) {
      if (leaving.signal.aborted) return
      throw error
    }
  },
  { immediate: true },
)

const sanctionCount = computed(() => {
  const start = draft.value.startDate
  const wanted = games.value
  if (calendar.value.kind !== 'ready' || !start || !wanted || wanted < 1) return undefined
  return countSanction(calendar.value.matches, props.teamId, start, wanted)
})

// Al cambiar el número o «Desde» (o al llegar el calendario), la vuelta prevista se vuelve a calcular; si el
// calendario no tiene tantos partidos, se queda vacía. Pasar a «Baja» no la toca.
watch([games, () => draft.value.startDate, () => calendar.value.kind], () => {
  const count = sanctionCount.value
  if (draft.value.group !== 'sancion' || !count) return
  draft.value.expectedReturnDate = count.kind === 'enough' ? count.returnDate : undefined
})

const gamesHelp = computed(() => {
  if (calendar.value.kind === 'loading') return 'Mirando el calendario del equipo…'
  if (calendar.value.kind === 'error') return 'No se ha podido pedir el calendario: escribe la vuelta prevista a mano.'
  const count = sanctionCount.value
  if (count && games.value) return sanctionNote(count, games.value)
  return 'Con «Desde», rellena la vuelta prevista con el calendario del equipo.'
})

// El calendario se abre con su icono, no al llegar con el tabulador: si no, tapa los campos de debajo.
// El calendario trabaja con días de JavaScript; el formulario, con el texto que se guarda.
function dayModel(field: 'startDate' | 'expectedReturnDate' | 'actualReturnDate') {
  return computed({
    get: () => (draft.value[field] ? dateOf(draft.value[field]) : null),
    set: (value: Date | Date[] | (Date | null)[] | null | undefined) => {
      draft.value[field] = value instanceof Date ? dayOf(value) : undefined
    },
  })
}
const startDay = dayModel('startDate')
const expectedDay = dayModel('expectedReturnDate')
const actualDay = dayModel('actualReturnDate')
const seasonStart = computed(() => dateOf(props.season.startDate))
const seasonEnd = computed(() => dateOf(props.season.endDate))

// El foco, en lo primero: «Baja», o lo elegido. La ventana, al acabar de aparecer, lleva el foco a lo que tenga
// `autofocus` o a su ✕; así que se le marca.
async function focusFirst() {
  await nextTick()
  const first = document.querySelector<HTMLElement>('.absence-form input[name="absence-group"]:checked') ??
    document.querySelector<HTMLElement>('.absence-form input[name="absence-group"]')
  first?.setAttribute('autofocus', '')
  first?.focus()
}
onMounted(focusFirst)

async function focusProblem() {
  await nextTick()
  document.querySelector<HTMLElement>('.absence-form [aria-invalid="true"], .absence-form fieldset.invalid input')?.focus()
}

// ── Desde un aviso: la sanción abierta del jugador (decisiones 13 y 14) ──
type Open = { kind: 'loading' } | { kind: 'ready'; open?: Absence }
const openSanction = ref<Open>({ kind: props.notice ? 'loading' : 'ready' })
const open = computed(() => (openSanction.value.kind === 'ready' ? openSanction.value.open : undefined))
// «¿Es esta la sanción de esta tarjeta?»: sin contestar, nada.
const isThisOne = ref<boolean>()
const askThisOne = computed(() => askLinks(open.value))
const linking = computed(() => askThisOne.value && isThisOne.value === true)
const thisOneProblem = ref<string>()
watch(isThisOne, () => (thisOneProblem.value = undefined))

if (props.notice) {
  ;(async () => {
    try {
      const found = await asResult(api.GET('/absences', { params: { query: { playerId: props.playerId } }, signal: leaving.signal }))
      openSanction.value = { kind: 'ready', open: found.ok ? openSanctionOf(found.data) : undefined }
    } catch (error) {
      if (leaving.signal.aborted) return
      throw error
    }
  })()
}

function showFailure(error: ShownError) {
  failure.value = error.code === 'ABSENCE_ALREADY_OPEN' ? { ...error, message: alreadyOpenMessage('sancion') } : error
}

// Decisión 14, «Sí»: la abierta se liga a la tarjeta tal como está.
async function linkOpen(existing: Absence) {
  const body = absenceBody({ ...absenceDraftOf(existing), cardId: props.notice!.cardId })!
  const linked = await asResult(api.PUT('/absences/{absenceId}', { params: { path: { absenceId: existing.id } }, body }))
  if (linked.ok) emit('saved')
  else showFailure(linked.error)
}

// Decisión 13: la abierta, con vuelta real el día del partido de la tarjeta (o, sin él, el día en que empieza la
// nueva). Si no se puede cerrar, no se crea la nueva.
async function closeOpen(existing: Absence, startDate: string): Promise<boolean> {
  const body = absenceBody({ ...absenceDraftOf(existing), actualReturnDate: props.notice?.matchDate ?? startDate })!
  const closed = await asResult(api.PUT('/absences/{absenceId}', { params: { path: { absenceId: existing.id } }, body }))
  if (!closed.ok) failure.value = { ...closed.error, message: `No se ha podido cerrar la sanción abierta: ${closed.error.message}` }
  return closed.ok
}

async function save() {
  if (props.notice && askThisOne.value && isThisOne.value === undefined) {
    thisOneProblem.value = 'Contesta si es esta'
    await nextTick()
    document.querySelector<HTMLElement>('.absence-form input[name="absence-this-one"]')?.focus()
    return
  }
  if (linking.value && open.value) {
    failure.value = undefined
    saving.value = true
    try {
      await linkOpen(open.value)
    } finally {
      saving.value = false
    }
    return
  }
  problems.value = absenceProblems(draft.value, props.season)
  const body = absenceBody(draft.value)
  if (Object.keys(problems.value).length > 0 || !body) {
    await focusProblem()
    return
  }
  failure.value = undefined
  saving.value = true
  try {
    if (props.notice && open.value && !(await closeOpen(open.value, body.startDate))) return
    const saved = props.absence
      ? await asResult(api.PUT('/absences/{absenceId}', { params: { path: { absenceId: props.absence.id } }, body }))
      : await asResult(api.POST('/absences', { body: { ...body, playerId: props.playerId } }))
    if (saved.ok) {
      emit('saved')
      return
    }
    const error = saved.error.code === 'ABSENCE_ALREADY_OPEN' ? { ...saved.error, message: alreadyOpenMessage(body.type) } : saved.error
    const placed = placeSaveError(error, absenceFormFields)
    if ('banner' in placed) failure.value = placed.banner
    else {
      problems.value = { [placed.field === 'type' ? 'group' : (placed.field as AbsenceField)]: placed.reason }
      await focusProblem()
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog
    visible
    modal
    :header="title"
    :style="{ width: '32rem' }"
    :breakpoints="{ '640px': '95vw' }"
    @update:visible="emit('close')"
    @show="focusFirst"
  >
    <form
      class="absence-form"
      novalidate
      @submit.prevent="save"
    >
      <LoadError
        v-if="failure"
        :message="failure.message"
        :code="failure.code"
        :retry="failure.retry"
        @retry="save"
      />

      <p
        v-if="notice && openSanction.kind === 'loading'"
        role="status"
        class="note"
      >
        Mirando si tiene una sanción abierta…
      </p>
      <fieldset
        v-if="askThisOne"
        :class="['choices', { invalid: thisOneProblem }]"
        :aria-describedby="thisOneProblem ? 'absence-this-one-error' : 'absence-this-one-help'"
      >
        <legend>¿Es esta la sanción de esta tarjeta?</legend>
        <p
          id="absence-this-one-help"
          class="note"
        >
          Tiene una sanción abierta desde el {{ shortDay(open!.startDate) }}, apuntada sin tarjeta.
        </p>
        <label class="choice">
          <input
            v-model="isThisOne"
            type="radio"
            name="absence-this-one"
            :value="true"
          >
          Sí, es esta
        </label>
        <label class="choice">
          <input
            v-model="isThisOne"
            type="radio"
            name="absence-this-one"
            :value="false"
          >
          No, es otra
        </label>
        <small
          v-if="thisOneProblem"
          id="absence-this-one-error"
          class="error"
        >{{ thisOneProblem }}</small>
      </fieldset>
      <p
        v-if="linking"
        class="note strong"
      >
        Se liga a esta tarjeta tal como está: no se cierra ni se abre otra.
      </p>
      <p
        v-else-if="notice && open && (!askThisOne || isThisOne === false)"
        class="note strong"
      >
        {{ closingText(open) }}
      </p>

      <template v-if="!linking">
        <fieldset
          :class="['segmented', { invalid: problems.group }]"
          :aria-describedby="problems.group ? 'absence-group-error' : undefined"
        >
          <legend>Tipo<span aria-hidden="true">*</span> <span class="visually-hidden">(obligatorio)</span></legend>
          <div class="segments">
            <label
              v-for="group in groups"
              :key="group.value"
              class="segment"
            >
              <input
                v-model="draft.group"
                type="radio"
                name="absence-group"
                :value="group.value"
              >
              <span>{{ group.label }}</span>
            </label>
          </div>
          <small
            v-if="problems.group"
            id="absence-group-error"
            class="error"
          >{{ problems.group }}</small>
        </fieldset>

        <fieldset
          v-if="draft.group === 'baja'"
          :class="['choices', { invalid: problems.reason }]"
          :aria-describedby="problems.reason ? 'absence-reason-error' : undefined"
        >
          <legend>Motivo<span aria-hidden="true">*</span> <span class="visually-hidden">(obligatorio)</span></legend>
          <label
            v-for="reason in reasons"
            :key="reason.value"
            class="choice"
          >
            <input
              v-model="draft.reason"
              type="radio"
              name="absence-reason"
              :value="reason.value"
            >
            {{ reason.label }}
          </label>
          <small
            v-if="problems.reason"
            id="absence-reason-error"
            class="error"
          >{{ problems.reason }}</small>
        </fieldset>

        <FormField
          v-if="draft.group === 'sancion'"
          id="absence-games"
          label="Partidos de sanción"
          :required="false"
          :help="gamesHelp"
        >
          <template #default="{ describedBy }">
            <InputNumber
              v-model="games"
              input-id="absence-games"
              class="games"
              :min="1"
              :max="99"
              :use-grouping="false"
              :aria-describedby="describedBy"
            />
          </template>
        </FormField>

        <div class="dates">
          <FormField
            id="absence-start"
            label="Desde"
            :required="true"
            :error="problems.startDate"
          >
            <template #default="{ describedBy, invalid }">
              <DatePicker
                v-model="startDay"
                input-id="absence-start"
                date-format="dd/mm/yy"
                :min-date="seasonStart"
                :max-date="seasonEnd"
                show-icon
                icon-display="input"
                :show-on-focus="false"
                :invalid="invalid"
                :aria-invalid="invalid || undefined"
                :aria-describedby="describedBy"
              />
            </template>
          </FormField>
          <FormField
            id="absence-expected"
            label="Vuelta prevista"
            :required="false"
            :error="problems.expectedReturnDate"
          >
            <template #default="{ describedBy, invalid }">
              <DatePicker
                v-model="expectedDay"
                input-id="absence-expected"
                date-format="dd/mm/yy"
                :min-date="startDay ?? undefined"
                show-icon
                icon-display="input"
                :show-on-focus="false"
                show-button-bar
                :invalid="invalid"
                :aria-invalid="invalid || undefined"
                :aria-describedby="describedBy"
              />
            </template>
          </FormField>
          <FormField
            id="absence-actual"
            label="Vuelta"
            help="Cuando vuelve de verdad: con ella, se da de alta"
            :required="false"
            :error="problems.actualReturnDate"
          >
            <template #default="{ describedBy, invalid }">
              <DatePicker
                v-model="actualDay"
                input-id="absence-actual"
                date-format="dd/mm/yy"
                :min-date="startDay ?? undefined"
                show-icon
                icon-display="input"
                :show-on-focus="false"
                show-button-bar
                :invalid="invalid"
                :aria-invalid="invalid || undefined"
                :aria-describedby="describedBy"
              />
            </template>
          </FormField>
        </div>

        <FormField
          id="absence-comment"
          label="Comentario"
          :required="false"
        >
          <Textarea
            id="absence-comment"
            v-model="draft.comment"
            rows="2"
            maxlength="500"
          />
        </FormField>
      </template>
    </form>
    <template #footer>
      <Button
        label="Guardar"
        :loading="saving"
        @click="save"
      />
      <Button
        label="Cancelar"
        severity="secondary"
        @click="emit('close')"
      />
    </template>
  </Dialog>
</template>

<style scoped>
.absence-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
fieldset {
  margin: 0;
  padding: 0;
  border: none;
}
legend {
  margin-bottom: 0.375rem;
  padding: 0;
  font-weight: 600;
}
/* «Baja | Sanción», dos mitades de un mismo botón; la elegida, rellena (decisión 4f). */
.segments {
  display: inline-flex;
  border: 1px solid var(--p-content-border-color);
  border-radius: 6px;
  overflow: hidden;
}
.segment {
  position: relative;
  cursor: pointer;
}
.segment + .segment {
  border-left: 1px solid var(--p-content-border-color);
}
/* La casilla no se ve, pero sigue ahí para el teclado y el lector de pantalla. */
.segment input {
  position: absolute;
  opacity: 0;
  inset: 0;
  margin: 0;
  cursor: pointer;
}
.segment span {
  display: block;
  min-width: 6rem;
  padding: 0.5rem 1rem;
  text-align: center;
  font-weight: 600;
}
.segment input:checked + span {
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
}
.segment input:focus-visible + span {
  outline: 2px solid var(--p-primary-color);
  outline-offset: -4px;
}
.segmented.invalid .segments {
  border-color: var(--p-estado-fallo);
}
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.25rem;
}
.choices legend {
  width: 100%;
}
.choice {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
}
.games {
  width: 6rem;
}
.note {
  margin: 0;
  color: var(--p-text-muted-color);
}
.note.strong {
  color: var(--p-estado-aviso);
  font-weight: 600;
}
.games :deep(input) {
  width: 100%;
}
.dates {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  gap: 1rem;
}
.error {
  display: block;
  width: 100%;
  margin-top: 0.375rem;
  color: var(--p-estado-fallo);
  font-weight: 600;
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
