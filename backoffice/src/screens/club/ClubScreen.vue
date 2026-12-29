<!-- Club: el escudo, que se guarda al elegirlo (ClubCrest.vue); el nombre y el nombre corto, en campos siempre
     editables, con «Así se verá», y lo que no se cambia (plan R14, §3; DW-63). El club lo tiene ya el marco (club.ts): al abrir no se pide nada, y al guardar se deja ahí el que
     devuelve el servidor, y la cabecera y la pestaña cambian en el momento (LLD-B §8.1). -->
<script setup lang="ts">
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { api } from '../../api/client'
import { placeSaveError, type ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import { club } from '../../club'
import FormField from '../../components/FormField.vue'
import LeaveDialog from '../../components/LeaveDialog.vue'
import LoadError from '../../components/LoadError.vue'
import { useLeaveGuard } from '../../leaving'
import { announce } from '../../notice'
import { namesOf } from '../../theme/names'
import { type ClubNames, namesPatch, namesProblems, publishedText } from './clubForm'
import ClubCrest from './ClubCrest.vue'
import NamesPreview from './NamesPreview.vue'

// El marco no pinta ninguna pantalla hasta tener el club (App.vue).
const saved = computed(() => club.value!)

const form = reactive<ClubNames>({ name: saved.value.name, shortName: saved.value.shortName })
const problems = ref<Partial<Record<keyof ClubNames, string>>>({})
const failure = ref<ShownError>()
const saving = ref(false)

const patch = computed(() => namesPatch(saved.value, form))
const hasChanges = computed(() => Object.keys(patch.value).length > 0)

// El aviso deja de decirse en cuanto se toca el campo.
watch(() => form.name, () => delete problems.value.name)
watch(() => form.shortName, () => delete problems.value.shortName)

// En «Así se verá», un nombre vacío es un hueco.
const shown = (text: string) => text.trim() || '…'

function backToSaved() {
  form.name = saved.value.name
  form.shortName = saved.value.shortName
}

function undo() {
  backToSaved()
  problems.value = {}
  failure.value = undefined
  keepFocus()
}

// Al quedarse sin cambios, los dos botones se apagan, y el foco se perdería con el que se acaba de pulsar: va al primer
// campo. Si se guardó con Intro desde un campo, se queda en él.
async function keepFocus() {
  const wasOnButton = document.activeElement instanceof HTMLButtonElement
  await nextTick()
  if (wasOnButton || document.activeElement === document.body) document.getElementById('club-name')?.focus()
}

async function focusProblem() {
  await nextTick()
  document.querySelector<HTMLElement>('.names [aria-invalid="true"]')?.focus()
}

async function save() {
  // Intro en un campo también guarda, aunque el botón esté apagado.
  if (saving.value || !hasChanges.value) return
  failure.value = undefined
  problems.value = namesProblems(patch.value)
  if (Object.keys(problems.value).length > 0) return focusProblem()

  saving.value = true
  const result = await asResult(api.PATCH('/club', { body: patch.value }))
  saving.value = false
  if (result.ok) {
    club.value = result.data
    backToSaved()
    announce('Guardado')
    return keepFocus()
  }
  const placed = placeSaveError(result.error, Object.keys(form))
  if ('banner' in placed) {
    failure.value = placed.banner
    return
  }
  problems.value = { [placed.field]: placed.reason }
  return focusProblem()
}

const { asking, answer } = useLeaveGuard(() => hasChanges.value)

const federationNames = namesOf('FederationCode')
</script>

<template>
  <h1>Club</h1>

  <div class="club">
    <ClubCrest />

    <form
      class="names"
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
      <FormField
        id="club-name"
        v-slot="{ describedBy, invalid }"
        label="Nombre"
        :required="true"
        help="El completo, el de los partidos y la clasificación."
        :error="problems.name"
      >
        <InputText
          id="club-name"
          v-model="form.name"
          autocomplete="off"
          :readonly="saving"
          :invalid="invalid"
          :aria-invalid="invalid || undefined"
          :aria-describedby="describedBy"
        />
      </FormField>
      <FormField
        id="club-short-name"
        v-slot="{ describedBy, invalid }"
        label="Nombre corto"
        :required="true"
        help="El de la cabecera y la pestaña del navegador."
        :error="problems.shortName"
      >
        <InputText
          id="club-short-name"
          v-model="form.shortName"
          autocomplete="off"
          :readonly="saving"
          :invalid="invalid"
          :aria-invalid="invalid || undefined"
          :aria-describedby="describedBy"
        />
      </FormField>
      <div class="actions">
        <Button
          type="submit"
          label="Guardar"
          :disabled="!hasChanges"
          :loading="saving"
        />
        <Button
          type="button"
          label="Deshacer los cambios"
          severity="secondary"
          :disabled="!hasChanges || saving"
          @click="undo"
        />
      </div>
    </form>

    <NamesPreview
      :name="shown(form.name)"
      :short-name="shown(form.shortName)"
      :name-changed="patch.name !== undefined"
      :short-name-changed="patch.shortName !== undefined"
      :crest-url="saved.crestUrl"
    />

    <section aria-labelledby="club-read-only-title">
      <h2 id="club-read-only-title">
        De solo lectura
      </h2>
      <dl>
        <dt>Dirección</dt>
        <dd>{{ saved.slug }}</dd>
        <dt>Federación</dt>
        <dd>{{ federationNames[saved.federation] }} ({{ saved.federation.toUpperCase() }})</dd>
        <dt>La federación publica</dt>
        <dd>{{ publishedText(saved) }}</dd>
      </dl>
    </section>
  </div>

  <LeaveDialog
    :visible="asking"
    @stay="answer(false)"
    @leave="answer(true)"
  />
</template>

<style scoped>
.club {
  display: flex;
  flex-direction: column;
  gap: 2rem;
  max-width: 44rem;
}
.names {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}
h2 {
  margin: 0 0 0.75rem;
  font-size: 1.25rem;
}
dl {
  margin: 0;
}
dt {
  font-size: 0.875rem;
  color: var(--p-text-muted-color);
}
dd {
  margin: 0.125rem 0 0.75rem;
}
</style>
