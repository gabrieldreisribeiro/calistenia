import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { db, useConfig } from '../db'
import { agendarLembretesCheckin, ehApp } from '../lib/nativo'

/** no app Android: mantém agendadas as notificações do check-in semanal */
export function Lembretes() {
  const cfg = useConfig()
  const semanas = useLiveQuery(async () => (await db.checkins.toArray()).map(c => c.semana).join(','), [])
  useEffect(() => {
    if (ehApp() && semanas !== undefined) agendarLembretesCheckin()
  }, [cfg.inicio, semanas])
  return null
}
