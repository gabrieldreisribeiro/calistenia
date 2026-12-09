import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { EXERCICIOS_PADRAO, metaDe } from '../data/exercicios'
import type { Exercicio, Sessao } from '../types'

const PADRAO_IDS = new Set(EXERCICIOS_PADRAO.map(e => e.id))
export const ehPadrao = (id: string) => PADRAO_IDS.has(id)

/** exercícios pré-cadastrados + os seus (os seus substituem um padrão de mesmo id) */
export function useExercicios(): Exercicio[] {
  const meus = useLiveQuery(() => db.exercicios.toArray(), []) ?? []
  const porId = new Map<string, Exercicio>()
  for (const e of EXERCICIOS_PADRAO) porId.set(e.id, e)
  for (const e of meus) porId.set(e.id, e)
  return [...porId.values()]
}

export function useMapaExercicios() {
  const lista = useExercicios()
  return new Map(lista.map(e => [e.id, e]))
}

export interface Progresso {
  dominado: boolean
  /** melhor série (reps ou segundos) */
  melhor: number
  totalSeries: number
  totalReps: number
  ultima?: number
  historico: { data: number; melhor: number; volume: number }[]
}

export function calcularProgresso(sessoes: Sessao[], mapa: Map<string, Exercicio>) {
  const res = new Map<string, Progresso>()
  const ordenadas = [...sessoes].sort((a, b) => a.inicio - b.inicio)
  for (const s of ordenadas) {
    for (const it of s.itens) {
      if (!it.feitas.length) continue
      const ex = mapa.get(it.exId)
      const p = res.get(it.exId) ?? { dominado: false, melhor: 0, totalSeries: 0, totalReps: 0, historico: [] }
      const melhorSessao = Math.max(...it.feitas.map(f => f.valor))
      const volume = it.feitas.reduce((a, f) => a + f.valor, 0)
      p.melhor = Math.max(p.melhor, melhorSessao)
      p.totalSeries += it.feitas.length
      p.totalReps += volume
      p.ultima = s.inicio
      p.historico.push({ data: s.inicio, melhor: melhorSessao, volume })
      if (ex) {
        const meta = metaDe(ex)
        const ok = it.feitas.filter(f => f.valor >= meta.valor).length
        if (ok >= meta.series) p.dominado = true
      }
      res.set(it.exId, p)
    }
  }
  return res
}

/** exercícios que você marcou manualmente como "já domino" */
export function useDominadosManuais(): string[] {
  const row = useLiveQuery(() => db.kv.get('dominados'), [])
  return (row?.valor as string[] | undefined) ?? []
}

/** marca (ou desmarca) como dominado; ao marcar, marca também toda a cadeia de pré-requisitos */
export async function marcarDominado(id: string, lista: Exercicio[], marcar: boolean) {
  const atual = new Set(((await db.kv.get('dominados'))?.valor as string[] | undefined) ?? [])
  if (!marcar) atual.delete(id)
  else {
    const pilha = [id]
    while (pilha.length) {
      const x = pilha.pop()!
      if (atual.has(x) && x !== id) continue
      atual.add(x)
      pilha.push(...preRequisitos(x, lista).map(e => e.id))
    }
  }
  await db.kv.put({ chave: 'dominados', valor: [...atual] })
}

export function useProgresso() {
  const mapa = useMapaExercicios()
  const sessoes = useLiveQuery(() => db.sessoes.where('status').equals('finalizada').toArray(), []) ?? []
  const manuais = useDominadosManuais()
  const progresso = calcularProgresso(sessoes, mapa)
  for (const id of manuais) {
    const p = progresso.get(id)
    if (p) p.dominado = true
    else progresso.set(id, { dominado: true, melhor: 0, totalSeries: 0, totalReps: 0, historico: [] })
  }
  return { progresso, mapa, sessoes, manuais }
}

/** exercícios que levam a este (inverso de "prepara") */
export function preRequisitos(id: string, lista: Exercicio[]) {
  return lista.filter(e => e.prepara.includes(id))
}
