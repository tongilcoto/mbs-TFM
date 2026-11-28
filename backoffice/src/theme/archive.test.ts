import { render } from '@testing-library/vue'
import { describe, expect, test } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { ARCHIVE_ATTRIBUTE, archiveStamp, useArchiveTone } from './archive'

// El tono de archivo (DW-26): el atributo en <html> mientras se ve una temporada archivada, y el sello.

const archived = ref(false)
const Screen = defineComponent({
  setup() {
    useArchiveTone(() => archived.value)
    return () => h('p', 'pantalla')
  },
})

const marked = () => document.documentElement.hasAttribute(ARCHIVE_ATTRIBUTE)

describe('el tono de archivo', () => {
  test('lo pone una pantalla de una temporada archivada, y lo quita al dejar de serlo o al salir', async () => {
    archived.value = true
    const { unmount } = render(Screen)
    expect(marked()).toBe(true)

    archived.value = false
    await Promise.resolve()
    expect(marked()).toBe(false)

    archived.value = true
    await Promise.resolve()
    expect(marked()).toBe(true)
    unmount()
    expect(marked()).toBe(false)
  })

  test('una temporada sin archivar no lo pone', () => {
    archived.value = false
    const { unmount } = render(Screen)
    expect(marked()).toBe(false)
    unmount()
  })

  test('el sello, con la temporada como en la dirección', () => {
    expect(archiveStamp('2025/26')).toBe('Temporada 2025-26 · archivada')
  })
})
