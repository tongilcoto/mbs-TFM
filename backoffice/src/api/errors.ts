import type { components } from './schema'

// La lista cerrada de códigos que emite el servidor, sacada del catálogo (ProblemCode).
export type ProblemCode = components['schemas']['ProblemCode']

// Lo que la pantalla necesita para enseñar un error (LLD-B §4.2 y §4.4).
export interface ShownError {
  message: string
  // El código que mandó el servidor, para enseñarlo en pequeño («Código: TEAM_NOT_FOUND»). Sin código, no hay.
  code?: string
  // Solo si el fallo puede ser pasajero.
  retry: boolean
  // En un error de valor, el campo al que pertenece y el motivo, leídos del `detail` (LLD-B §4.5 a).
  field?: { name: string; reason: string }
}

// Un mensaje para cada código de la lista (LLD-B §4.1). Si falta uno, o sobra uno que la lista no tiene,
// la web no compila: así, al añadir un código al catálogo, esta tabla avisa sola.
const messages: Record<ProblemCode, string> = {
  // El club
  UNKNOWN_TENANT: 'Este club no existe. Revisa la dirección',
  TENANT_NOT_RESOLVED: 'Falta el club en la dirección',
  TENANT_NOT_PROVISIONED: 'Este club aún no está preparado. Avisa a quien lo administra',
  TENANT_MISMATCH: 'Tu sesión es de otro club',

  // Lo que no se encuentra
  NOT_FOUND: 'No se ha encontrado lo que se buscaba',
  SEASON_NOT_FOUND: 'No se ha encontrado la temporada',
  TEAM_NOT_FOUND: 'No se ha encontrado el equipo',
  COMPETITION_NOT_FOUND: 'No se ha encontrado la competición',
  ROUND_NOT_FOUND: 'No se ha encontrado la jornada.',
  TEAM_NOT_REGISTERED: 'Este equipo no jugó esa temporada.',

  PLAYER_NOT_FOUND: 'No se ha encontrado el jugador',

  // Lo que la web manda mal
  BAD_REQUEST: 'La web ha enviado algo que el servidor no entiende',
  EMPTY_PATCH: 'No hay ningún cambio que guardar',
  EMPTY_SELECTION: 'Elige al menos una competición',
  INVALID_LIMIT: 'El número de resultados pedido no es válido',
  INVALID_UUID: 'Uno de los datos de la dirección no es válido',
  INVALID_VALUE: 'Hay un dato que no es válido',
  MISSING_SCOPE: 'La web ha pedido partidos sin decir de qué jornada, competición o equipo.',
  NOT_EDITABLE_AFTER_SYNC: 'Este dato ya no se puede cambiar: la competición ya se ha sincronizado',

  // Lo que ya está (Plan R2, decisión 6)
  TEAM_ALREADY_REGISTERED: 'Ese equipo ya está dado de alta en esta temporada',
  SEASON_ALREADY_EXISTS: 'Ya existe una temporada con esa etiqueta. Si no la ves en el selector, está archivada: se recupera desde Temporadas',

  // La plantilla (plan R6). El aviso del dorsal dice además quién lo tiene: lo busca la pantalla en la plantilla
  // que ya pinta (decisión 5).
  SHIRT_NUMBER_TAKEN: 'Ese dorsal ya lo tiene otro jugador de la plantilla.',
  PLAYER_ALREADY_IN_ROSTER: 'Ese jugador ya está en una plantilla esta temporada.',
  SEASON_ARCHIVED: 'Esta temporada está archivada: se ve, pero no se cambia.',
  SEASON_ENDED: 'Esta temporada ya terminó: se ve, pero no se cambia.',
  SEASON_NOT_CURRENT: 'Solo se sincroniza la plantilla de la temporada en curso.',
  FEDERATION_ROSTER_UNAVAILABLE: 'La federación de este club no publica las plantillas: se hacen a mano.',
  TEAM_NOT_LINKED: 'Este equipo no está sincronizado con la Federación en esta temporada.',
  TEAM_NOT_OWN: 'Solo los equipos del club tienen plantilla.',
  REFERENCE_NOT_FOUND: 'Uno de los datos elegidos ya no existe. Recarga la página y prueba otra vez.',

  // El acta de un partido (plan R7). Lo que no se encuentra: el partido entre dos rivales tampoco tiene acta (D-130).
  MATCH_NOT_FOUND: 'No se ha encontrado el partido',
  APPEARANCE_NOT_FOUND: 'Ese jugador ya no está en la convocatoria. Recarga la página.',
  GOAL_NOT_FOUND: 'Ese gol ya no está en el acta. Recarga la página.',
  CARD_NOT_FOUND: 'Esa tarjeta ya no está en el acta. Recarga la página.',
  SUBSTITUTION_NOT_FOUND: 'Ese cambio ya no está en el acta. Recarga la página.',
  // Lo que ya está apuntado.
  PLAYER_ALREADY_CONVOKED: 'Ese jugador ya está en la convocatoria de este partido.',
  CARD_ALREADY_RECORDED: 'Ese jugador ya tiene una tarjeta de ese tipo en este partido.',
  // Lo que no se puede apuntar todavía, o ya no: la hora de comienzo y el acta de la Federación (D-133, D-137).
  MATCH_NOT_STARTED: 'El acta aún no se ha abierto: hasta dos horas antes de la hora de comienzo, de momento solo se apunta la convocatoria.',
  MATCH_REPORT_LOADED: 'El acta de la Federación ya está cargada: los goles y las tarjetas son los suyos.',
  LOCKED_BY_MATCH_REPORT: 'Eso lo trae el acta de la Federación y no se cambia.',
  // Quién se apunta y cómo (D-128, D-134, D-45).
  TEAM_NOT_IN_MATCH: 'Ese equipo no juega este partido.',
  PLAYER_NOT_IN_SEASON: 'Ese jugador no está en ninguna plantilla del club esta temporada.',
  STATUS_CHANGE_NOT_ALLOWED: 'Ese cambio no se puede hacer: anula al jugador y vuelve a apuntarlo.',
  LOOSE_YELLOW_EXISTS: 'Ese jugador tiene una amarilla suelta en este partido: bórrala antes, que queda dentro de la roja por segunda amarilla.',

  // Las ausencias (plan R8). El aviso de la segunda abierta dice además de qué tipo es: lo pone el formulario,
  // que sabe lo que se ha intentado apuntar (D-39).
  ABSENCE_NOT_FOUND: 'Esa ausencia ya no está apuntada. Recarga la página.',
  ABSENCE_ALREADY_OPEN: 'Ya tiene una ausencia de ese tipo sin cerrar: dale de alta antes.',

  // La foto de un jugador (plan R6, decisiones 1 a 3)
  NOT_AN_IMAGE: 'El fichero no es una imagen.',
  IMAGE_TOO_LARGE: 'La foto es demasiado grande. Como mucho, 5 MB.',
  UNSUPPORTED_IMAGE_TYPE: 'La foto tiene que ser JPEG o PNG.',

  // Lo que entra tiene tope, y un reenvío del directo no pisa otro apunte (auditoría 003, D-171 y D-173)
  BODY_TOO_LARGE: 'Lo que se ha enviado es demasiado grande.',
  TOO_MANY_ITEMS: 'Hay demasiados elegidos a la vez. Elige menos.',
  ID_ALREADY_USED: 'Ese apunte choca con otro ya guardado. Recarga la página y vuelve a apuntarlo.',

  // Sincronizar con la Federación (plan R3, decisión 6): con las palabras de la pantalla, y diciendo qué hacer.
  ALREADY_LINKED_TO_FEDERATION: 'Este equipo ya está sincronizado con otro equipo de la Federación en esa competición.',
  FEDERATION_TEAM_ID_TAKEN: 'Ese equipo de la Federación ya es de otro equipo del club.',
  SEASON_ALREADY_LINKED: 'Esa temporada ya está sincronizada con otro código de la Federación. Revisa que el calendario sea de la temporada correcta.',
  OWN_TEAM_NOT_IN_CALENDAR: 'Ese equipo ya no está en el calendario de la Federación. Vuelve a comprobar con el botón ↻ de la dirección.',
  COMPETITION_IDENTITY_MISMATCH: 'El equipo y la competición no cuadran: no son de la misma edad, género o modalidad.',
  UNREADABLE_FEDERATION_URL: 'Esa dirección no es la de un calendario de la Federación. Cópiala de la página del calendario del grupo.',

  // Lo que responde la Federación
  FEDERATION_UNREACHABLE: 'La Federación no responde. Prueba otra vez en un rato.',
  FEDERATION_UNEXPECTED_STATUS: 'La Federación ha respondido con un error. Prueba otra vez en un rato.',
  FEDERATION_MALFORMED_RESPONSE: 'La Federación ha respondido con un error. Prueba otra vez en un rato.',
  FEDERATION_COORDINATE_NOT_FOUND: 'La Federación no tiene ningún calendario en esa dirección. Revisa que esté completa.',
  FEDERATION_SOURCE_MISMATCH: 'En esa dirección la Federación tiene ahora otra competición.',
  FEDERATION_SEASON_MISMATCH: 'Las fechas de ese calendario son de otra temporada. Revisa que la dirección sea la de esta temporada.',
  SEASON_LABEL_UNAVAILABLE: 'La Federación no dice de qué temporada es ese calendario.',
  FEDERATION_ADAPTER_MISSING: 'Todavía no se puede sincronizar con la federación de este club.',

  // La sincronización. `INGESTION_FAILED` es el de volver a traer los datos con ↻ (plan R4, decisión 7): la pasada
  // corrió y la Federación falló a mitad.
  INGESTION_FAILED: 'No se han podido traer los datos de la Federación. Prueba otra vez en un rato.',
  RUN_NOT_RECORDED: 'Los datos se han guardado, pero no se ha podido apuntar la sincronización',

  // El servidor
  DATABASE_UNAVAILABLE: 'No se ha podido conectar con el servidor',
  INTERNAL: 'Error del servidor',
  // Un jugador de la plantilla sin su perfil: no debería pasar, y no lo arregla quien usa la web.
  PLAYER_PROFILE_MISSING: 'Error del servidor: a este jugador le faltan sus datos. Avisa a quien lo administra',
}

