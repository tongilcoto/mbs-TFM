<!-- El formulario del gol (plan R7, decisiones 5d y 7; R7.3, P5 y P6): «+ Añadir gol» lo abre vacío y el icono
     «Completar» de un gol, con lo que tiene. Lo único obligatorio es el equipo que marca; todo lo demás se puede
     dejar sin elegir, y quitar lo elegido (decisión 1 de R7.17: al corregir se manda el gol entero).

     Lo que pregunta depende de lo elegido (goals.ts): «En propia puerta», a la izquierda del goleador, cambia de qué
     equipo es el que lo mete y quita la asistencia, pero el tipo se sigue preguntando: la jugada del rival que lo
     provocó (D-152); en un gol del rival el goleador es «Jugador rival», y sale «Nuestro portero» (D-153); en un
     penalti, la zona no ofrece «Fuera del área» y no hay lado del remate. En un gol de la Federación quedan
     fijos el equipo, el goleador, la propia puerta, el minuto y si fue penalti (D-135, punto 6). -->
<script setup lang="ts">
import Button from 'primevue/button'
import Checkbox from 'primevue/checkbox'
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
import { optionsOf } from '../../theme/names'
import { creation, draftOf, emptyDraft, formShape, goalBody, type GoalDraft, goalkeeperOptions, playerOptions, readMatchMinute, tidy } from './goals'
import type { LineupRow } from './lineup'

type Match = components['schemas']['MatchDetailResponse']
type Player = components['schemas']['PlayerResponse']
type Goal = components['schemas']['GoalResponse']

const props = defineProps<{
  match: Match
  // El equipo de la página: el primero de los dos que pueden marcar, y el que marca en un gol nuevo.
  teamId: string
  // La convocatoria de la página: la lista del goleador y del asistente (R7.3, P6).
  lineup: LineupRow[]
  players: Map<string, Player>
  // El gol que se completa; sin él, uno nuevo.
  goal?: Goal
}>()
const emit = defineEmits<{ close: []; saved: [] }>()

const draft = ref<GoalDraft>(props.goal ? draftOf(props.goal) : emptyDraft(props.teamId))
const minuteProblem = ref<string>()
const saving = ref(false)
const failure = ref<ShownError>()

const isOwnTeam = (teamId: string) => (props.match.home.teamId === teamId ? props.match.home : props.match.away).isOwn
const fromReport = computed(() => (props.goal?.fromReport ? props.goal : undefined))
const shape = computed(() => formShape(draft.value, isOwnTeam, fromReport.value))
// Lo que deja de preguntar, vacío al momento: así no se guarda lo que ya no se ve.
watch(
  [() => draft.value.scoringTeamId, () => draft.value.ownGoal, () => draft.value.playType, () => draft.value.assisted],
  () => (draft.value = tidy(draft.value, isOwnTeam)),
)

// El de la página, primero; después, el otro.
const teams = computed(() => {
  const { home, away } = props.match
  return (home.teamId === props.teamId ? [home, away] : [away, home]).map((team) => ({ value: team.teamId, label: team.nameWithLetter }))
})
// La convocatoria y, si el gol nombra a alguien que no está en ella, también él: si no, el campo saldría vacío.
const people = computed(() => {
  const options = playerOptions(props.lineup)
  for (const id of [props.goal?.scorerPlayerId, props.goal?.assistPlayerId]) {
    const player = id ? props.players.get(id) : undefined
    if (player && !options.some((option) => option.value === id)) options.push({ value: player.id, label: shownName(player.fullName) })
  }
  return options
})
// Los que jugaron y, si el gol ya nombra a otro, también él (como arriba).
const goalkeepers = computed(() => {
  const options = goalkeeperOptions(props.lineup)
  const id = props.goal?.goalkeeperPlayerId
  const player = id ? props.players.get(id) : undefined
  if (player && !options.some((option) => option.value === id)) options.push({ value: player.id, label: shownName(player.fullName) })
  return options
})
const sides = optionsOf('GoalSide')
const bodyParts = optionsOf('GoalBodyPart')
const title = computed(() => (props.goal ? 'Completar el gol' : 'Añadir un gol'))

