import { createRouter, createWebHistory } from 'vue-router'
import ClubScreen from './screens/club/ClubScreen.vue'
import CompetitionScreen from './screens/competition/CompetitionScreen.vue'
import CompetitionsScreen from './screens/competitions/CompetitionsScreen.vue'
import HomeScreen from './screens/home/HomeScreen.vue'
import IngestionScreen from './screens/ingestion/IngestionScreen.vue'
import MatchScreen from './screens/match/MatchScreen.vue'
import NewTeamScreen from './screens/new-team/NewTeamScreen.vue'
import NotFoundScreen from './screens/not-found/NotFoundScreen.vue'
import PlayerScreen from './screens/player/PlayerScreen.vue'
import SyncTeamScreen from './screens/sync-team/SyncTeamScreen.vue'
import TeamScreen from './screens/team/TeamScreen.vue'

// Lo que cada pantalla pone delante del nombre del club en la pestaña del navegador (LLD-B §10.2).
declare module 'vue-router' {
  interface RouteMeta {
    title: string
    // En la ficha del equipo, la pestaña que se ve.
    tab?: 'resultados' | 'estadisticas' | 'plantilla'
    // Las pantallas del directo en el móvil (DW-53): sin la cabecera ni el menú lateral del marco.
    bare?: boolean
  }
}

// El mapa de pantallas (LLD-B §6).
export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: HomeScreen, meta: { title: 'Equipos' } },
    // La lista de equipos es la portada; /equipos lleva a ella, como el resto de secciones del menú (LLD-B §6.1).
    { path: '/equipos', redirect: '/' },
    { path: '/equipos/nuevo', component: NewTeamScreen, meta: { title: 'Alta de equipo' } },
    // El enganche, en dos pasos en el mismo camino (plan R3, decisión 2).
    { path: '/equipos/:id/federacion', component: SyncTeamScreen, meta: { title: 'Sincronizar con la Federación' } },
    // La ficha del equipo, con la temporada en el camino (plan R4, decisión 3; LLD-B §6.4 y §6.5). Sin pestaña, la
    // de Resultados; sin temporada, la pantalla pone la que toca en cuanto sabe cuáles hay.
    { path: '/temporadas/:temporada/equipos/:id/resultados', component: TeamScreen, meta: { title: 'Resultados', tab: 'resultados' } },
    // La pestaña Estadísticas (plan R10, §3), entre las dos.
    { path: '/temporadas/:temporada/equipos/:id/estadisticas', component: TeamScreen, meta: { title: 'Estadísticas', tab: 'estadisticas' } },
    // La pestaña Plantilla (plan R6, §3). La misma pantalla: al cambiar de pestaña, la cabecera no se vuelve a pedir.
    { path: '/temporadas/:temporada/equipos/:id/plantilla', component: TeamScreen, meta: { title: 'Plantilla', tab: 'plantilla' } },
    { path: '/temporadas/:temporada/equipos/:id', redirect: (to) => `${to.path.replace(/\/$/, '')}/resultados` },
    { path: '/equipos/:id', component: TeamScreen, meta: { title: 'Resultados', tab: 'resultados' } },
    // Las competiciones de una temporada, con la temporada detrás de `?`, como la portada (plan R9, §3).
    { path: '/competiciones', component: CompetitionsScreen, meta: { title: 'Competiciones' } },
    // Las pasadas de la ingesta de una temporada, con todo lo que se elige detrás de `?` (plan R14, §3).
    { path: '/ingesta', component: IngestionScreen, meta: { title: 'Ingesta' } },
    // Los nombres del club y lo que no se cambia de él (plan R14, §3).
    { path: '/club', component: ClubScreen, meta: { title: 'Club' } },
    // Jornada y clasificación de una competición, con la jornada detrás de `?` (plan R4, decisión 3).
    { path: '/temporadas/:temporada/competiciones/:id', component: CompetitionScreen, meta: { title: 'Jornada y clasificación' } },
    // La ficha de un jugador en una temporada (plan R6, decisión 6).
    { path: '/temporadas/:temporada/jugadores/:id', component: PlayerScreen, meta: { title: 'Jugador' } },
    // El acta de un partido, con la temporada delante (plan R7, decisión 4).
    { path: '/temporadas/:temporada/partidos/:id', component: MatchScreen, meta: { title: 'Acta del partido' } },
    // El directo en el móvil, colgado del acta (DW-53): la principal y los titulares. Cada una se descarga al abrirla.
    {
      path: '/temporadas/:temporada/partidos/:id/directo',
      component: () => import('./screens/live/LiveScreen.vue'),
      meta: { title: 'Directo', bare: true },
    },
    {
      path: '/temporadas/:temporada/partidos/:id/directo/titulares',
      component: () => import('./screens/live/StartersScreen.vue'),
      meta: { title: 'Titulares', bare: true },
    },
    // Las hojas de la principal (AD.10, AD.11): `?equipo=club|rival&minuto=34` en la del gol.
    {
      path: '/temporadas/:temporada/partidos/:id/directo/gol',
      component: () => import('./screens/live/GoalSheet.vue'),
      meta: { title: 'Gol', bare: true },
    },
    {
      path: '/temporadas/:temporada/partidos/:id/directo/tarjeta',
      component: () => import('./screens/live/CardSheet.vue'),
      meta: { title: 'Tarjeta', bare: true },
    },
    {
      path: '/temporadas/:temporada/partidos/:id/directo/cambio',
      component: () => import('./screens/live/SubstitutionSheet.vue'),
      meta: { title: 'Cambio', bare: true },
    },
    // Cualquier otro camino (LLD-B §6.7).
    { path: '/:anything(.*)*', component: NotFoundScreen, meta: { title: 'Esta página no existe' } },
  ],
})
