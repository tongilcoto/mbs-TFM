<!-- La ventana «Competición» (plan R9, §3; DW-38): corregir el nombre (división y grupo) y escribir los umbrales de
     los tramos de sanción. Debajo del campo, al momento, los tramos que salen. «Guardar» manda solo lo que cambió:
     el nombre por `updateCompetition`, los tramos por `replaceSanctionBrackets` (D-51); lo que no se puede guardar se
     avisa bajo su campo y la ventana sigue abierta. La categoría, el género y los códigos no se enseñan: tras
     sincronizar no se cambian (D-151), y borrar y corregir códigos van a la R13. -->
<script setup lang="ts">
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import { computed, nextTick, ref, watch } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import FormField from '../../components/FormField.vue'
import LoadError from '../../components/LoadError.vue'
import { bracketsPreview, namePatch, readThresholds, sameThresholds, thresholdsInput } from './competitionForm'

type Competition = components['schemas']['CompetitionResponse']
type Bracket = components['schemas']['SanctionBracketResponse']

const props = defineProps<{ competition: Competition; brackets: Bracket[] }>()
// `saved`, cada parte que se ha guardado, para que la fila la pinte aunque la otra falle; `close`, al acabar.
const emit = defineEmits<{
  close: []
  saved: [part: { competition: Competition } | { brackets: Bracket[] }]
}>()

const division = ref(props.competition.divisionLabel)
const group = ref(props.competition.groupLabel)
const thresholds = ref(thresholdsInput(props.brackets))
const problems = ref<{ division?: string; group?: string; thresholds?: string }>({})
const saving = ref(false)
const failure = ref<ShownError>()

// Lo que se guarda contra lo que había: después de guardar una parte, la otra sigue comparándose con lo nuevo.
let current = { competition: props.competition, thresholds: props.brackets.map((b) => b.yellowTo) }

// El aviso deja de decirse en cuanto se toca el campo.
watch(division, () => delete problems.value.division)
watch(group, () => delete problems.value.group)
watch(thresholds, () => delete problems.value.thresholds)

// Debajo del campo, al momento. Mientras no se lee, nada: el aviso sale al guardar.
const preview = computed(() => {
  const read = readThresholds(thresholds.value)
  return read.ok ? bracketsPreview(read.values) : undefined
})

async function save() {
  const name = namePatch(current.competition, division.value, group.value)
  const read = readThresholds(thresholds.value)
  problems.value = { ...(name.ok ? {} : name.problems), ...(read.ok ? {} : { thresholds: read.reason }) }
  if (!name.ok || !read.ok) {
    await nextTick()
    document.querySelector<HTMLElement>('.competition-form [aria-invalid="true"]')?.focus()
    return
  }
  failure.value = undefined
  saving.value = true
  try {
    const competitionId = current.competition.id
    if (Object.keys(name.patch).length > 0) {
      const saved = await asResult(
        api.PATCH('/competitions/{competitionId}', { params: { path: { competitionId } }, body: name.patch }),
      )
      if (!saved.ok) {
        failure.value = saved.error
        return
      }
      current = { ...current, competition: saved.data }
      emit('saved', { competition: saved.data })
    }
    if (!sameThresholds(read.values, current.thresholds)) {
      const saved = await asResult(
        api.PUT('/sanction-brackets', { params: { query: { competitionId } }, body: { thresholds: read.values } }),
      )
      if (!saved.ok) {
        failure.value = saved.error
        return
      }
      current = { ...current, thresholds: read.values }
      emit('saved', { brackets: saved.data })
    }
    emit('close')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Dialog
    visible
    modal
    header="Competición"
    :style="{ width: '32rem' }"
    :breakpoints="{ '640px': '95vw' }"
    @update:visible="emit('close')"
  >
    <p class="subtitle">
      {{ competition.displayName }}
    </p>
    <form
      class="competition-form"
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

      <fieldset>
        <legend>Nombre</legend>
        <div class="name">
          <FormField
            id="competition-division"
            label="División"
            :required="true"
            :error="problems.division"
          >
            <template #default="{ describedBy, invalid }">
              <InputText
                id="competition-division"
                v-model="division"
                autocomplete="off"
                :invalid="invalid"
                :aria-invalid="invalid || undefined"
                :aria-describedby="describedBy"
              />
            </template>
          </FormField>
          <FormField
            id="competition-group"
            label="Grupo"
            :required="true"
            :error="problems.group"
          >
            <template #default="{ describedBy, invalid }">
              <InputText
                id="competition-group"
                v-model="group"
                autocomplete="off"
                :invalid="invalid"
                :aria-invalid="invalid || undefined"
                :aria-describedby="describedBy"
              />
            </template>
          </FormField>
        </div>
      </fieldset>

      <fieldset>
        <legend>Tramos de sanción</legend>
        <FormField
          id="competition-thresholds"
          label="Amarillas que llevan a un partido de sanción, de menor a mayor"
          :required="false"
          :error="problems.thresholds"
        >
          <template #default="{ describedBy, invalid }">
            <InputText
              id="competition-thresholds"
              v-model="thresholds"
              autocomplete="off"
              placeholder="Por ejemplo: 5, 10, 13, 16"
              :invalid="invalid"
              :aria-invalid="invalid || undefined"
              :aria-describedby="[describedBy, 'competition-thresholds-preview'].filter(Boolean).join(' ')"
            />
          </template>
        </FormField>
        <!-- Lo dice el lector al cambiar, sin mover el foco (LLD-B §10.3). -->
        <p
          id="competition-thresholds-preview"
          :class="['preview', { muted: preview === 'Sin sanción por acumulación de amarillas' }]"
          aria-live="polite"
        >
          {{ preview }}
        </p>
        <p class="warning">
          Cuenta todas las amarillas de la temporada, también las de antes del cambio.
        </p>
      </fieldset>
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
.subtitle {
  margin-top: 0;
  color: var(--p-text-muted-color);
}
.competition-form {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
fieldset {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  border: none;
}
legend {
  margin-bottom: 0.5rem;
  padding: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--p-text-muted-color);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.name {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
  gap: 1rem;
}
.preview {
  min-height: 1.25rem;
  margin: 0;
}
.muted {
  color: var(--p-text-muted-color);
}
.warning {
  margin: 0;
  color: var(--p-estado-aviso);
  font-size: 0.875rem;
}
</style>
