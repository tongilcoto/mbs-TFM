// El tono de archivo (DW-26, LLD-B §9.9): mientras se ve una pantalla de una temporada archivada, <html> lleva el
// atributo `data-archivo`, y archive.css cambia los fondos por los de archivo. Al salir de la pantalla, o si deja de
// ser archivada, se quita.
import { onBeforeUnmount, watchEffect } from 'vue'

export const ARCHIVE_ATTRIBUTE = 'data-archivo'

export function useArchiveTone(archived: () => boolean): void {
  watchEffect(() => document.documentElement.toggleAttribute(ARCHIVE_ATTRIBUTE, archived()))
  onBeforeUnmount(() => document.documentElement.removeAttribute(ARCHIVE_ATTRIBUTE))
}

// «Temporada 2025-26 · archivada», el sello junto al título.
export function archiveStamp(seasonLabel: string): string {
  return `Temporada ${seasonLabel.replace('/', '-')} · archivada`
}
