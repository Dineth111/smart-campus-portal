import { useCallback, useEffect } from 'react'
import { X, ChevronLeft, ChevronRight } from 'lucide-react'

/**
 * @param {object} props
 * @param {Array<{ url: string, name: string }>} props.items
 * @param {number} props.index
 * @param {() => void} props.onClose
 * @param {(i: number) => void} props.onIndexChange
 */
export default function TicketPhotoLightbox({ items, index, onClose, onIndexChange }) {
  const n = items?.length || 0
  const i = n === 0 ? 0 : Math.max(0, Math.min(index, n - 1))
  const cur = items[i]

  const goPrev = useCallback(() => {
    if (n < 2) return
    onIndexChange((i - 1 + n) % n)
  }, [i, n, onIndexChange])

  const goNext = useCallback(() => {
    if (n < 2) return
    onIndexChange((i + 1) % n)
  }, [i, n, onIndexChange])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') goPrev()
      if (e.key === 'ArrowRight') goNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, goPrev, goNext])

  if (n === 0 || !cur) return null

  return (
    <div
      className="ticketPhotoLightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
    >
      <button type="button" className="ticketPhotoLightboxBackdrop" onClick={onClose} aria-label="Close" />
      <div className="ticketPhotoLightboxPanel">
        <div className="ticketPhotoLightboxTop">
          <span className="ticketPhotoLightboxTitle">{cur.name || 'Photo'}</span>
          <span className="ticketPhotoLightboxCount">
            {i + 1} / {n}
          </span>
          <div className="ticketPhotoLightboxTopActions">
            {n > 1 ? (
              <>
                <button type="button" className="btn btnGhost ticketPhotoLightboxIcon" onClick={goPrev} title="Previous">
                  <ChevronLeft size={22} />
                </button>
                <button type="button" className="btn btnGhost ticketPhotoLightboxIcon" onClick={goNext} title="Next">
                  <ChevronRight size={22} />
                </button>
              </>
            ) : null}
            <a
              className="btn btnGhost"
              href={cur.url}
              target="_blank"
              rel="noreferrer"
              download={cur.name}
            >
              Open in new tab
            </a>
            <button type="button" className="btn btnGhost ticketPhotoLightboxIcon" onClick={onClose} title="Close (Esc)">
              <X size={22} />
            </button>
          </div>
        </div>
        <div className="ticketPhotoLightboxFrame">
          <img src={cur.url} alt={cur.name || ''} className="ticketPhotoLightboxImg" />
        </div>
      </div>
    </div>
  )
}
