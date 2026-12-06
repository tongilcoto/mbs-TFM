<!-- La principal del directo (DW-53): `/temporadas/:temporada/partidos/:id/directo`. Si el reloj aún no ha empezado,
     lleva a los titulares (DW-54). La pantalla con el marcador, el reloj y los botones llega en AD.9; mientras, dice
     que viene y deja volver al acta. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { ShownError } from '../../api/errors'
import LoadError from '../../components/LoadError.vue'
import { matchPath } from '../team/header'
import { type LiveData, fetchLive } from './fetchLive'
import { hasKickedOff, startersPath } from './live'

type State = { kind: 'loading' } | { kind: 'error'; error: ShownError } | ({ kind: 'ready' } & LiveData)

const route = useRoute()
const router = useRouter()
const state = ref<State>({ kind: 'loading' })

let pending: AbortController | undefined
onBeforeUnmount(() => pending?.abort())

async function load() {
  pending?.abort()
  const leaving = new AbortController()
  pending = leaving
  state.value = { kind: 'loading' }
  try {
    const result = await fetchLive(String(route.params.temporada), String(route.params.id), leaving.signal)
    if (!result.ok) {
      state.value = { kind: 'error', error: result.error }
      return
    }
    // Sin «Comienzo» todavía: a los titulares (DW-54).
    if (!hasKickedOff(result.data.match.clock)) {
      router.replace(startersPath(result.data.season.label, result.data.match.id))
      return
    }
    state.value = { kind: 'ready', ...result.data }
  } catch (error) {
    if (leaving.signal.aborted) return
    throw error
  }
}

watch([() => route.params.id, () => route.params.temporada], load, { immediate: true })

const backLink = computed(() => (state.value.kind === 'ready' ? matchPath(state.value.season.label, state.value.match.id) : '/'))
</script>

<template>
  <div class="live">
    <h1>Directo</h1>
    <p
      v-if="state.kind === 'loading'"
      role="status"
    >
      Cargando…
    </p>
    <LoadError
      v-else-if="state.kind === 'error'"
      :message="state.error.message"
      :code="state.error.code"
      :retry="state.error.retry"
      @retry="load"
    />
    <template v-else>
      <p>La pantalla principal del directo llega en el siguiente paso.</p>
      <RouterLink :to="backLink">
        Volver al acta
      </RouterLink>
    </template>
  </div>
</template>

<style scoped>
.live {
  max-width: 26rem;
  min-height: 100dvh;
  margin: 0 auto;
  padding: 0.75rem;
  background: var(--p-fondo);
}
</style>
