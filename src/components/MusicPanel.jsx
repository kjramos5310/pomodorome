import { useEffect, useRef, useState } from 'react'
import { Music, Play, Pause, SkipBack, SkipForward, Volume2, Upload, Link2, X } from 'lucide-react'
import { useMusic } from '../lib/musicContext'

const cut = (n) => `polygon(${n}px 0%, 100% 0%, 100% calc(100% - ${n}px), calc(100% - ${n}px) 100%, 0% 100%, 0% ${n}px)`
const KIND = { url: 'LINK', youtube: 'YOUTUBE', file: 'MP3' }

function Row({ t, m }) {
  const on = m.current?.id === t.id
  return (
    <div className="group flex items-center gap-2 px-2 py-1.5 border transition-colors hover:bg-white/[0.03]"
      style={{ clipPath: cut(4), borderColor: on ? 'rgba(var(--accent-rgb),0.6)' : 'transparent', background: on ? 'rgba(var(--accent-rgb),0.08)' : undefined }}>
      <button onClick={() => (on && m.playing ? m.pause() : m.play(t.id))} className="flex-1 min-w-0 flex items-center gap-2 text-left" title={t.title}>
        <span className="w-5 text-center">{on && m.playing ? <Pause size={12} className="inline text-orange-400" /> : t.emoji}</span>
        <span className={`flex-1 truncate text-xs ${on ? 'text-white' : 'text-gray-300'}`}>{t.title}</span>
        {KIND[t.type] && !t.id.startsWith('st-') && <span className="font-mono text-[8px] tracking-widest text-gray-600">{KIND[t.type]}</span>}
      </button>
      {!t.id.startsWith('st-') && (
        <button onClick={() => m.remove(t.id)} className="text-gray-600 hover:text-red-400 opacity-0 group-hover:opacity-100" aria-label={`Quitar ${t.title}`}><X size={12} /></button>
      )}
    </div>
  )
}

/** Botón de música (▶ + nombre) que abre el panel con estaciones, tus pistas y cómo añadir más. */
export default function MusicPanel() {
  const m = useMusic()
  const [open, setOpen] = useState(false)
  const [link, setLink] = useState('')
  const [msg, setMsg] = useState('')
  const fileRef = useRef(null)
  const boxRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false) }
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey) }
  }, [open])

  if (!m) return null
  const err = msg || m.error

  const addLink = () => {
    const e = m.addFromInput(link)
    setMsg(e || ''); if (!e) setLink('')
  }
  const onFiles = async (e) => {
    const r = await m.addFiles(e.target.files || [])
    setMsg(r || ''); e.target.value = ''
  }

  return (
    <div className="relative" ref={boxRef}>
      <div className="flex items-stretch border border-orange-500/30 hover:border-orange-500/60 transition-colors" style={{ clipPath: cut(5) }}>
        <button onClick={m.toggle} className="px-2 text-orange-400 hover:bg-orange-500/10" aria-label={m.playing ? 'Pausar música' : 'Reproducir música'}>
          {m.playing ? <Pause size={13} /> : <Play size={13} />}
        </button>
        <button onClick={() => setOpen(o => !o)} className="flex items-center gap-1.5 pl-1 pr-2.5 py-1 max-w-[150px]" aria-label="Elegir música" aria-expanded={open}>
          <Music size={11} className="text-orange-400 flex-shrink-0" />
          <span className="truncate text-[10px] uppercase text-orange-400" style={{ fontFamily: "'Share Tech Mono', monospace", letterSpacing: '0.08em' }}>
            {m.current ? m.current.title : 'Silencio'}
          </span>
        </button>
      </div>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-50 w-[min(88vw,320px)] border border-orange-500/30 p-3"
          style={{ background: '#0a0a0a', clipPath: cut(10), boxShadow: '0 12px 40px rgba(0,0,0,0.6)' }}>
          <div className="flex items-center gap-2 mb-3">
            <button onClick={m.prev} className="p-1.5 text-gray-400 hover:text-orange-400" aria-label="Anterior"><SkipBack size={14} /></button>
            <button onClick={m.toggle} className="p-2 text-black" style={{ background: 'var(--accent)', clipPath: cut(4) }} aria-label={m.playing ? 'Pausar' : 'Reproducir'}>
              {m.playing ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button onClick={m.next} className="p-1.5 text-gray-400 hover:text-orange-400" aria-label="Siguiente"><SkipForward size={14} /></button>
            <Volume2 size={13} className="ml-auto text-gray-500" />
            <input type="range" min="0" max="1" step="0.05" value={m.volume} onChange={e => m.setVolume(+e.target.value)}
              className="w-24 accent-[var(--accent)]" aria-label="Volumen" />
          </div>

          <p className="font-mono text-[9px] tracking-widest text-orange-400/70 mb-1">// ESTACIONES</p>
          <div className="space-y-0.5 mb-3">{m.stations.map(t => <Row key={t.id} t={t} m={m} />)}</div>

          <p className="font-mono text-[9px] tracking-widest text-orange-400/70 mb-1">// TUS PISTAS · {m.tracks.length}</p>
          <div className="space-y-0.5 mb-3 max-h-40 overflow-y-auto">
            {m.tracks.length === 0 && <p className="text-[11px] text-gray-600 px-2 py-1">Pega un link de YouTube o sube tus mp3.</p>}
            {m.tracks.map(t => <Row key={t.id} t={t} m={m} />)}
          </div>

          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Link2 size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-600" />
              <input value={link} onChange={e => { setLink(e.target.value); setMsg(''); m.clearError() }}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addLink() } }}
                placeholder="Link de YouTube o de un .mp3"
                className="w-full pl-7 pr-2 py-2 bg-black/60 border border-white/10 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-[var(--accent)]"
                style={{ clipPath: cut(4) }} />
            </div>
            <button onClick={addLink} disabled={!link.trim()} aria-label="Añadir link"
              className="px-3 text-[10px] font-bold uppercase text-black disabled:opacity-30" style={{ clipPath: cut(4), background: 'var(--accent)' }}>Añadir</button>
          </div>
          <button onClick={() => fileRef.current?.click()}
            className="w-full mt-1.5 py-2 flex items-center justify-center gap-1.5 border border-dashed border-orange-500/30 text-[10px] font-mono uppercase tracking-widest text-gray-400 hover:text-orange-400 hover:border-orange-500/60"
            style={{ clipPath: cut(4) }}>
            <Upload size={11} /> Subir mp3 desde tu equipo
          </button>
          <input ref={fileRef} type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav,.flac" multiple hidden onChange={onFiles} />
          {err && <p className="text-[10px] font-mono text-red-400 mt-1.5">// {err}</p>}
          <p className="text-[9px] font-mono text-gray-600 mt-2 leading-relaxed">
            Los mp3 subidos quedan guardados en la app y suenan sin internet. YouTube necesita conexión.
          </p>
        </div>
      )}
    </div>
  )
}
