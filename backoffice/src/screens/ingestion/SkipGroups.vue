<!-- Los motivos de un bloque de lo señalado (DW-61): cada uno con cuántas veces y, al pincharlo, sus datos. -->
<script setup lang="ts">
import { type SkipGroup, timesText } from './detail'

defineProps<{ groups: SkipGroup[] }>()
</script>

<template>
  <details
    v-for="group in groups"
    :key="group.message"
  >
    <summary>{{ group.message }}{{ timesText(group.times) }}</summary>
    <ul>
      <li
        v-for="detail in group.details"
        :key="detail.text"
      >
        {{ detail.text }}{{ timesText(detail.times) }}
      </li>
    </ul>
  </details>
</template>

<style scoped>
summary {
  padding: 0.25rem 0;
  cursor: pointer;
}
ul {
  margin: 0 0 0.5rem;
  padding-left: 2rem;
}
li {
  overflow-wrap: anywhere;
}
</style>
