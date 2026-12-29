<!-- «Escudo», en Club (plan R14, §3; D-177, DW-63): cómo queda en la cabecera, en los dos modos, y ponerlo, cambiarlo
     o quitarlo. Se guarda al elegirlo, como la foto del jugador, y la cabecera cambia en el momento, porque el escudo
     nuevo queda en el sitio común (club.ts). -->
<script setup lang="ts">
import Button from 'primevue/button'
import { computed, nextTick, ref } from 'vue'
import { club } from '../../club'
import PhotoPicker from '../../components/PhotoPicker.vue'
import { announce } from '../../notice'
import { CREST_TYPES, crestProblem, prepareCrest, removeCrest, uploadCrest } from './crest'
import HeaderSample from './HeaderSample.vue'

const crestUrl = computed(() => club.value?.crestUrl)

const busy = ref(false)
const failure = ref<string>()
const actions = ref<HTMLElement>()

// Solo el escudo: los nombres pueden haber cambiado mientras se subía.
function show(url: string | null | undefined) {
  if (club.value) club.value = { ...club.value, crestUrl: url }
}

async function put(file: File) {
  busy.value = true
  failure.value = undefined
  try {
    const prepared = await prepareCrest(file)
    if (!prepared.ok) {
      failure.value = `No se ha podido poner el escudo: ${prepared.reason}.`
      return
    }
    const done = await uploadCrest(prepared.image)
    if (!done.ok) {
      failure.value = `No se ha podido poner el escudo: ${crestProblem(done.error)}.`
      return
    }
    show(done.data.crestUrl)
    announce('Escudo guardado')
  } finally {
    busy.value = false
  }
}

async function remove() {
  busy.value = true
  failure.value = undefined
  try {
    const done = await removeCrest()
    if (!done.ok) {
      failure.value = `No se ha podido quitar el escudo: ${crestProblem(done.error)}.`
      return
    }
    show(null)
    announce('Escudo quitado')
  } finally {
    busy.value = false
  }
  // «Quitar» desaparece, y el foco se perdería con él: pasa a «Poner escudo».
  await nextTick()
  actions.value?.querySelector('button')?.focus()
}
</script>

<template>
  <section aria-labelledby="club-crest-title">
    <h2 id="club-crest-title">
      Escudo
    </h2>
    <div class="samples">
      <HeaderSample
        v-for="mode in (['oscuro', 'claro'] as const)"
        :key="mode"
        :mode="mode"
        :short-name="club?.shortName ?? ''"
        :changed="false"
        :crest-url="crestUrl"
        show-gap
      />
    </div>
    <p
      v-if="failure"
      role="alert"
      class="failure"
    >
      {{ failure }}
    </p>
    <div
      ref="actions"
      class="actions"
    >
      <PhotoPicker
        input-id="club-crest"
        name="Escudo"
        :label="crestUrl ? 'Cambiar escudo' : 'Poner escudo'"
        :accept="CREST_TYPES"
        :disabled="busy"
        described-by="club-crest-help"
        @pick="put"
      />
      <Button
        v-if="crestUrl"
        type="button"
        label="Quitar"
        severity="secondary"
        size="small"
        :disabled="busy"
        @click="remove"
      />
      <!-- Siempre en la página, para que el lector de pantalla lo diga al llenarse. -->
      <span role="status">{{ busy ? 'Guardando el escudo…' : '' }}</span>
    </div>
    <small
      id="club-crest-help"
      class="help"
    >PNG, JPEG o PDF, hasta 5 MB. Mejor con el fondo transparente; se reduce a 256 puntos.</small>
  </section>
</template>

<style scoped>
h2 {
  margin: 0 0 0.75rem;
  font-size: 1.25rem;
}
.samples,
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}
.help {
  color: var(--p-text-muted-color);
}
.failure {
  margin: 0 0 0.75rem;
  color: var(--p-estado-fallo);
  font-weight: 600;
}
</style>
