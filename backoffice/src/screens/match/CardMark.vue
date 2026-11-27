<!-- El icono de una tarjeta (plan R7, decisión 5e): una cartulina amarilla, una roja, o dos amarillas para la segunda
     amarilla, que así no se confunde con amarilla y luego roja directa (D-45). No se lee: el nombre va al lado. -->
<script setup lang="ts">
import type { CardKind } from './cards'

defineProps<{ kind: CardKind }>()
</script>

<template>
  <span
    class="mark"
    aria-hidden="true"
  >
    <span :class="['cartulina', kind === 'roja_directa' ? 'roja' : 'amarilla']" />
    <span
      v-if="kind === 'segunda_amarilla'"
      class="cartulina amarilla second"
    />
  </span>
</template>

<style scoped>
.mark {
  display: inline-flex;
  flex-shrink: 0;
  vertical-align: middle;
}
/* Una cartulina de árbitro, de pie, con un borde fino que la separa del fondo claro. */
.cartulina {
  display: inline-block;
  width: 0.625rem;
  height: 0.875rem;
  border-radius: 2px;
  border: 1px solid rgb(0 0 0 / 25%);
}
.amarilla {
  background: var(--p-yellow-400);
}
.roja {
  background: var(--p-red-600);
}
/* La segunda, un poco por encima de la primera, como dos cartulinas en la mano. */
.second {
  margin-left: -0.25rem;
  transform: translateY(-0.125rem) rotate(8deg);
}
</style>
