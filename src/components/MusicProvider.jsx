import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, X } from 'lucide-react'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { MusicContext } from '../lib/musicContext'
import { STATIONS, trackFromInput, saveFile, getFile, deleteFile } from '../lib/music'


// Carga la API de YouTube una sola vez
let ytApi = null
const loadYouTube = () => {
  if (ytApi) return ytApi
  ytApi = new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT)
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT) }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.onerror = () => { ytApi = null; resolve(null) }
    document.head.appendChild(s)
  })
  return ytApi
}

const cut = (n) => `polygon(${n}px 0%, 100% 0%, 100% calc(100% - ${n}px), calc(100% - ${n}px) 100%, 0% 100%, 0% ${n}px)`

/**
 * Reproductor global: vive en la raíz de la app, así la música no se corta al cambiar
 * de pantalla ni al abrir la mini ventana. Un <audio> para estaciones/mp3 y un
 * reproductor de YouTube (visible en una esquina mientras suena).
 */
export default function MusicProvider({ children }) {
  const [tracks, setTracks] = useLocalStorage('music_tracks', [])
  const [currentId, setCurrentId] = useLocalStorage('music_current', null)
  const [volume, setVolumeState] = useLocalStorage('music_volume', 0.4)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')
  const [ytCollapsed, setYtCollapsed] = useState(false)

  const audioRef = useRef(null)
  const ytHostRef = useRef(null)
  const ytRef = useRef(null)
  const ytLoadedRef = useRef(null)   // id de la pista cargada en YouTube
  const objectUrlRef = useRef(null)

  const all = useMemo(() => [...STATIONS, ...tracks], [tracks])
  const current = all.find(t => t.id === currentId) || null
  const isYT = current?.type === 'youtube'
  const showYT = isYT && !error

  if (!audioRef.current && typeof Audio !== 'undefined') {
    audioRef.current = new Audio()
    audioRef.current.loop = true
  }

  // la pista actual para los callbacks de YouTube
  const ytCurrentRef = useRef(current)
  useEffect(() => { ytCurrentRef.current = current })

  // ── Reproducción ──
  useEffect(() => {
    const audio = audioRef.current
    let cancelled = false
    if (!current || !playing) {
      audio?.pause()
      ytRef.current?.pauseVideo?.()
      return
    }
    setError('')
    if (current.type === 'youtube') {
      audio?.pause()
      loadYouTube().then((YT) => {
        if (cancelled) return
        if (!YT) { setError('No se pudo cargar YouTube (¿sin internet?)'); setPlaying(false); return }
        const p = ytRef.current
        if (p && ytLoadedRef.current === current.id) { p.playVideo(); return }
        ytLoadedRef.current = current.id
        const load = (player) => {
          if (current.listId) player.loadPlaylist({ list: current.listId, listType: 'playlist', index: 0 })
          else player.loadVideoById(current.videoId)
        }
        if (p) { load(p); return }
        ytRef.current = new YT.Player(ytHostRef.current, {
          width: '100%', height: '100%',
          playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
          events: {
            onReady: (e) => { e.target.setVolume(Math.round(volume * 100)); load(e.target); if (current.listId) e.target.setLoop(true) },
            onStateChange: (e) => {
              const t = ytCurrentRef.current
              if (e.data === 0 && t && !t.listId) { e.target.seekTo(0); e.target.playVideo() } // repetir video suelto
              if (e.data === 1) {
                setPlaying(true)
                const title = e.target.getVideoData?.()?.title
                if (title && t && t.title.startsWith('Video de YouTube')) setTracks(prev => prev.map(x => x.id === t.id ? { ...x, title } : x))
                if (title && t?.listId && t.title === 'Playlist de YouTube') setTracks(prev => prev.map(x => x.id === t.id ? { ...x, title: '▶ ' + title } : x))
              }
              if (e.data === 2) setPlaying(false)
            },
            onError: (e) => {
              setError(e.data === 101 || e.data === 150 ? 'Ese video no se deja reproducir fuera de YouTube' : 'YouTube no pudo reproducir ese link')
              setPlaying(false)
            },
          },
        })
      })
    } else {
      ytRef.current?.pauseVideo?.()
      const start = async () => {
        let src = current.src
        if (current.type === 'file') {
          const blob = await getFile(current.id).catch(() => null)
          if (!blob) { setError('No encontré ese archivo, súbelo otra vez'); setPlaying(false); return }
          if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current)
          src = objectUrlRef.current = URL.createObjectURL(blob)
        }
        if (cancelled) return
        if (audio.dataset.track !== current.id) { audio.src = src; audio.dataset.track = current.id }
        audio.volume = volume
        audio.play().catch(() => { if (!cancelled) { setError('El navegador bloqueó el audio: toca ▶ otra vez'); setPlaying(false) } })
      }
      start()
    }
    return () => { cancelled = true }
    // volume se aplica en su propio efecto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id, playing])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
    ytRef.current?.setVolume?.(Math.round(volume * 100))
  }, [volume])

  useEffect(() => {
    const a = audioRef.current
    const onErr = () => { if (a.src) { setError('No se pudo reproducir ese audio'); setPlaying(false) } }
    a?.addEventListener('error', onErr)
    return () => a?.removeEventListener('error', onErr)
  }, [])

  // ── Acciones ──
  const play = useCallback((id) => { if (id) setCurrentId(id); setPlaying(true) }, [setCurrentId])
  const pause = useCallback(() => setPlaying(false), [])
  const toggle = useCallback(() => {
    if (!currentId) { setCurrentId(STATIONS[0].id); setPlaying(true); return }
    setPlaying(p => !p)
  }, [currentId, setCurrentId])
  const step = useCallback((dir) => {
    const i = all.findIndex(t => t.id === currentId)
    const next = all[(i + dir + all.length) % all.length]
    setCurrentId(next.id); setPlaying(true)
  }, [all, currentId, setCurrentId])

  const addFromInput = useCallback((input) => {
    const t = trackFromInput(input)
    if (t.error) return t.error
    setTracks(prev => [...prev, t]); setCurrentId(t.id); setPlaying(true)
    return null
  }, [setTracks, setCurrentId])

  const addFiles = useCallback(async (fileList) => {
    const files = [...fileList].filter(f => f.type.startsWith('audio/') || /\.(mp3|m4a|ogg|wav|flac|aac)$/i.test(f.name))
    if (!files.length) return 'Elige archivos de audio (mp3, m4a, ogg…)'
    const added = []
    for (const f of files) {
      const id = 'file-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
      try { await saveFile(id, f) } catch { return 'No hubo espacio para guardar el archivo' }
      added.push({ id, type: 'file', emoji: '💾', title: f.name.replace(/\.[a-z0-9]+$/i, ''), size: f.size })
    }
    setTracks(prev => [...prev, ...added]); setCurrentId(added[0].id); setPlaying(true)
    return null
  }, [setTracks, setCurrentId])

  const remove = useCallback((id) => {
    const t = tracks.find(x => x.id === id)
    if (t?.type === 'file') deleteFile(id).catch(() => {})
    setTracks(prev => prev.filter(x => x.id !== id))
    if (id === currentId) { setPlaying(false); setCurrentId(null) }
  }, [tracks, currentId, setTracks, setCurrentId])

  const value = useMemo(() => ({
    stations: STATIONS, tracks, current, playing, volume, error,
    play, pause, toggle, next: () => step(1), prev: () => step(-1),
    setVolume: setVolumeState, addFromInput, addFiles, remove, clearError: () => setError(''),
  }), [tracks, current, playing, volume, error, play, pause, toggle, step, setVolumeState, addFromInput, addFiles, remove])

  return (
    <MusicContext.Provider value={value}>
      {children}
      {/* Reproductor de YouTube: queda visible en una esquina mientras haya un link de YouTube */}
      <div
        className="fixed left-3 bottom-3 z-[60] border border-orange-500/30 bg-black overflow-hidden transition-all"
        style={{
          clipPath: cut(8),
          width: ytCollapsed ? 160 : 240, height: ytCollapsed ? 26 : 161,
          opacity: showYT ? 1 : 0, pointerEvents: showYT ? 'auto' : 'none',
          transform: showYT ? 'none' : 'translateY(20px)',
        }}
        aria-hidden={!showYT}
      >
        <div className="flex items-center gap-1 h-[26px] px-2 text-[9px] font-mono uppercase tracking-wider text-orange-400 bg-neutral-950">
          <span className="truncate flex-1">{current?.title || 'YouTube'}</span>
          <button onClick={() => setYtCollapsed(c => !c)} aria-label={ytCollapsed ? 'Mostrar video' : 'Achicar video'} className="text-gray-500 hover:text-orange-400">
            {ytCollapsed ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
          <button onClick={() => { setPlaying(false); setCurrentId(null) }} aria-label="Detener YouTube" className="text-gray-500 hover:text-red-400"><X size={12} /></button>
        </div>
        <div style={{ width: 240, height: 135 }}><div ref={ytHostRef} /></div>
      </div>
    </MusicContext.Provider>
  )
}
