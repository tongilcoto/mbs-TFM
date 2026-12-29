<!-- Un nombre del club dentro de un texto; marcado si se está cambiando. -->
<script setup lang="ts">
defineProps<{ name: string; changed: boolean; before?: string; after?: string }>()
</script>

<template>
  <span>{{ before }}<mark v-if="changed">{{ name }}</mark><template v-else>{{ name }}</template>{{ after }}</span>
</template>

<style scoped>
/* Los mismos colores en los dos modos: las muestras de la cabecera enseñan los dos a la vez. */
mark {
  padding: 0 0.125rem;
  border-radius: 0.125rem;
  background: var(--p-yellow-200);
  color: var(--p-slate-900);
}
</style>
