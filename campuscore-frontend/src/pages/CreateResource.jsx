import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

export default function CreateResource() {
  const navigate = useNavigate()

  useEffect(() => {
    navigate('/admin/resources', {
      replace: true,
      state: { openCreateModal: true },
    })
  }, [navigate])

  return null
}
