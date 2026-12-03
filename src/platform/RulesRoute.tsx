// /games/:id/rules for any game, shows that game's own rules page

import { Navigate, useParams } from 'react-router'
import { useBundle } from './bundles'
import { Loading } from './HostPage'

export default function RulesRoute() {
  const { id } = useParams()
  const bundle = useBundle(id)
  if (bundle === 'missing') return <Navigate to="/" replace />
  if (!bundle) return <Loading />
  const { RulesPage } = bundle
  return <RulesPage />
}
