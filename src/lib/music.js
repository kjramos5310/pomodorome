// ============= MÚSICA =============
// Estaciones incluidas + pistas propias: links de YouTube, URLs de audio y mp3 subidos.
// Los mp3 subidos se guardan en IndexedDB (funcionan sin internet); el resto necesita red.

export const STATIONS = [
  { id: 'st-lofi', type: 'url', emoji: '🎧', title: 'Lofi', src: 'https://cdn.pixabay.com/download/audio/2022/05/27/audio_1808fbf07a.mp3' },
  { id: 'st-rain', type: 'url', emoji: '🌧️', title: 'Lluvia', src: 'https://actions.google.com/sounds/v1/weather/rain_heavy_loud.ogg' },
  { id: 'st-water', type: 'url', emoji: '🌊', title: 'Cascada', src: 'https://actions.google.com/sounds/v1/water/waterfall_medium.ogg' },
]

const YT_ID = /^[A-Za-z0-9_-]{11}$/

/** Extrae { videoId, listId } de cualquier link de YouTube (watch, youtu.be, shorts, live, embed, playlist, music). */
export function parseYouTube(input) {
  let u
  try { u = new URL((input || '').trim()) } catch { return null }
  const host = u.hostname.replace(/^www\.|^m\.|^music\./, '')
  if (host !== 'youtube.com' && host !== 'youtu.be' && host !== 'youtube-nocookie.com') return null
  const parts = u.pathname.split('/').filter(Boolean)
  let videoId = null
  if (host === 'youtu.be') videoId = parts[0]
  else if (parts[0] === 'watch') videoId = u.searchParams.get('v')
  else if (['shorts', 'live', 'embed', 'v'].includes(parts[0])) videoId = parts[1]
  const listId = u.searchParams.get('list')
  if (videoId && !YT_ID.test(videoId)) videoId = null
  if (!videoId && !listId) return null
  return { videoId, listId }
}

/** Convierte lo que pegues en una pista, o devuelve { error }. */
export function trackFromInput(input) {
  const s = (input || '').trim()
  if (!s) return { error: 'Pega un link primero' }
  const yt = parseYouTube(s)
  if (yt) {
    return {
      id: 'yt-' + (yt.listId || yt.videoId) + '-' + Date.now().toString(36),
      type: 'youtube', emoji: '▶️',
      title: yt.listId && !yt.videoId ? 'Playlist de YouTube' : 'Video de YouTube',
      ...yt,
    }
  }
  let u
  try { u = new URL(s) } catch { return { error: 'Eso no parece un link' } }
  if (!/^https?:$/.test(u.protocol)) return { error: 'Eso no parece un link' }
  const name = decodeURIComponent(u.pathname.split('/').pop() || '').replace(/\.[a-z0-9]+$/i, '')
  return { id: 'url-' + Date.now().toString(36), type: 'url', emoji: '🎵', title: name || u.hostname, src: s }
}

// ── IndexedDB para mp3 subidos ──
const DB = 'flow_music', STORE = 'files'
const openDb = () => new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1)
  r.onupgradeneeded = () => r.result.createObjectStore(STORE)
  r.onsuccess = () => res(r.result)
  r.onerror = () => rej(r.error)
})
const tx = async (mode, fn) => {
  const db = await openDb()
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode)
    const req = fn(t.objectStore(STORE))
    t.oncomplete = () => res(req?.result)
    t.onerror = () => rej(t.error)
  })
}
export const saveFile = (id, blob) => tx('readwrite', s => s.put(blob, id))
export const getFile = (id) => tx('readonly', s => s.get(id))
export const deleteFile = (id) => tx('readwrite', s => s.delete(id))
