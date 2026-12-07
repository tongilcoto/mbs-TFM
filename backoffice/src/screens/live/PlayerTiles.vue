<!-- La rejilla de jugadores de las hojas del directo (maquetas 2 a 4): tres por fila, el dorsal grande y el nombre; el
     portero con 🧤 y su borde ámbar; el elegido, relleno y con ✓. Al final, la tarjeta para cambiar de lista («🪑
     Banquillo» o «↩ Campo»), si se pide. Lo elegido no depende solo del color. -->
<script setup lang="ts">
import type { Tile } from './sheet'

defineProps<{ tiles: Tile[]; picked: string[]; switchLabel?: string; label: string }>()
defineEmits<{ pick: [playerId: string]; switch: [] }>()
</script>

<template>
  <div
    class="tiles"
    role="group"
    :aria-label="label"
  >
    <button
      v-for="t in tiles"
      :key="t.playerId"
      type="button"
      :class="['tile', { goalkeeper: t.goalkeeper, picked: picked.includes(t.playerId) }]"
      :aria-pressed="picked.includes(t.playerId)"
      @click="$emit('pick', t.playerId)"
    >
      <b>{{ t.number ?? '—' }}</b>
      <span>{{ t.goalkeeper ? '🧤 ' : '' }}{{ t.name }}</span>
    </button>
    <button
      v-if="switchLabel"
      type="button"
      class="tile switch"
      @click="$emit('switch')"
    >
      {{ switchLabel }}
    </button>
  </div>
</template>

<style scoped>
.tiles {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-auto-rows: minmax(3.6rem, 1fr);
  gap: 0.5rem;
}
.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0.125rem;
  border: 2px solid var(--p-content-border-color);
  border-radius: 0.75rem;
  background: var(--p-content-background);
  color: var(--p-text-color);
  font: inherit;
  cursor: pointer;
}
.tile b {
  font-size: 1.5rem;
  line-height: 1;
}
.tile span {
  margin-top: 0.2rem;
  font-size: 0.85rem;
}
.tile.goalkeeper {
  border-color: var(--p-estado-aviso);
}
.tile.picked {
  border-color: var(--p-text-color);
  background: var(--p-text-color);
  color: var(--p-content-background);
}
.tile.picked b::before {
  content: '✓';
  font-size: 0.85rem;
  vertical-align: top;
}
.tile.switch {
  border-style: dashed;
  background: var(--p-secundario-fondo);
  font-weight: 700;
}
</style>
