import { addDias, diffDias, hoje } from './util'
import type { Checkin } from '../types'

/** semana atual contando a partir do dia inicial (semana 0 = dia inicial) */
export function semanaAtual(inicio: string, data = hoje()) {
  return Math.max(0, Math.floor(diffDias(inicio, data) / 7))
}

/** informações do check-in semanal */
export function statusCheckin(inicio: string | undefined, checkins: Checkin[]) {
  if (!inicio) return { configurado: false as const }
  const semana = semanaAtual(inicio)
  const dataDaSemana = addDias(inicio, semana * 7)
  const feito = checkins.some(c => c.semana === semana)
  const proxima = addDias(inicio, (semana + 1) * 7)
  return {
    configurado: true as const,
    semana,
    dataDaSemana,
    pendente: !feito && diffDias(inicio, hoje()) >= 0,
    proxima,
    diasParaProxima: diffDias(hoje(), proxima),
  }
}
