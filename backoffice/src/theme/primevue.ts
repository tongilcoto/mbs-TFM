import { palette as shadesOf } from '@primeuix/styled'
import { definePreset } from '@primeuix/themes'
import Aura from '@primeuix/themes/aura'
import { es } from 'primelocale/es.json'
import type { PrimeVueConfiguration } from 'primevue/config'
import { DARK_MODE_CLASS } from './mode'
import { palette } from './palette'

// Los colores de los estados, que el boceto no tiene: se toman de Aura (plan R1, decisión 7) y se nombran por lo
// que significan (LLD-B §9.2). Salen como --p-estado-bien, --p-estado-fallo… Nunca van solos: siempre con su
// palabra al lado (LLD-B §9.4). En claro, tonos oscuros para que se vean sobre blanco; en oscuro, claros.
const states = {
  claro: { bien: '{green.700}', fallo: '{red.600}', enMarcha: '{sky.700}', aviso: '{amber.700}', sinDatos: '{surface.500}' },
  oscuro: { bien: '{green.400}', fallo: '{red.400}', enMarcha: '{sky.400}', aviso: '{amber.400}', sinDatos: '{surface.400}' },
}

// Lo gris secundario: el botón gris («Sincronizar con la Federación», «Elegir foto»…) y el óvalo del puesto. Elegido
// por el desarrollador sobre una maqueta (R6.18b) para el botón, y llevado al óvalo en R6.19b: los dos, del mismo sitio.
// Salen como --p-secundario-fondo, --p-secundario-borde y --p-secundario-texto. En claro, el 200 con el borde verde de
// «Dar de alta un jugador» (relleno sobre la página, 1,18; borde, 5,8; texto, 6,1); en oscuro, el gris de Aura con el
// borde verde de su paleta (borde, 8,8; texto, 10,1).
const secondary = {
  claro: { fondo: '{surface.200}', borde: '{primary.800}', texto: '{surface.600}' },
  oscuro: { fondo: '{surface.800}', borde: '{primary.500}', texto: '{surface.300}' },
}

// Los botones grandes del directo (AD.9, maqueta 1): el rival en rojo, la tarjeta en amarillo y el cambio en azul; el
// gol nuestro es el principal. Salen como --p-directo-rival, --p-directo-tarjeta, --p-directo-cambio y el texto encima,
// --p-directo-sobre (y --p-directo-sobre-tarjeta en el amarillo, siempre oscuro). En claro, tonos oscuros con texto
// blanco; en oscuro, claros con texto oscuro, como en la maqueta. Y un tono por sección en el detalle del gol («cómo»),
// para encontrar cada una de un vistazo: el tipo de jugada en violeta, la zona en verde azulado, la parte del cuerpo en
// naranja y los lados en celeste (--p-directo-jugada, --p-directo-zona, --p-directo-cuerpo, --p-directo-lado), con el
// mismo texto encima, --p-directo-sobre.
const live = {
  claro: {
    rival: '{red.700}', tarjeta: '{yellow.400}', cambio: '{blue.700}', sobre: '{surface.0}', sobreTarjeta: '{surface.900}',
    jugada: '{violet.700}', zona: '{teal.700}', cuerpo: '{orange.700}', lado: '{sky.700}',
  },
  oscuro: {
    rival: '{red.400}', tarjeta: '{yellow.300}', cambio: '{blue.300}', sobre: '{surface.950}', sobreTarjeta: '{surface.950}',
    jugada: '{violet.300}', zona: '{teal.300}', cuerpo: '{orange.300}', lado: '{sky.300}',
  },
}

