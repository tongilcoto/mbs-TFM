<!-- Los refuerzos, al final de la Plantilla (plan R7, decisión 3; D-128): los jugadores de otros equipos del club
     que han jugado con este en la temporada, con su equipo y su participación en las actas. Solo lectura: se lee de
     las actas, no se da de alta ni se corrige nada aquí. El nombre lleva a su ficha, en su equipo; el último partido,
     a su acta. Sin refuerzos, la sección no sale (R7.3, P11); si no se han podido pedir, lo dice. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { api } from '../../api/client'
import type { ShownError } from '../../api/errors'
import { asResult } from '../../api/result'
import type { components } from '../../api/schema'
import LoadError from '../../components/LoadError.vue'
import ScrollBox from '../../components/ScrollBox.vue'
import type { Season } from '../home/seasons'
import { matchPath, playerPath } from './header'
import { reinforcementRows } from './reinforcements'

type Reinforcement = components['schemas']['ReinforcementResponse']

const props = defineProps<{ teamId: string; teamTitle: string; season: Season }>()

type Loaded = { kind: 'loading' } | { kind: 'error'; error: ShownError } | { kind: 'list'; reinforcements: Reinforcement[] }

const loaded = ref<Loaded>({ kind: 'loading' })
const rows = computed(() => (loaded.value.kind === 'list' ? reinforcementRows(loaded.value.reinforcements) : []))
const caption = computed(() => `Refuerzos de ${props.teamTitle} en la temporada ${props.season.label}`)

let pending: AbortController | undefined
onBeforeUnmount(() => pending?.abort())

async function load() {
  pending?.abort()
  const leaving = new AbortController()
  pending = leaving
  loaded.value = { kind: 'loading' }
  try {
    const answer = await asResult(
      api.GET('/teams/{teamId}/registrations/{seasonId}/reinforcements', {
        params: { path: { teamId: props.teamId, seasonId: props.season.id } },
        signal: leaving.signal,
      }),
    )
    loaded.value = answer.ok ? { kind: 'list', reinforcements: answer.data } : { kind: 'error', error: answer.error }
  } catch (error) {
    if (leaving.signal.aborted) return
    throw error
  }
}
watch([() => props.teamId, () => props.season.id], load, { immediate: true })
</script>

<template>
  <section
    v-if="loaded.kind === 'error' || rows.length > 0"
    aria-labelledby="reinforcements-title"
    class="reinforcements"
  >
    <h2 id="reinforcements-title">
      Refuerzos
    </h2>
    <p class="help">
      Jugadores de otros equipos del club que han jugado con {{ teamTitle }} esta temporada, según las actas.
    </p>
    <LoadError
      v-if="loaded.kind === 'error'"
      :message="loaded.error.message"
      :code="loaded.error.code"
      :retry="loaded.error.retry"
      @retry="load"
    />
    <ScrollBox
      v-else
      :label="caption"
    >
      <table>
        <caption class="visually-hidden">
          {{ caption }}
        </caption>
        <thead>
          <tr>
            <th scope="col">
              Nombre
            </th>
            <th scope="col">
              Su equipo
            </th>
            <th
              scope="col"
              class="number"
            >
              Actas
            </th>
            <th
              scope="col"
              class="number"
            >
              Jugadas
            </th>
            <th
              scope="col"
              class="number"
            >
              Sin minutos
            </th>
            <th scope="col">
              Último partido
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in rows"
            :key="row.playerId"
          >
            <td class="name">
              <RouterLink :to="playerPath(season.label, row.playerId)">
                {{ row.name }}
              </RouterLink>
            </td>
            <td>{{ row.team }}</td>
            <td class="number">
              {{ row.reports }}
            </td>
            <td class="number">
              {{ row.played }}
            </td>
            <td class="number">
              {{ row.withoutMinutes }}
            </td>
            <td class="last">
              <RouterLink :to="matchPath(season.label, row.lastMatchId)">
                {{ row.lastMatch }}
              </RouterLink>
            </td>
          </tr>
        </tbody>
      </table>
    </ScrollBox>
  </section>
</template>

<style scoped>
.reinforcements {
  margin-top: 2rem;
}
h2 {
  margin: 0 0 0.25rem;
  font-size: 1.125rem;
}
.help {
  margin: 0 0 0.75rem;
  color: var(--p-text-muted-color);
  font-size: 0.875rem;
}
table {
  width: 100%;
  border-collapse: collapse;
  background: var(--p-content-background);
  font-size: 0.9375rem;
}
th,
td {
  padding: 0.375rem 0.5rem;
  text-align: left;
  vertical-align: middle;
  border-bottom: 1px solid var(--p-content-border-color);
}
thead th {
  font-size: 0.8125rem;
  color: var(--p-text-muted-color);
  white-space: nowrap;
}
.number {
  width: 1px;
  text-align: right;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.name {
  font-weight: 700;
}
.last {
  white-space: nowrap;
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
