<!-- «Así se verá» (DW-63): cada sitio de la web donde sale cada nombre, con el que se está escribiendo; lo que cambia,
     marcado. La lista sale de mirar el código: si un nombre del club aparece en un sitio nuevo, se añade aquí. El
     servidor junta el corto con el equipo («Celtic Cadete A») y el largo con su letra («Celtic Castilla A»). -->
<script setup lang="ts">
import { teamName } from '../../theme/names'
import HeaderSample from './HeaderSample.vue'
import NameInText from './NameInText.vue'

defineProps<{
  name: string
  shortName: string
  nameChanged: boolean
  shortNameChanged: boolean
  crestUrl?: string | null
}>()

// Dos equipos de ejemplo.
const teamA = teamName('cadete', 'A')
const teamB = teamName('cadete', 'B')

const shortPlaces = [
  { place: 'La pestaña del navegador', before: 'Club · ', after: '' },
  { place: 'La ficha del jugador que juega en dos equipos', before: 'Con el ', after: ` ${teamA} (su equipo)` },
  { place: 'Los refuerzos de un equipo', before: '', after: ` ${teamB}` },
  { place: 'La búsqueda de jugadores al darlos de alta', before: 'Ya está en ', after: ` ${teamB}` },
  { place: 'Los avisos al sincronizar', before: 'Ya está sincronizado con ', after: ` ${teamA}` },
  {
    place: 'La ficha de un equipo en una temporada que no jugó',
    before: '',
    after: ` ${teamA} no jugó la temporada 2024/25.`,
  },
]
</script>

<template>
  <section aria-labelledby="club-preview-title">
    <h2 id="club-preview-title">
      Así se verá
    </h2>
    <h3>El nombre corto</h3>
    <ul>
      <li>
        <span class="place">La cabecera</span>
        <div class="samples">
          <HeaderSample
            v-for="mode in (['oscuro', 'claro'] as const)"
            :key="mode"
            :mode="mode"
            :short-name="shortName"
            :changed="shortNameChanged"
            :crest-url="crestUrl"
          />
        </div>
      </li>
      <li
        v-for="row in shortPlaces"
        :key="row.place"
      >
        <span class="place">{{ row.place }}</span>
        <NameInText
          :before="row.before"
          :name="shortName"
          :changed="shortNameChanged"
          :after="row.after"
        />
      </li>
    </ul>
    <h3>El nombre</h3>
    <ul>
      <li>
        <span class="place">Los marcadores y la clasificación: la pestaña Resultados, la jornada, el acta y el directo</span>
        <NameInText
          :name="name"
          :changed="nameChanged"
          after=" A 2 – 1 Otro club A"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped>
h2 {
  margin: 0 0 0.75rem;
  font-size: 1.25rem;
}
h3 {
  margin: 0 0 0.5rem;
  font-size: 1rem;
}
ul {
  margin: 0 0 1.25rem;
  padding: 0;
  list-style: none;
}
li {
  padding: 0.5rem 0;
  border-top: 1px solid var(--p-content-border-color);
  overflow-wrap: anywhere;
}
.place {
  display: block;
  font-size: 0.875rem;
  color: var(--p-text-muted-color);
}
.samples {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 0.25rem;
}
</style>
