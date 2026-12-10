import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Play, Pause, Plus, Check, Music, Maximize2 } from 'lucide-react'
import { useMusic } from '../lib/musicContext'

const cut = (n) => `polygon(${n}px 0%, 100% 0%, 100% calc(100% - ${n}px), calc(100% - ${n}px) 100%, 0% 100%, 0% ${n}px)`
const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

/**
 * Contenido de la mini ventana flotante. Sin framer-motion a propósito: si la pestaña
 * principal está oculta, sus animaciones se congelan; aquí solo usamos CSS.
 */
export default function MiniTimer({ pip, timeLeft, duration, paused, onTogglePause, project, question, onDistraction, onComplete, completeDisabled, onExpand }) {
  const music = useMusic()
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [saved, setSaved] = useState(false)
  if (!pip) return null

  const progress = duration ? (duration - timeLeft) / duration : 0
  const submit = (e) => {
    e.preventDefault()
    if (text.trim()) { onDistraction(text.trim()); setSaved(true); setTimeout(() => setSaved(false), 1200) }
    setText(''); setAdding(false)
  }
  const btn = 'w-8 h-8 flex items-center justify-center border transition-colors flex-shrink-0'

  return createPortal(
    <div className="h-screen w-screen flex flex-col overflow-hidden select-none" style={{ background: 'var(--bg)', fontFamily: "'Rajdhani', sans-serif", color: '#fff' }}>
      <div className="flex-1 flex items-center gap-3 px-3 min-h-0">
        <button onClick={onTogglePause} aria-label={paused ? 'Reanudar' : 'Pausar'}
          className="w-12 h-12 flex items-center justify-center text-black flex-shrink-0"
          style={{ clipPath: cut(7), background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', boxShadow: '0 0 14px rgba(var(--accent-rgb),0.5)' }}>
          {paused ? <Play size={22} fill="currentColor" /> : <Pause size={22} fill="currentColor" />}
        </button>
        <div className="flex-1 min-w-0">
          <div className="font-mono text-[9px] tracking-widest truncate" style={{ color: 'rgba(var(--accent-rgb),0.7)' }}>
            {project?.emoji} {(project?.name || 'Enfoque').toUpperCase()}{paused ? ' · PAUSA' : ''}
          </div>
          <div className="text-3xl font-bold leading-none tracking-wider mt-0.5"
            style={{ fontFamily: "'Orbitron', sans-serif", color: paused ? '#9ca3af' : 'var(--accent)', textShadow: paused ? 'none' : '0 0 14px rgba(var(--accent-rgb),0.5)' }}>
            {fmt(timeLeft)}
          </div>
          {question && <div className="text-[11px] text-gray-400 truncate mt-0.5">{question}</div>}
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex gap-1">
            {music && (
              <button onClick={music.toggle} className={btn} aria-label={music.playing ? 'Pausar música' : 'Reproducir música'} title={music.current?.title || 'Música'}
                style={{ clipPath: cut(4), borderColor: music.playing ? 'var(--accent)' : 'rgba(255,255,255,0.1)', color: music.playing ? 'var(--accent)' : '#6b7280' }}>
                <Music size={14} />
              </button>
            )}
            <button onClick={() => setAdding(a => !a)} className={btn} aria-label="Anotar distracción" title="Anotar distracción"
              style={{ clipPath: cut(4), borderColor: saved ? '#4ade80' : 'rgba(96,165,250,0.4)', color: saved ? '#4ade80' : '#60a5fa' }}>
              {saved ? <Check size={14} /> : <Plus size={14} />}
            </button>
          </div>
          <div className="flex gap-1">
            <button onClick={onComplete} disabled={completeDisabled} className={btn + ' disabled:opacity-30'} aria-label="Completé esto" title="Completé esto"
              style={{ clipPath: cut(4), borderColor: 'rgba(var(--accent-rgb),0.4)', color: 'var(--accent)' }}>
              <Check size={14} />
            </button>
            <button onClick={onExpand} className={btn} aria-label="Volver a la ventana grande" title="Volver a la ventana grande"
              style={{ clipPath: cut(4), borderColor: 'rgba(255,255,255,0.1)', color: '#6b7280' }}>
              <Maximize2 size={13} />
            </button>
          </div>
        </div>
      </div>

      {adding && (
        <form onSubmit={submit} className="px-3 pb-2">
          <input autoFocus value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setAdding(false) }}
            placeholder="Suéltalo aquí y vuelve al foco…"
            className="w-full px-2 py-1.5 bg-black/60 border border-blue-500/40 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-blue-400"
            style={{ clipPath: cut(4) }} />
        </form>
      )}

      <div className="h-1.5 w-full flex-shrink-0" style={{ background: 'rgba(var(--accent-rgb),0.12)' }}>
        <div className="h-full" style={{ width: `${progress * 100}%`, background: 'var(--accent)', boxShadow: '0 0 8px var(--accent)', transition: 'width 1s linear' }} />
      </div>
    </div>,
    pip.document.body
  )
}