// Los únicos códigos que pueden ser pasajeros (LLD-B §4.4). Con el resto, reintentar daría lo mismo. Los dos de la
// Federación que contesta mal también: la RFFM devuelve a veces `null` unos minutos (H-61, plan R3, decisión 6). Y
// la pasada que no terminó, por lo mismo: casi siempre es la Federación (plan R4, decisión 7).
const transientCodes: ProblemCode[] = [
  'DATABASE_UNAVAILABLE',
  'FEDERATION_UNREACHABLE',
  'FEDERATION_UNEXPECTED_STATUS',
  'FEDERATION_MALFORMED_RESPONSE',
  'INGESTION_FAILED',
]

// Los errores de valor, los únicos cuyo `detail` dice de qué campo son, con la forma `<campo>: <motivo>`.
const valueErrorCodes: ProblemCode[] = ['INVALID_VALUE', 'NOT_EDITABLE_AFTER_SYNC']

// Sin respuesta: pasaron los 30 s (LLD-B §3.4), no se pudo ni conectar, o el recepcionista dice que el servidor
// no está. Las tres cosas, el mismo mensaje y con Reintentar (la ficha del marco, plan R1 §3.1).
export const noConnection: ShownError = { message: 'No se ha podido conectar con el servidor', retry: true }

// El servidor respondió con un error: `status` es el número y `body`, lo que traía (puede no traer nada).
export function errorFromResponse(status: number, body: unknown): ShownError {
  const code = codeIn(body)

  // Sin código, un 502, 503 o 504 es el recepcionista: el servidor no está detrás (DW-18).
  if (code === undefined) {
    return [502, 503, 504].includes(status) ? noConnection : { message: familyMessage(status), retry: false }
  }

  if (isKnown(code)) {
    const shown: ShownError = { message: messages[code], code, retry: transientCodes.includes(code) }
    const field = valueErrorCodes.includes(code) ? fieldIn(body) : undefined
    return field === undefined ? shown : { ...shown, field }
  }

  // Un código que la tabla no tiene (un servidor más nuevo que la web): el mensaje de su familia.
  return { message: familyMessage(status), code, retry: false }
}

