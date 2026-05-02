import { useEffect, useMemo, useState } from 'react'
import * as ticketService from '../api/ticketService'
import TicketPhotoLightbox from './TicketPhotoLightbox.jsx'

function isImageAttachment(a) {
  const ct = a?.contentType
  if (ct && String(ct).toLowerCase().startsWith('image/')) {
    return true
  }
  const name = a?.originalFilename || ''
  return /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(name)
}

function attachKey(attachments) {
  if (!attachments?.length) return ''
  return attachments.map((a) => a?.id || a?.downloadPath || '').join('|')
}

/**
 * Table cell: inline thumbnails; click opens a lightbox to view all photos (with prev/next).
 */
export default function TicketRowPhotoThumbs({ attachments }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadErr, setLoadErr] = useState(false)
  const [loadErrMsg, setLoadErrMsg] = useState('')
  const [lightIndex, setLightIndex] = useState(null)

  const dep = useMemo(() => attachKey(attachments), [attachments])

  const imageList = useMemo(
    () => (attachments || []).filter((a) => a?.downloadPath && isImageAttachment(a)),
    [attachments],
  )

  useEffect(() => {
    if (imageList.length === 0) {
      setItems([])
      setLoadErr(false)
      setLoading(false)
      return
    }
    let cancelled = false
    const created = []
    const revokeAll = () => {
      created.forEach((u) => {
        try {
          URL.revokeObjectURL(u)
        } catch {
          // ignore
        }
      })
      created.length = 0
    }
    setItems([])
    setLoading(true)
    setLoadErr(false)
    setLoadErrMsg('')
    ;(async () => {
      const acc = []
      try {
        for (const a of imageList) {
          if (cancelled) {
            revokeAll()
            return
          }
          const blob = await ticketService.fetchAttachmentBlobPath(a.downloadPath)
          if (cancelled) {
            revokeAll()
            return
          }
          const url = URL.createObjectURL(blob)
          created.push(url)
          acc.push({
            url,
            name: a.originalFilename || 'Image',
            id: a.id,
          })
        }
        if (cancelled) {
          revokeAll()
          return
        }
        setItems(acc)
      } catch (e) {
        revokeAll()
        if (!cancelled) {
          setLoadErr(true)
          setLoadErrMsg(e?.message || 'Load error')
          setItems([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
      revokeAll()
    }
  }, [dep, imageList])

  if (!attachments?.length) {
    return <span className="techTicketPhotoNA">—</span>
  }
  if (imageList.length === 0) {
    return <span className="techTicketPhotoNA">—</span>
  }

  if (loadErr) {
    return (
      <span className="ticketRowThumbLoadErr" title={loadErrMsg || 'Open ticket detail (View) to try photos from there.'}>
        Failed
      </span>
    )
  }

  if (loading && items.length === 0) {
    return <span className="ticketRowThumbShimmer" aria-label="Loading photos" />
  }

  const max = 3
  const show = items.slice(0, max)
  const more = items.length - show.length

  return (
    <>
      <div className="ticketRowPhotoThumbs" role="group" aria-label="Ticket photos — click to view">
        {show.map((it, slot) => (
          <button
            key={it.id || slot}
            type="button"
            className="ticketRowThumbBtn"
            onClick={(e) => {
              e.stopPropagation()
              setLightIndex(slot)
            }}
            title={it.name ? `View ${it.name}` : 'View photo'}
          >
            <img className="ticketRowThumb" src={it.url} alt="" loading="lazy" />
          </button>
        ))}
        {more > 0 ? (
          <button
            type="button"
            className="ticketRowPhotoMoreBtn"
            onClick={(e) => {
              e.stopPropagation()
              setLightIndex(max)
            }}
            title="View remaining photos"
          >
            +{more}
          </button>
        ) : null}
      </div>
      {lightIndex != null && items.length > 0 ? (
        <TicketPhotoLightbox
          items={items}
          index={lightIndex}
          onClose={() => setLightIndex(null)}
          onIndexChange={setLightIndex}
        />
      ) : null}
    </>
  )
}
