<!-- El marco (LLD-B §8.1): pide el club al arrancar, y hasta tenerlo no pinta ninguna pantalla. -->
<script setup lang="ts">
import { nextTick, onMounted, ref, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from './api/client'
import type { ShownError } from './api/errors'
import { asResult } from './api/result'
import { club } from './club'
import AppHeader from './components/AppHeader.vue'
import FullPageError from './components/FullPageError.vue'
import SideMenu from './components/SideMenu.vue'
import { notice } from './notice'

const failure = ref<ShownError>()
const route = useRoute()

async function loadClub() {
  failure.value = undefined
  const result = await asResult(api.GET('/club'))
  if (result.ok) club.value = result.data
  else failure.value = result.error
}

onMounted(loadClub)

// La pestaña dice dónde se está y de qué club: «Equipos · Celtic», con el nombre corto (LLD-B §10.2).
watchEffect(() => {
  document.title = club.value ? `${route.meta.title} · ${club.value.shortName}` : 'Backoffice'
})

// Al cambiar de pantalla, el foco va a su título, y el lector de pantalla lo lee (LLD-B §10.2). Solo si cambia
// el camino: cambiar de temporada en la portada cambia la dirección, y el foco tiene que seguir en el selector.
// Al abrir la web, tampoco: el foco empieza al principio de la página, donde está «Saltar al contenido». Y si la
// navegación se cancela («Seguir editando» al salir con cambios), no se ha cambiado de pantalla: el foco se queda
// donde estaba, en el botón que se pulsó.
useRouter().afterEach((to, from, failure) => {
  if (failure || from.matched.length === 0 || to.path === from.path) return
  nextTick(() => {
    const title = document.querySelector<HTMLElement>('main h1')
    title?.setAttribute('tabindex', '-1')
    title?.focus()
  })
})

// Si falta el club en la dirección, cómo abrirla bien (LLD-B §8.3). En local, con el club de desarrollo.
function exampleAddress(): string {
  const host = location.host.replace(/^www\./, '')
  return import.meta.env.DEV ? `celtic-castilla.${host}` : `tu-club.${host}`
}
</script>

<template>
  <FullPageError
    v-if="failure"
    :message="failure.message"
    :code="failure.code"
    :retry="failure.retry"
    :hint="failure.code === 'TENANT_NOT_RESOLVED' ? `Por ejemplo: ${exampleAddress()}` : undefined"
    @retry="loadClub"
  />
  <!-- El directo en el móvil (DW-53): la pantalla entera, sin la cabecera ni el menú lateral. -->
  <main
    v-else-if="route.meta.bare"
    id="contenido"
    class="bare"
    tabindex="-1"
  >
    <p
      role="status"
      class="notice"
      :class="{ shown: notice }"
    >
      {{ notice }}
    </p>
    <RouterView v-if="club" />
    <p
      v-else
      role="status"
    >
      Cargando…
    </p>
  </main>
  <div
    v-else
    class="frame"
  >
    <!-- Lo primero que alcanza el tabulador, para no recorrer el menú entero cada vez (LLD-B §10.1). -->
    <a
      class="skip-link"
      href="#contenido"
    >Saltar al contenido</a>
    <AppHeader
      class="header"
      :short-name="club?.shortName"
      :crest-url="club?.crestUrl"
    />
    <SideMenu
      v-if="club"
      class="menu"
    />
    <main
      id="contenido"
      class="content"
      tabindex="-1"
    >
      <!-- «Guardado» (LLD-B §5.4): siempre en la página, vacío si no hay aviso, para que el lector lo lea en voz
           alta al llenarse sin mover el foco (§10.3). Flota arriba en el centro, sin mover la pantalla (DW-27). -->
      <p
        role="status"
        class="notice"
        :class="{ shown: notice }"
      >
        {{ notice }}
      </p>
      <RouterView v-if="club" />
      <!-- Se lee en voz alta sin mover el foco (LLD-B §10.3). -->
      <p
        v-else
        role="status"
      >
        Cargando…
      </p>
    </main>
  </div>
</template>

<style scoped>
.frame {
  display: grid;
  grid-template-columns: 14rem 1fr;
  grid-template-rows: auto 1fr;
  grid-template-areas:
    'header header'
    'menu content';
  min-height: 100vh;
}
.header {
  grid-area: header;
}
.menu {
  grid-area: menu;
}
.content {
  grid-area: content;
  /* Que la columna se estreche con la ventana: sin esto, una tabla ancha la estira y la página se sale por la
     derecha. La tabla se desplaza dentro de su caja (`ScrollBox`). */
  min-width: 0;
  padding: 1.5rem;
}
.content:focus {
  outline: none;
}
/* «Guardado» flota arriba en el centro, justo debajo de la cabecera, donde se mira, por encima de la pantalla y sin
   mover nada (DW-27): si empujara el contenido, el siguiente clic caería en otra fila. Vacío, no ocupa sitio ni tapa
   nada. */
.notice {
  position: fixed;
  top: 4rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 1000;
  max-width: calc(100vw - 2rem);
  margin: 0;
  pointer-events: none;
}
.notice.shown {
  padding: 0.75rem 1rem;
  border: 1px solid var(--p-content-border-color);
  border-left: 4px solid var(--p-estado-bien);
  background: var(--p-content-background);
  box-shadow: 0 4px 12px rgb(0 0 0 / 25%);
  font-weight: 600;
}
/* En una pantalla estrecha, el menú pasa arriba, debajo de la cabecera. */
@media (max-width: 40rem) {
  .frame {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto 1fr;
    grid-template-areas: 'header' 'menu' 'content';
  }
  /* En el móvil, de lado a lado con el margen de la página. */
  .notice {
    right: 1rem;
    left: 1rem;
    max-width: none;
    transform: none;
  }
}
/* El directo: la pantalla entera, sin márgenes; cada pantalla pone los suyos. */
.bare {
  min-height: 100dvh;
}
.bare:focus {
  outline: none;
}
/* Fuera de la vista hasta que recibe el foco con el tabulador. */
.skip-link {
  position: absolute;
  left: 1rem;
  top: -10rem;
  z-index: 1;
  padding: 0.5rem 1rem;
  background: var(--p-primary-color);
  color: var(--p-primary-contrast-color);
}
.skip-link:focus {
  top: 0.5rem;
}
</style>