// Dónde enseña un formulario el error de guardar (LLD-B §4.3): junto a su campo, si el servidor dijo cuál es y
// el formulario lo tiene; si no, en el aviso de arriba.
export type SavePlacement = { field: string; reason: string } | { banner: ShownError }

export function placeSaveError(error: ShownError, formFields: readonly string[]): SavePlacement {
  const field = error.field
  if (field !== undefined && formFields.includes(field.name)) return { field: field.name, reason: field.reason }
  return { banner: error }
}

// El mensaje genérico de cada familia de errores (LLD-B §4.1).
function familyMessage(status: number): string {
  if (status === 404) return 'No se ha encontrado'
  if (status === 409 || status === 422) return 'No se ha podido guardar'
  if (status >= 500) return 'Error del servidor'
  return 'Algo ha fallado'
}

// La web decide por el `code` y nunca por el texto (LLD-B §4.1).
function codeIn(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('code' in body)) return undefined
  return typeof body.code === 'string' ? body.code : undefined
}

// La única vez que la web lee el `detail` (LLD-B §4.5 a): se separa por el primer «: », y lo de delante es el
// campo. Si no sigue esa forma, no hay campo.
function fieldIn(body: unknown): ShownError['field'] {
  if (typeof body !== 'object' || body === null || !('detail' in body) || typeof body.detail !== 'string') return undefined
  const cut = body.detail.indexOf(': ')
  if (cut <= 0) return undefined
  const reason = body.detail.slice(cut + 2)
  return reason === '' ? undefined : { name: body.detail.slice(0, cut), reason }
}

function isKnown(code: string): code is ProblemCode {
  return Object.hasOwn(messages, code)
}
