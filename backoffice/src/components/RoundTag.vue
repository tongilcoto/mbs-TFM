<!-- La jornada de un puesto que va por detrás de la racha (DW-34, DW-37): «J10» en el ámbar de los avisos, al lado del
     puesto; el lector lo dice entero, «puesto de la jornada 10». Texto y borde, sin relleno, para que el número del
     puesto siga mandando. -->
<script setup lang="ts">
defineProps<{ round: number }>()
</script>

<template>
  <span class="round-tag">
    <span aria-hidden="true">J{{ round }}</span>
    <span class="visually-hidden">puesto de la jornada {{ round }}</span>
  </span>
</template>

<style scoped>
.round-tag {
  display: inline-block;
  margin-left: 0.25rem;
  padding: 0 0.3rem;
  border: 1px solid var(--p-estado-aviso);
  border-radius: 0.25rem;
  color: var(--p-estado-aviso);
  font-size: 0.6875rem;
  font-weight: 600;
  line-height: 1.125rem;
  vertical-align: middle;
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
