<!-- El sello de una temporada archivada, junto al título (DW-26, LLD-B §9.9): «Temporada 2025-26 · archivada». Se lee:
     dice con palabras lo que el fondo dice con el color. -->
<script setup lang="ts">
import { computed } from 'vue'
import { archiveStamp } from '../theme/archive'

const props = defineProps<{ seasonLabel: string }>()
const text = computed(() => archiveStamp(props.seasonLabel))
</script>

<template>
  <span
    class="stamp"
    data-testid="sello-archivo"
  >🔒 {{ text }}</span>
</template>

<style scoped>
/* Como un sello de tinta: borde doble, mayúsculas pequeñas y un poco girado. */
.stamp {
  display: inline-block;
  padding: 0.125rem 0.625rem;
  border: 3px double var(--p-text-muted-color);
  border-radius: 4px;
  color: var(--p-text-muted-color);
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  transform: rotate(-2deg);
  white-space: nowrap;
}
</style>
