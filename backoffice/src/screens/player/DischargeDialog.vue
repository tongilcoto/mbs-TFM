<!-- «Dar de alta» una ausencia abierta (plan R8, §3 y decisión 4d, DW-30): una sola fecha, «Vuelve el», con hoy si no se
     cambia. Puede ser un día posterior a hoy, y hasta ese día sigue en curso (D-142); no antes de su inicio. Dar de
     alta es escribir la vuelta (D-40): se manda la ausencia entera con ella (D-139). -->
<script setup lang="ts">
import Button from 'primevue/button'
import DatePicker from 'primevue/datepicker'
import Dialog from 'primevue/dialog'
import { computed, nextTick, onMounted, ref } from 'vue'
import { api } from '../../api/client'
import { placeSaveError, type ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import FormField from '../../components/FormField.vue'
import LoadError from '../../components/LoadError.vue'
import { dateOf, dayOf } from './absenceForm'
import { type Absence, absenceNames, formatAbsenceDay } from './absences'

const props = defineProps<{ absence: Absence; today: string }>()
const emit = defineEmits<{ close: []; saved: [] }>()

// Hoy; o su inicio, si aún no ha empezado: la vuelta no puede ser antes.
const day = ref<string | undefined>(props.today < props.absence.startDate ? props.absence.startDate : props.today)
const problem = ref<string>()
const saving = ref(false)
const failure = ref<ShownError>()

const what = computed(() => `${absenceNames[props.absence.type]} desde el ${formatAbsenceDay(props.absence.startDate)}`)
const picked = computed({
  get: () => (day.value ? dateOf(day.value) : null),
  set: (value: Date | Date[] | (Date | null)[] | null | undefined) => {
    day.value = value instanceof Date ? dayOf(value) : undefined
    problem.value = undefined
  },
})
const start = computed(() => dateOf(props.absence.startDate))

async function focusDay() {
  await nextTick()
  const input = document.getElementById('discharge-day')
  input?.setAttribute('autofocus', '')
  input?.focus()
}
onMounted(focusDay)

async function save() {
  if (!day.value) {
    problem.value = 'Este campo es obligatorio'
    await focusDay()
    return
  }
  if (day.value < props.absence.startDate) {
    problem.value = 'No puede ser antes de que empiece'
    await focusDay()
    return
  }
  failure.value = undefined
  saving.value = true
  try {
    const { type, startDate, expectedReturnDate, comment, cardId } = props.absence
    const body = { type, startDate, expectedReturnDate: expectedReturnDate ?? null, actualReturnDate: day.value, comment: comment ?? null, cardId: cardId ?? null }
    const saved = await asResult(api.PUT('/absences/{absenceId}', { params: { path: { absenceId: props.absence.id } }, body }))
    if (saved.ok) {
      emit('saved')
      return
    }
    const placed = placeSaveError(saved.error, ['actualReturnDate'])
    if ('banner' in placed) failure.value = placed.banner
    else problem.value = placed.reason
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog
    visible
    modal
    header="Dar de alta"
    :style="{ width: '26rem' }"
    :breakpoints="{ '640px': '95vw' }"
    @update:visible="emit('close')"
    @show="focusDay"
  >
    <form
      class="discharge"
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
      <p class="what">
        {{ what }}
      </p>
      <FormField
        id="discharge-day"
        label="Vuelve el"
        :required="true"
        help="Si es un día que aún no ha llegado, hasta entonces sigue en curso."
        :error="problem"
      >
        <template #default="{ describedBy, invalid }">
          <DatePicker
            v-model="picked"
            input-id="discharge-day"
            date-format="dd/mm/yy"
            :min-date="start"
            show-icon
            icon-display="input"
            :show-on-focus="false"
            :invalid="invalid"
            :aria-invalid="invalid || undefined"
            :aria-describedby="describedBy"
          />
        </template>
      </FormField>
    </form>
    <template #footer>
      <Button
        label="Dar de alta"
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
.discharge {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.what {
  margin: 0;
  font-weight: 600;
}
</style>
