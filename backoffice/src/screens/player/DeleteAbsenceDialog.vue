<!-- «Borrar» una ausencia (plan R8, §3 y decisión 4e, DW-30): pide confirmación y explica que es para lo apuntado
     por error; lo que ocurrió se da de alta (D-40). El foco empieza en «Cancelar», el botón que no cambia nada, como
     al dar de baja a un jugador. -->
<script setup lang="ts">
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import { computed, nextTick, onMounted, ref } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import LoadError from '../../components/LoadError.vue'
import { type Absence, absenceNames, formatAbsenceDay } from './absences'

const props = defineProps<{ absence: Absence }>()
const emit = defineEmits<{ close: []; deleted: [] }>()

const deleting = ref(false)
const failure = ref<ShownError>()

const what = computed(() => `${absenceNames[props.absence.type]} desde el ${formatAbsenceDay(props.absence.startDate)}`)

async function focusCancel() {
  await nextTick()
  document.getElementById('delete-absence-cancel')?.focus()
}
onMounted(focusCancel)

async function remove() {
  deleting.value = true
  failure.value = undefined
  try {
    const done = await asResult(api.DELETE('/absences/{absenceId}', { params: { path: { absenceId: props.absence.id } } }))
    if (done.ok) emit('deleted')
    else failure.value = done.error
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <Dialog
    visible
    modal
    header="Borrar la ausencia"
    :style="{ width: '30rem' }"
    :breakpoints="{ '640px': '95vw' }"
    @update:visible="emit('close')"
    @show="focusCancel"
  >
    <div class="delete">
      <LoadError
        v-if="failure"
        :message="failure.message"
        :code="failure.code"
        :retry="failure.retry"
        @retry="remove"
      />
      <p class="question">
        ¿Borrar esta ausencia? {{ what }}.
      </p>
      <ul>
        <li>Es para lo apuntado por error: deja de salir en la ficha, en la plantilla y en el acta.</li>
        <li>Si la ausencia ocurrió y ya ha vuelto, no la borres: dale de alta.</li>
      </ul>
    </div>
    <template #footer>
      <Button
        label="Borrar"
        severity="danger"
        :loading="deleting"
        @click="remove"
      />
      <Button
        id="delete-absence-cancel"
        label="Cancelar"
        severity="secondary"
        @click="emit('close')"
      />
    </template>
  </Dialog>
</template>

<style scoped>
.delete p,
.delete ul {
  margin: 0 0 0.5rem;
}
.question {
  font-weight: 600;
}
</style>
