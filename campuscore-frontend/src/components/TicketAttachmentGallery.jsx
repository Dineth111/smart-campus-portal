import { useEffect, useState } from 'react'
import * as ticketService from '../api/ticketService'

function isImageAttachment(a) {
  const ct = a?.contentType
  if (ct && String(ct).toLowerCase().startsWith('image/')) {
    return true
  }
  const name = a?.originalFilename || ''
  return /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(name)
}

/**
 * Fetches and shows all ticket images as an inline grid (managers and technicians).
 * Non-image files are listed as download links.
 */
function TicketImageThumb({ path, name }) {
  const [url, setUrl] = useState(null)
  const [err, setErr] = useState(false)

  useEffect(() => {
    let blobUrl
    let cancelled
    ;(async () => {
      try {
        const blob = await ticketService.fetchAttachmentBlobPath(path)
        if (cancelled) return
        blobUrl = URL.createObjectURL(blob)
        setUrl(blobUrl)
      } catch {
        if (!cancelled) setErr(true)
      }
    })()
    return () => {
      cancelled = true
      if (blobUrl) URL.revokeObjectURL(blobUrl)
    }
  }, [path])

  if (err) {
    return <span className="ticketPhotoThumbError">{name || 'image'}</span>
  }
  if (!url) {
    return <div className="ticketPhotoThumbLoading">…</div>
  }
  return (
    <a
      className="ticketPhotoThumbLink"
      href={url}
      target="_blank"
      rel="noreferrer"
      download={name}
      title={name || 'Open image'}
    >
      <img className="ticketPhotoThumb" src={url} alt={name || ''} loading="lazy" />
    </a>
  )
}

function FileDownloadLink({ path, name }) {
  const [url, setUrl] = useState(null)
  const [err, setErr] = useState(false)

  useEffect(() => {
    let blobUrl
    let cancelled
    ;(async () => {
      try {
        const blob = await ticketService.fetchAttachmentBlobPath(path)
        if (cancelled) return
        blobUrl = URL.createObjectURL(blob)
        setUrl(blobUrl)
      } catch {
        if (!cancelled) setErr(true)
      }
    })()
    return () => {
      cancelled = true
      if (blobUrl) URL.revokeObjectURL(blobUrl)
    }
  }, [path])

  if (err) {
    return <span className="ticketFileLinkErr">{name || 'file'}</span>
  }
  if (!url) {
    return <span className="ticketFileLinkLoading">Loading…</span>
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" download={name} className="ticketFileDownload">
      {name || 'Download'}
    </a>
  )
}

/**
 * @param {{ attachments: Array<{ id: string, downloadPath: string, originalFilename?: string, contentType?: string }> } | { attachments: undefined } } props
 */
export default function TicketAttachmentGallery({ attachments, heading = 'Photos' }) {
  if (!attachments || attachments.length === 0) {
    return null
  }

  const images = []
  const others = []
  for (const a of attachments) {
    if (!a?.downloadPath) continue
    if (isImageAttachment(a)) {
      images.push(a)
    } else {
      others.push(a)
    }
  }

  return (
    <div className="ticketPhotoGallery">
      <h3 className="ticketPhotoGalleryTitle">{heading}</h3>
      {images.length > 0 ? (
        <ul className="ticketPhotoGrid" aria-label="Images included with this ticket">
          {images.map((a) => (
            <li key={a.id} className="ticketPhotoCell">
              <TicketImageThumb path={a.downloadPath} name={a.originalFilename} />
            </li>
          ))}
        </ul>
      ) : null}
      {others.length > 0 ? (
        <ul className="ticketFileList">
          {others.map((a) => (
            <li key={a.id}>
              <FileDownloadLink path={a.downloadPath} name={a.originalFilename} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
