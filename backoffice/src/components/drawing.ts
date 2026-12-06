// Los dibujos SVG del desglose de goles, leídos de sus ficheros (plan R10, decisión 6; DW-40). La web no sabe cómo
// son: solo busca en ellos las zonas y los huecos por su nombre (`id`), los colorea y pone cifras e iconos. Cambiar
// un dibujo es sustituir su fichero (goal-drawings/README.md).

const SVG = 'http://www.w3.org/2000/svg'

// Un dibujo listo para pintar. Los `id` pasan a `data-name`: el mismo dibujo sale varias veces en la página (los
// marcados y los encajados), y dos elementos con el mismo `id` no pueden convivir.
export function prepareDrawing(raw: string): SVGSVGElement {
  const parsed = new DOMParser().parseFromString(raw, 'image/svg+xml')
  const svg = parsed.documentElement as unknown as SVGSVGElement
  for (const element of Array.from(svg.querySelectorAll('[id]'))) {
    element.setAttribute('data-name', element.id)
    element.removeAttribute('id')
  }
  return svg
}

export function named(svg: SVGSVGElement, name: string): SVGElement | null {
  return svg.querySelector<SVGElement>(`[data-name="${name}"]`)
}

// El centro de un hueco (un punto invisible del dibujo). Sin él en el fichero, nada: el dibujo no lo tiene.
export function anchorOf(svg: SVGSVGElement, name: string): { x: number; y: number } | undefined {
  const point = named(svg, name)
  if (!point) return undefined
  return { x: Number(point.getAttribute('cx') ?? 0), y: Number(point.getAttribute('cy') ?? 0) }
}

// Colorea una zona. El color va en `style`, que manda sobre el `fill` del fichero; escrito tal cual, porque las
// pruebas (jsdom) no conocen `color-mix` y lo tirarían.
export function paint(svg: SVGSVGElement, name: string, color: string): void {
  named(svg, name)?.setAttribute('style', `fill: ${color}`)
}

// Una cifra en un hueco, centrada en él.
export function placeText(svg: SVGSVGElement, name: string, text: string, className = 'figure'): void {
  const at = anchorOf(svg, name)
  if (!at) return
  const label = document.createElementNS(SVG, 'text')
  label.setAttribute('x', String(at.x))
  label.setAttribute('y', String(at.y))
  label.setAttribute('text-anchor', 'middle')
  label.setAttribute('dominant-baseline', 'central')
  label.setAttribute('class', className)
  // De qué hueco es: así se lee cada cifra (los escenarios), aunque el texto no lleve nombre.
  label.setAttribute('data-hueco', name)
  label.textContent = text
  svg.appendChild(label)
}

// Cómo va un icono según el lado (decisión 6): se dibuja el del lado izquierdo; el derecho es el mismo, volteado; y
// el del centro, el mismo girado hacia la portería.
export type IconPose = 'izquierda' | 'derecha' | 'centro'

export function poseTransform(pose: IconPose): string {
  if (pose === 'derecha') return 'scale(-1 1)'
  if (pose === 'centro') return 'rotate(-45)'
  return ''
}

// Un icono en un hueco, centrado en él, de `size` unidades del dibujo y del color dado (los iconos usan
// `currentColor`). Sus `id` se quitan, como los del dibujo.
export function placeIcon(svg: SVGSVGElement, name: string, raw: string, pose: IconPose, color: string, size = 34): void {
  const at = anchorOf(svg, name)
  if (!at) return
  const icon = prepareDrawing(raw)
  icon.setAttribute('x', String(-size / 2))
  icon.setAttribute('y', String(-size / 2))
  icon.setAttribute('width', String(size))
  icon.setAttribute('height', String(size))
  const holder = document.createElementNS(SVG, 'g')
  holder.setAttribute('transform', `translate(${at.x} ${at.y}) ${poseTransform(pose)}`.trim())
  holder.setAttribute('data-icon', name)
  holder.setAttribute('style', `color: ${color}`)
  holder.appendChild(document.importNode(icon, true))
  svg.appendChild(holder)
}
