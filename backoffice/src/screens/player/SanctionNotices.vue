<!-- Los avisos de sanción (plan R10, decisiones 9 a 12; DW-44): en el acta, junto a las tarjetas, los de ese partido;
     en la ficha, arriba de las cifras, los del jugador, cada uno con su partido. Cada uno, «Le toca sanción: 1 partido (5.ª amarilla)» y, donde
     se puede escribir, «Apuntar sanción», que abre el formulario de ausencia rellenado (AbsenceDialog). Al guardar,
     el aviso se va (la sanción queda ligada a su tarjeta) y la pantalla vuelve a pedir lo suyo (`saved`). Sin avisos,
     nada; si la petición falla, un aviso pequeño que deja volver a pedirlos. -->
<script setup lang="ts">
import Button from 'primevue/button'
import { onBeforeUnmount, ref, watch } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import LoadError from '../../components/LoadError.vue'
import { announce } from '../../notice'
import AbsenceDialog from './AbsenceDialog.vue'
import { noticeMatchText, noticeText, type SanctionNotice } from './sanctionNotice'

type Season = components['schemas']['SeasonResponse']

const props = defineProps<{
  // De quién: un partido (el acta) o un jugador (su ficha).
  scope: { matchId: string } | { playerId: string }
  season: Season
  editable: boolean
  // En el acta, el nombre de cada jugador y su equipo (el calendario de la sanción); en la ficha, nada de nombre.
  playerOf: (playerId: string) => { name?: string; teamId: string }
}>()
const emit = defineEmits<{ saved: [] }>()

type State = { kind: 'loading' } | { kind: 'error'; error: ShownError } | { kind: 'ready'; notices: SanctionNotice[] }
const state = ref<State>({ kind: 'loading' })
const dialog = ref<SanctionNotice>()

let pending: AbortController | undefined
onBeforeUnmount(() => pending?.abort())

async function load() {
  pending?.abort()
  const leaving = new AbortController()
  pending = leaving
  try {
    const found = await asResult(api.GET('/sanction-notices', { params: { query: props.scope }, signal: leaving.signal }))
    state.value = found.ok ? { kind: 'ready', notices: found.data } : { kind: 'error', error: found.error }
  } catch (error) {
    if (leaving.signal.aborted) return
    throw error
  }
}

watch(() => JSON.stringify(props.scope), load, { immediate: true })

// «Luis Pérez: le toca sanción…» en el acta; en la ficha, sin el nombre y con su partido.
function textOf(notice: SanctionNotice): string {
  const name = props.playerOf(notice.playerId).name
  const text = noticeText(notice)
  return name ? `${name}: ${text.charAt(0).toLowerCase()}${text.slice(1)}` : `${text} · ${noticeMatchText(notice)}`
}

function saved() {
  dialog.value = undefined
  announce('Sanción apuntada')
  load()
  emit('saved')
}

// La pantalla lo vuelve a pedir cuando cambian sus tarjetas.
defineExpose({ load })
</script>

<template>
  <LoadError
    v-if="state.kind === 'error'"
    :message="`No se han podido pedir los avisos de sanción. ${state.error.message}`"
    :code="state.error.code"
    :retry="state.error.retry"
    @retry="load()"
  />
  <ul
    v-else-if="state.kind === 'ready' && state.notices.length > 0"
    class="notices"
    aria-label="Avisos de sanción"
  >
    <li
      v-for="notice in state.notices"
      :key="notice.cardId"
      class="notice"
    >
      <span class="text"><span aria-hidden="true">⚠ </span>{{ textOf(notice) }}</span>
      <Button
        v-if="editable"
        label="Apuntar sanción"
        size="small"
        :aria-label="`Apuntar sanción: ${textOf(notice)}`"
        @click="dialog = notice"
      />
    </li>
  </ul>

  <AbsenceDialog
    v-if="dialog"
    :player-id="dialog.playerId"
    :team-id="playerOf(dialog.playerId).teamId"
    :season="season"
    :notice="dialog"
    @close="dialog = undefined"
    @saved="saved"
  />
</template>

<style scoped>
.notices {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin: 0.75rem 0;
  padding: 0;
  list-style: none;
}
/* Como un aviso: el borde de la izquierda, en ámbar. */
.notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--p-content-border-color);
  border-left: 4px solid var(--p-estado-aviso);
  background: var(--p-content-background);
}
.text {
  font-weight: 600;
}
</style>
