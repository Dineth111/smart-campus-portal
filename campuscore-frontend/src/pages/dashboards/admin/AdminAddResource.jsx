import { useState } from 'react'

export default function AdminAddResource() {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [message, setMessage] = useState(null)

  function onSubmit(e) {
    e.preventDefault()
    setMessage('Resource saved locally (backend endpoint not implemented yet).')
    setTitle('')
    setDescription('')
  }

  return (
    <div className="page">
      <header className="pageHeader">
        <h1 className="pageTitle">Add resource</h1>
        <p className="pageSub">Create a resource entry (UI ready; backend can be added next).</p>
      </header>

      <section className="card">
        <form className="formGrid" onSubmit={onSubmit}>
          <label className="field">
            <span className="label">Title</span>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>

          <label className="field">
            <span className="label">Description</span>
            <textarea
              className="input"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional"
            />
          </label>

          {message ? <div className="success">{message}</div> : null}

          <div className="formActions">
            <button className="btn btnPrimary" type="submit">
              Save
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
