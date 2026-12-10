import { useCallback, useEffect, useState } from 'react'

// Copia estilos y variables del tema a la mini ventana para que se vea igual que la app
function mirrorStyles(win) {
  const doc = win.document
  for (const sheet of document.styleSheets) {
    try {
      const style = doc.createElement('style')
      const rules = [...sheet.cssRules]
      // las fuentes importadas (@import de Google Fonts) se cargan aparte en cada ventana
      rules.filter(r => r instanceof CSSImportRule && r.href).forEach(r => {
        const link = doc.createElement('link')
        link.rel = 'stylesheet'; link.href = r.href
        doc.head.appendChild(link)
      })
      style.textContent = rules.filter(r => !(r instanceof CSSImportRule)).map(r => r.cssText).join('\n')
      doc.head.appendChild(style)
    } catch {
      if (sheet.href) {
        const link = doc.createElement('link')
        link.rel = 'stylesheet'; link.href = sheet.href
        doc.head.appendChild(link)
      }
    }
  }
  const sync = () => {
    doc.documentElement.style.cssText = document.documentElement.style.cssText
    if (document.documentElement.dataset.world) doc.documentElement.dataset.world = document.documentElement.dataset.world
  }
  sync()
  const obs = new MutationObserver(sync)
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-world'] })
  win.addEventListener('pagehide', () => obs.disconnect())
  doc.body.style.margin = '0'
  doc.body.style.background = 'var(--bg)'
  doc.title = 'Flow DWork'
}

export const pipSupported = () => typeof window !== 'undefined' && 'documentPictureInPicture' in window

/**
 * Ventana flotante siempre encima (Document Picture-in-Picture, Chrome/Edge de escritorio).
 * Devuelve la ventana para renderizar dentro con createPortal.
 */
export function useDocumentPip() {
  const [pip, setPip] = useState(null)

  const open = useCallback(async ({ width = 320, height = 150 } = {}) => {
    if (!pipSupported()) return null
    const existing = window.documentPictureInPicture.window
    if (existing) { setPip(existing); return existing }
    try {
      const win = await window.documentPictureInPicture.requestWindow({ width, height })
      mirrorStyles(win)
      win.addEventListener('pagehide', () => setPip(null))
      setPip(win)
      return win
    } catch {
      return null
    }
  }, [])

  const close = useCallback(() => { window.documentPictureInPicture?.window?.close() }, [])

  // Si la pantalla que la abrió se cierra, la mini ventana se va con ella
  useEffect(() => () => { window.documentPictureInPicture?.window?.close() }, [])

  return { supported: pipSupported(), pip, open, close }
}
