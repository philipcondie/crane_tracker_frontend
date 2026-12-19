import type L from 'leaflet'

const LOCATION_ZOOM = 13
const TILE_WAIT_MS = 800
const FADE_MS = 240

export function recenterOnLocation(
  map: L.Map,
  layer: L.TileLayer,
  center: L.LatLngTuple,
): () => void {
  const mapPane = map.getPane('mapPane')
  const tilePane = map.getPane('tilePane')
  if (
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    !mapPane ||
    !tilePane?.querySelector('.leaflet-tile-loaded')
  ) {
    map.setView(center, LOCATION_ZOOM, { animate: false })
    return () => {}
  }

  // Keep the old tiles and their transforms while Leaflet places the new view.
  const snapshot = mapPane.cloneNode() as HTMLElement
  snapshot.append(tilePane.cloneNode(true))
  const overlay = document.createElement('div')
  overlay.className = 'location-crossfade'
  overlay.setAttribute('aria-hidden', 'true')
  overlay.append(snapshot)
  map.getContainer().append(overlay)

  let animation: Animation | undefined
  const stopWaiting = () => {
    layer.off('load', fade)
    window.clearTimeout(timer)
  }
  const removeOverlay = () => {
    stopWaiting()
    layer.off('remove', removeOverlay)
    animation?.cancel()
    overlay.remove()
  }
  const fade = () => {
    stopWaiting()
    animation = overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: FADE_MS,
      easing: 'ease-out',
      fill: 'forwards',
    })
    animation.onfinish = removeOverlay
  }

  layer.once('load', fade)
  layer.once('remove', removeOverlay)
  const timer = window.setTimeout(fade, TILE_WAIT_MS)
  map.setView(center, LOCATION_ZOOM, { animate: false })
  if (!layer.isLoading() && !animation) fade()

  return removeOverlay
}
