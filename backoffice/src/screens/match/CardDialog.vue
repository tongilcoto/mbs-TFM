<!-- El formulario de la tarjeta (plan R7, decisión 5e; R7.3, P5 y P6): «+ Añadir tarjeta» lo abre vacío y el icono
     «Corregir» de una tarjeta, con lo que tiene. Obligatorios, el jugador y la tarjeta; el minuto y el comentario,
     no, y se pueden quitar (decisión 1 de R7.17: al corregir se manda la tarjeta entera). La tarjeta es de un jugador
     del club con el equipo de la página (D-128): las del rival no se apuntan (D-136). En una de la Federación quedan
     fijos el jugador, el minuto y la tarjeta; solo se escribe el comentario (D-136, punto 4).
     La tarjeta repetida y la segunda amarilla con una amarilla suelta las rechaza el servidor, y el formulario lo dice
     arriba (D-45, D-46). -->
<script setup lang="ts">
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import FormField from '../../components/FormField.vue'
import LoadError from '../../components/LoadError.vue'
import { shownName } from '../../components/playerName'
import CardMark from './CardMark.vue'
import { cardBody, cardDraftOf, type CardDraft, cardKinds, cardProblems, emptyCardDraft } from './cards'
import { playerOptions, readMatchMinute } from './goals'
import type { LineupRow } from './lineup'

type Player = components['schemas']['PlayerResponse']
type Card = components['schemas']['CardResponse']

const props = defineProps<{
  matchId: string
  // El equipo de la página: con el que jugaba el de la tarjeta (D-128).
  teamId: string
  // La convocatoria de la página: la lista del jugador (R7.3, P6).
  lineup: LineupRow[]
  players: Map<string, Player>
  // La tarjeta que se corrige; sin ella, una nueva.
  card?: Card
}>()
const emit = defineEmits<{ close: []; saved: [] }>()

const draft = ref<CardDraft>(props.card ? cardDraftOf(props.card) : emptyCardDraft())
const problems = ref<{ player?: string; kind?: string; minute?: string }>({})
const saving = ref(false)
const failure = ref<ShownError>()

// Lo que falta deja de decirse en cuanto se rellena.
watch(
  () => draft.value.playerId,
  () => delete problems.value.player,
)
watch(
  () => draft.value.kind,
  () => delete problems.value.kind,
)
watch(
  () => draft.value.minute,
  () => delete problems.value.minute,
)

const locked = computed(() => props.card?.fromReport === true)
const title = computed(() => (props.card ? 'Corregir la tarjeta' : 'Añadir una tarjeta'))
// La convocatoria y, si la tarjeta es de alguien que no está en ella, también él: si no, el campo saldría vacío.
const people = computed(() => {
  const options = playerOptions(props.lineup)
  const player = props.card ? props.players.get(props.card.playerId) : undefined
  if (player && !options.some((option) => option.value === player.id)) options.push({ value: player.id, label: shownName(player.fullName) })
  return options
})

// El foco, en el primer campo que se puede cambiar: el jugador, o el comentario en una de la Federación. La ventana,
// al acabar de aparecer, lleva el foco a lo que tenga `autofocus` o a su ✕; así que se le marca.
async function focusFirst() {
  await nextTick()
  const first = document.getElementById(locked.value ? 'card-comment' : 'card-player')
  first?.setAttribute('autofocus', '')
  first?.focus()
}
onMounted(focusFirst)

async function save() {
  const read = readMatchMinute(draft.value.minute)
  problems.value = { ...cardProblems(draft.value), ...(read.ok ? {} : { minute: read.reason }) }
  const { playerId, kind } = draft.value
  if (!read.ok || !playerId || !kind) {
    await nextTick()
    document.querySelector<HTMLElement>('.card-form [aria-invalid="true"], .card-form .kinds.invalid input')?.focus()
    return
  }
  failure.value = undefined
  saving.value = true
  try {
    const body = cardBody(kind, draft.value.comment, read.minute)
    const saved = props.card
      ? await asResult(api.PUT('/cards/{cardId}', { params: { path: { cardId: props.card.id } }, body }))
      : await asResult(api.POST('/cards', { body: { ...body, playerId, matchId: props.matchId, teamId: props.teamId } }))
    if (saved.ok) emit('saved')
    else failure.value = saved.error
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
    :style="{ width: '30rem' }"
    :breakpoints="{ '640px': '95vw' }"
    @update:visible="emit('close')"
    @show="focusFirst"
  >
    <form
      class="card-form"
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
        id="card-player"
        label="Jugador"
        :required="true"
        :error="problems.player"
      >
        <template #default="{ describedBy, invalid }">
          <Select
            v-model="draft.playerId"
            label-id="card-player"
            aria-labelledby="card-player-label"
            :aria-describedby="describedBy"
            :aria-invalid="invalid || undefined"
            :invalid="invalid"
            :options="people"
            option-label="label"
            option-value="value"
            placeholder="Sin elegir"
            :disabled="locked"
            filter
            filter-placeholder="Buscar"
          />
        </template>
      </FormField>

      <fieldset
        :class="['kinds', { invalid: problems.kind }]"
        :aria-describedby="problems.kind ? 'card-kind-error' : undefined"
      >
        <legend>Tarjeta<span aria-hidden="true">*</span> <span class="visually-hidden">(obligatorio)</span></legend>
        <label
          v-for="kind in cardKinds"
          :key="kind.value"
          class="choice"
        >
          <input
            v-model="draft.kind"
            type="radio"
            name="card-kind"
            :value="kind.value"
            :disabled="locked"
          >
          <CardMark :kind="kind.value" />
          {{ kind.label }}
        </label>
        <small
          v-if="problems.kind"
          id="card-kind-error"
          class="error"
        >{{ problems.kind }}</small>
      </fieldset>

      <FormField
        id="card-minute"
        label="Minuto"
        :required="false"
        :error="problems.minute"
      >
        <template #default="{ describedBy, invalid }">
          <InputText
            id="card-minute"
            v-model="draft.minute"
            class="minute"
            inputmode="numeric"
            autocomplete="off"
            :disabled="locked"
            :invalid="invalid"
            :aria-invalid="invalid || undefined"
            :aria-describedby="describedBy"
          />
        </template>
      </FormField>

      <FormField
        id="card-comment"
        label="Comentarios"
        :required="false"
      >
        <Textarea
          id="card-comment"
          v-model="draft.comment"
          rows="2"
          maxlength="500"
        />
      </FormField>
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
.card-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
fieldset {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.25rem;
  margin: 0;
  padding: 0;
  border: none;
}
legend {
  width: 100%;
  margin-bottom: 0.375rem;
  padding: 0;
  font-weight: 600;
}
.choice {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
}
.error {
  width: 100%;
  color: var(--p-estado-fallo);
  font-weight: 600;
}
.minute {
  width: 6rem;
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
