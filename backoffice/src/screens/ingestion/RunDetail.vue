<!-- El detalle de una pasada, bajo su fila (plan R14, §3; DW-59 a DW-61), con «Copiar el detalle», que copia el texto
     entero: también lo que aquí está plegado. -->
<script setup lang="ts">
import Button from 'primevue/button'
import { computed, ref } from 'vue'
import { blockNames, countIn, detailText, durationText, skipGroups, writtenText } from './detail'
import type { Run, RunRow } from './rows'
import SkipGroups from './SkipGroups.vue'

const props = defineProps<{ run: Run; row: RunRow }>()

const groups = computed(() => skipGroups(props.run))
const copied = ref<'yes' | 'no'>()

async function copy() {
  copied.value = undefined
  try {
    await navigator.clipboard.writeText(detailText(props.run, props.row))
    copied.value = 'yes'
  } catch {
    // El navegador puede negarlo (sin permiso, o en una dirección sin https, que no tiene portapapeles).
    copied.value = 'no'
  }
}
</script>

<template>
  <div
    role="group"
    aria-label="Detalle de la pasada"
  >
    <p class="copy">
      <Button
        label="Copiar el detalle"
        severity="secondary"
        size="small"
        @click="copy"
      />
      <span role="status">{{ copied === 'yes' ? '✓ Copiado' : copied === 'no'
        ? 'No se ha podido copiar: el navegador no lo permite. Selecciona el texto con el ratón.' : '' }}</span>
    </p>
    <dl>
      <template v-if="run.error">
        <dt>El texto técnico</dt>
        <dd class="technical">
          {{ run.error }}
        </dd>
      </template>
      <dt>Duración</dt>
      <dd>{{ durationText(run) }}</dd>
      <dt>Qué escribió</dt>
      <dd>
        <span
          v-for="line in writtenText(run)"
          :key="line"
          class="line"
        >{{ line }}</span>
      </dd>
      <dt>Lo que dejó señalado{{ run.skipped.length > 0 ? ` (${run.skipped.length})` : '' }}</dt>
      <dd>
        <template v-if="run.skipped.length === 0">
          Nada
        </template>
        <template v-if="groups.attention.length > 0">
          <p class="block">
            ⚠ {{ blockNames.needs_attention }}
          </p>
          <SkipGroups :groups="groups.attention" />
        </template>
        <details v-if="groups.fixesItself.length > 0">
          <summary>{{ blockNames.fixes_itself }} ({{ countIn(groups.fixesItself) }})</summary>
          <div class="nested">
            <SkipGroups :groups="groups.fixesItself" />
          </div>
        </details>
      </dd>
    </dl>
  </div>
</template>

<style scoped>
.copy {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  margin: 0 0 0.75rem;
}
dl {
  margin: 0;
}
dt {
  font-size: 0.875rem;
  color: var(--p-text-muted-color);
}
dd {
  margin: 0.125rem 0 0.75rem;
}
.technical {
  font-family: ui-monospace, monospace;
  font-size: 0.875rem;
  overflow-wrap: anywhere;
}
.line {
  display: block;
}
.block {
  margin: 0;
  font-weight: 600;
}
summary {
  padding: 0.25rem 0;
  cursor: pointer;
}
.nested {
  padding-left: 1rem;
}
</style>