// Aura con la paleta encima (plan R1, decisión 7). Lo que la paleta no dice —los colores de los estados, los
// bordes, los campos de los formularios— sigue siendo de Aura.
const preset = definePreset(Aura, {
  semantic: {
    // Los once tonos del principal, del 50 (casi blanco) al 950 (casi negro); el 500 es el de la paleta.
    primary: shadesOf(palette.principal),
    colorScheme: {
      light: {
        // El 800: el 500 sobre blanco se queda en 2,1 de contraste, y el 800 llega a 6.
        primary: { color: '{primary.800}', hoverColor: '{primary.900}', activeColor: '{primary.950}' },
        // La opción elegida de una lista, sobre el 50: el 700 de Aura se queda en 3,98, y el 800 llega a 5,9 (R14.13).
        highlight: { color: '{primary.800}' },
        surface: { 0: palette.claro.superficie, 50: palette.claro.fondo },
        text: { color: palette.claro.texto, mutedColor: palette.claro.textoSuave },
        fondo: palette.claro.fondo,
        estado: states.claro,
        secundario: secondary.claro,
        directo: live.claro,
        // El tono de archivo (DW-26): salen como --p-archivo-fondo… y los pone en uso src/theme/archive.css.
        archivo: palette.archivo.claro,
      },
      dark: {
        primary: { color: '{primary.500}', hoverColor: '{primary.400}', activeColor: '{primary.300}' },
        // Aura usa estos dos tonos para lo que va encima del fondo (tarjetas, menús) y para el fondo de los campos.
        surface: { 900: palette.oscuro.superficie, 950: palette.oscuro.fondo },
        text: { color: palette.oscuro.texto, mutedColor: palette.oscuro.textoSuave },
        // El fondo de la página: no es de ninguna pieza, así que Aura no lo tiene. Sale como --p-fondo (index.html).
        fondo: palette.oscuro.fondo,
        estado: states.oscuro,
        secundario: secondary.oscuro,
        directo: live.oscuro,
        archivo: palette.archivo.oscuro,
      },
    },
  },
  components: {
    button: {
      colorScheme: {
        light: {
          root: {
            // El rojo de «Dar de baja»: el 500 de Aura con el blanco se queda en 3,8 de contraste (WCAG pide 4,5); el
            // 700 llega a 6,5. Como el principal, un tono más oscuro en claro (salió con axe en R6.18).
            danger: {
              background: '{red.700}',
              hoverBackground: '{red.800}',
              activeBackground: '{red.900}',
              borderColor: '{red.700}',
              hoverBorderColor: '{red.800}',
              activeBorderColor: '{red.900}',
              focusRing: { color: '{red.700}', shadow: 'none' },
            },
            // El botón gris («Sincronizar con la Federación», «Elegir foto», «Quitar foto»…), elegido por el
            // desarrollador en R6.18b sobre una maqueta: el 100 de Aura casi no se distinguía de la página (1,05); el
            // 200 llega a 1,18, con el texto de siempre (6,1), y lo marca el borde verde de «Dar de alta un jugador»
            // (5,8 sobre la página). Al pasar el ratón y al pulsar, un tono más oscuro, el 300, con el texto casi
            // negro.
            secondary: {
              background: '{secundario.fondo}',
              hoverBackground: '{surface.300}',
              activeBackground: '{surface.300}',
              borderColor: '{secundario.borde}',
              hoverBorderColor: '{secundario.borde}',
              activeBorderColor: '{secundario.borde}',
              color: '{secundario.texto}',
              hoverColor: '{surface.900}',
              activeColor: '{surface.900}',
            },
          },
          // Y el texto rojo de los botones con borde y de solo texto («Dar de baja» en la ficha del jugador).
          outlined: { danger: { color: '{red.700}' } },
          text: { danger: { color: '{red.700}' } },
        },
        // En oscuro, el gris de siempre, con el borde verde de la paleta de oscuro (8,8 sobre la página): `secundario`.
        dark: {
          root: {
            secondary: {
              background: '{secundario.fondo}',
              borderColor: '{secundario.borde}',
              hoverBorderColor: '{secundario.borde}',
              activeBorderColor: '{secundario.borde}',
              color: '{secundario.texto}',
            },
          },
        },
      },
      // Un enlace con aspecto de botón («Dar de alta un equipo», que va a otra pantalla) se ve como un botón: sin
      // el subrayado que el navegador pone a todos los enlaces y que Aura solo quita a los botones de verdad.
      css: () => 'a.p-button { text-decoration: none; }',
    },
    select: {
      // Los selectores de temporada y de jornada (R6.19f): el campo con el gris secundario, como los botones grises.
      // Solo el campo, no la lista que se abre; al recibir el foco, el borde y el anillo de siempre.
      css: () => `.p-select.selector-secundario {
  --p-select-background: var(--p-secundario-fondo);
  --p-select-border-color: var(--p-secundario-borde);
  --p-select-hover-border-color: var(--p-secundario-borde);
  --p-select-color: var(--p-secundario-texto);
  --p-select-dropdown-color: var(--p-secundario-texto);
}`,
    },
  },
})

// Los textos de sus piezas, en español, y la semana desde el lunes (LLD-B §9.5).
export const primeVueOptions: PrimeVueConfiguration = {
  theme: {
    preset,
    // El modo oscuro se activa con esta clase en <html>; la pone index.html antes de pintar (LLD-B §9.3).
    options: { darkModeSelector: `.${DARK_MODE_CLASS}` },
  },
  locale: es,
}
