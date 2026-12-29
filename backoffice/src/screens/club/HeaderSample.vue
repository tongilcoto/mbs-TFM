<!-- Una muestra de la cabecera de la web, con el escudo y el nombre corto, en un modo fijo sea cual sea el que se está
     usando (DW-63); sin escudo, un hueco si se pide. Los colores, los de la paleta de ese modo. -->
<script setup lang="ts">
import type { Mode } from '../../theme/mode'
import { palette } from '../../theme/palette'
import NameInText from './NameInText.vue'

defineProps<{ mode: Mode; shortName: string; changed: boolean; crestUrl?: string | null; showGap?: boolean }>()
</script>

<template>
  <figure :aria-label="`En el modo ${mode}`">
    <figcaption>En el modo {{ mode }}</figcaption>
    <div
      class="sample"
      :style="{ background: palette[mode].superficie, color: palette[mode].texto }"
    >
      <!-- Sin texto alternativo: al lado ya está el nombre, como en la cabecera. -->
      <img
        v-if="crestUrl"
        :src="crestUrl"
        alt=""
        class="crest"
      >
      <span
        v-else-if="showGap"
        class="crest gap"
        data-testid="crest-gap"
      />
      <NameInText
        :name="shortName"
        :changed="changed"
      />
    </div>
  </figure>
</template>

<style scoped>
figure {
  flex: 1 1 14rem;
  min-width: 0;
  margin: 0;
}
figcaption {
  margin-bottom: 0.25rem;
  font-size: 0.875rem;
  color: var(--p-text-muted-color);
}
.sample {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 3rem;
  padding: 0.5rem 1rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: 0.375rem;
  font-size: 1.25rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.crest {
  width: 2rem;
  height: 2rem;
  object-fit: contain;
}
/* El hueco del escudo que no hay. */
.gap {
  border: 1px dashed currentColor;
  border-radius: 0.375rem;
  opacity: 0.6;
}
</style>
