// Salir de una pantalla con cambios sin guardar (LLD-B §5.5): dentro de la web pregunta la web, con `LeaveDialog`; al
// cerrar la pestaña o recargar, pregunta el navegador, con su propio texto. La pantalla pinta la ventana con `asking`
// y contesta con `answer`.
import { onBeforeUnmount, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'

export function useLeaveGuard(hasChanges: () => boolean) {
  const asking = ref(false)
  let resolveLeave: ((leave: boolean) => void) | undefined

  onBeforeRouteLeave(() => {
    if (!hasChanges()) return true
    asking.value = true
    return new Promise<boolean>((resolve) => (resolveLeave = resolve))
  })

  function answer(leave: boolean) {
    asking.value = false
    resolveLeave?.(leave)
  }

  function warnBeforeUnload(event: BeforeUnloadEvent) {
    if (hasChanges()) event.preventDefault()
  }
  window.addEventListener('beforeunload', warnBeforeUnload)
  onBeforeUnmount(() => window.removeEventListener('beforeunload', warnBeforeUnload))

  return { asking, answer }
}
