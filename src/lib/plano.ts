// Plano semanal: cada treino pode ter dias fixos da semana. O plano se repete toda semana
// até você trocar os treinos (em geral a cada 6–8 semanas, quando o corpo se acostuma).
import type { Sessao, Treino } from '../types'
import { dataISO, parseData } from './util'
import { duracaoSessao } from './sessao'

export const DIAS_CURTO = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export const DIAS_LETRA = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
export const DIAS_NOME = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']

/** 0 = segunda … 6 = domingo */
export function diaSemana(d = new Date()) {
  return (d.getDay() + 6) % 7
}

export function treinosDoDia(treinos: Treino[], dia: number) {
  return treinos.filter(t => t.dias?.includes(dia))
}

export function temPlano(treinos: Treino[]) {
  return treinos.some(t => t.dias?.length)
}

/** "A" de "A · Empurrar"; senão a primeira letra */
export function sigla(t: Treino) {
  const m = t.nome.match(/^\s*([A-Z0-9]{1,2})\s*[·\-–—:.]/i)
  return (m ? m[1] : t.nome.trim()[0] ?? '?').toUpperCase()
}

/** semana atual do plano (1, 2, 3…) */
export function semanaDoPlano(inicio?: string) {
  if (!inicio) return 0
  const dias = Math.floor((Date.now() - parseData(inicio).getTime()) / 86400000)
  return dias < 0 ? 0 : Math.floor(dias / 7) + 1
}

/** sessões feitas hoje de um treino */
export function feitoHoje(t: Treino, sessoes: Sessao[]) {
  const h = dataISO(new Date())
  return sessoes.some(s => s.treinoId === t.id && dataISO(new Date(s.inicio)) === h)
}

/**
 * tempo médio real do treino (sessões finalizadas dele); sem histórico, estima:
 * ~3 s por repetição (ou o tempo alvo) + descanso entre as séries.
 */
export function tempoTreino(t: Treino, sessoes: Sessao[]): { seg: number; real: boolean; vezes: number } {
  const feitas = sessoes
    .filter(s => s.treinoId === t.id && s.fim)
    .map(duracaoSessao)
    .filter(seg => seg > 120 && seg < 4 * 3600) // ignora treinos abertos por engano
  if (feitas.length) return { seg: feitas.reduce((a, b) => a + b, 0) / feitas.length, real: true, vezes: feitas.length }
  const seg = t.itens.reduce((a, i) => a + i.series * (i.alvo <= 15 ? i.alvo * 3 : i.alvo) + Math.max(0, i.series - 1) * i.descanso + 30, 0)
  return { seg, real: false, vezes: 0 }
}

export function minutos(seg: number) {
  const m = Math.max(1, Math.round(seg / 60))
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`
}
