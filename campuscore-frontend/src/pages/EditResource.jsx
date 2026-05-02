import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

export default function EditResource() {
  const navigate = useNavigate()
  const { id } = useParams()

  useEffect(() => {
    navigate('/admin/resources', {
      replace: true,
      state: { openEditModalId: id },
    })
  }, [id, navigate])

  return null
}