// El foco, en el primer campo que se puede cambiar: el equipo en uno nuevo, el tipo en uno de la Federación. La
// ventana, al acabar de aparecer, lleva el foco a lo que tenga `autofocus` o a su ✕; así que se le marca.
async function focusFirst() {
  await nextTick()
  const first = document.querySelector<HTMLElement>('#goal-team input:not([disabled])') ?? document.getElementById('goal-type')
  first?.setAttribute('autofocus', '')
  first?.focus()
}
onMounted(focusFirst)

async function save() {
  const read = readMatchMinute(draft.value.minute)
  if (!read.ok) {
    minuteProblem.value = read.reason
    await nextTick()
    document.getElementById('goal-minute')?.focus()
    return
  }
  minuteProblem.value = undefined
  failure.value = undefined
  saving.value = true
  try {
    const body = goalBody(tidy(draft.value, isOwnTeam), read.minute)
    const saved = props.goal
      ? await asResult(api.PUT('/goals/{goalId}', { params: { path: { goalId: props.goal.id } }, body }))
      : await asResult(api.POST('/goals', { body: { ...creation(body), matchId: props.match.id, scoringTeamId: draft.value.scoringTeamId } }))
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
    :style="{ width: '36rem' }"
    :breakpoints="{ '640px': '95vw' }"
    @update:visible="emit('close')"
    @show="focusFirst"
  >
    <form
      class="goal-form"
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

      <fieldset
        id="goal-team"
        class="team"
      >
        <legend>Equipo que marca<span aria-hidden="true">*</span> <span class="visually-hidden">(obligatorio)</span></legend>
        <label
          v-for="team in teams"
          :key="team.value"
          class="choice"
        >
          <input
            v-model="draft.scoringTeamId"
            type="radio"
            name="goal-team"
            :value="team.value"
            :disabled="shape.locked.team"
          >
          {{ team.label }}
        </label>
      </fieldset>

      <!-- «En propia puerta» a la izquierda del goleador: cambia de qué equipo es (5d). -->
      <div class="scorer-line">
        <label class="choice own-goal">
          <Checkbox
            v-model="draft.ownGoal"
            binary
            input-id="goal-own"
            :disabled="shape.locked.ownGoal"
          />
          En propia puerta
        </label>
        <FormField
          id="goal-scorer"
          label="Goleador"
          :required="false"
          class="grow"
        >
          <InputText
            v-if="shape.rivalScorer"
            id="goal-scorer"
            model-value="Jugador rival"
            disabled
          />
          <Select
            v-else
            v-model="draft.scorerPlayerId"
            label-id="goal-scorer"
            aria-labelledby="goal-scorer-label"
            :options="people"
            option-label="label"
            option-value="value"
            placeholder="Sin elegir"
            :show-clear="!shape.locked.scorer"
            :disabled="shape.locked.scorer"
            filter
            filter-placeholder="Buscar"
          />
        </FormField>
      </div>

      <FormField
        v-if="shape.asksGoalkeeper"
        id="goal-goalkeeper"
        label="Nuestro portero"
        :required="false"
        help="Quién estaba en nuestra portería: cualquiera de los que jugaron"
      >
        <template #default="{ describedBy }">
          <Select
            v-model="draft.goalkeeperPlayerId"
            label-id="goal-goalkeeper"
            aria-labelledby="goal-goalkeeper-label"
            :aria-describedby="describedBy"
            :options="goalkeepers"
            option-label="label"
            option-value="value"
            placeholder="Sin elegir"
            show-clear
            filter
            filter-placeholder="Buscar"
          />
        </template>
      </FormField>

      <FormField
        id="goal-minute"
        label="Minuto"
        :required="false"
        :error="minuteProblem"
      >
        <template #default="{ describedBy, invalid }">
          <InputText
            id="goal-minute"
            v-model="draft.minute"
            class="minute"
            inputmode="numeric"
            autocomplete="off"
            :disabled="shape.locked.minute"
            :invalid="invalid"
            :aria-describedby="describedBy"
          />
        </template>
      </FormField>

      <FormField
        id="goal-type"
        label="Tipo de jugada"
        :required="false"
        :help="shape.federationNote ? 'La Federación solo dice que no fue penalti: elige cuál de los otros' : undefined"
      >
        <template #default="{ describedBy }">
          <Select
            v-model="draft.playType"
            label-id="goal-type"
            aria-labelledby="goal-type-label"
            :aria-describedby="describedBy"
            :options="shape.playTypeOptions"
            option-label="label"
            option-value="value"
            placeholder="Sin elegir"
            :show-clear="!shape.locked.playType"
            :disabled="shape.locked.playType"
          />
        </template>
      </FormField>

      <div
        v-if="shape.asksAssist"
        class="assist-line"
      >
        <label class="choice">
          <Checkbox
            v-model="draft.assisted"
            binary
            input-id="goal-assisted"
          />
          Con asistencia
        </label>
        <FormField
          v-if="shape.asksAssistPlayer"
          id="goal-assist"
          label="De quién"
          :required="false"
          class="grow"
        >
          <Select
            v-model="draft.assistPlayerId"
            label-id="goal-assist"
            aria-labelledby="goal-assist-label"
            :options="people"
            option-label="label"
            option-value="value"
            placeholder="Sin elegir"
            show-clear
            filter
            filter-placeholder="Buscar"
          />
        </FormField>
      </div>

      <div class="pair">
        <FormField
          id="goal-zone"
          label="Zona"
          :required="false"
        >
          <Select
            v-model="draft.zone"
            label-id="goal-zone"
            aria-labelledby="goal-zone-label"
            :options="shape.zoneOptions"
            option-label="label"
            option-value="value"
            placeholder="Sin elegir"
            show-clear
          />
        </FormField>
        <FormField
          id="goal-body"
          label="Parte del cuerpo"
          :required="false"
        >
          <Select
            v-model="draft.bodyPart"
            label-id="goal-body"
            aria-labelledby="goal-body-label"
            :options="bodyParts"
            option-label="label"
            option-value="value"
            placeholder="Sin elegir"
            show-clear
          />
        </FormField>
        <FormField
          id="goal-attack"
          label="Lado del ataque"
          :required="false"
          help="Por dónde viene la jugada"
        >
          <template #default="{ describedBy }">
            <Select
              v-model="draft.attackSide"
              label-id="goal-attack"
              aria-labelledby="goal-attack-label"
              :aria-describedby="describedBy"
              :options="sides"
              option-label="label"
              option-value="value"
              placeholder="Sin elegir"
              show-clear
            />
          </template>
        </FormField>
        <FormField
          v-if="shape.asksShotSide"
          id="goal-shot"
          label="Lado del remate"
          :required="false"
          help="Desde dónde se remata"
        >
          <template #default="{ describedBy }">
            <Select
              v-model="draft.shotSide"
              label-id="goal-shot"
              aria-labelledby="goal-shot-label"
              :aria-describedby="describedBy"
              :options="sides"
              option-label="label"
              option-value="value"
              placeholder="Sin elegir"
              show-clear
            />
          </template>
        </FormField>
      </div>

      <FormField
        id="goal-comment"
        label="Comentarios"
        :required="false"
      >
        <Textarea
          id="goal-comment"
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
.goal-form {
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
.scorer-line,
.assist-line {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.75rem 1rem;
}
.own-goal,
.assist-line > .choice {
  padding-bottom: 0.625rem;
}
.grow {
  flex: 1;
  min-width: 12rem;
}
.minute {
  width: 6rem;
}
/* Los cuatro del desglose, de dos en dos; en el móvil, uno debajo de otro. */
.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}
@media (max-width: 40rem) {
  .pair {
    grid-template-columns: 1fr;
  }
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
