import Dexie, { type EntityTable } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Agua, Alimento, Checkin, Config, EntradaDiario, Exercicio, Foto, Refeicao, Sessao, Treino } from './types'

interface KV {
  chave: string
  valor: unknown
}

export const db = new Dexie('calistenia') as Dexie & {
  exercicios: EntityTable<Exercicio, 'id'>
  treinos: EntityTable<Treino, 'id'>
  sessoes: EntityTable<Sessao, 'id'>
  checkins: EntityTable<Checkin, 'id'>
  fotos: EntityTable<Foto, 'id'>
  alimentos: EntityTable<Alimento, 'id'>
  refeicoes: EntityTable<Refeicao, 'id'>
  diario: EntityTable<EntradaDiario, 'id'>
  agua: EntityTable<Agua, 'data'>
  kv: EntityTable<KV, 'chave'>
}

db.version(1).stores({
  exercicios: 'id',
  treinos: 'id, criado',
  sessoes: 'id, inicio, status',
  checkins: 'id, data, semana',
  fotos: 'id, checkinId',
  alimentos: 'id, nome',
  refeicoes: 'id',
  diario: 'id, data',
  agua: 'data',
  kv: 'chave',
})

export const CONFIG_PADRAO: Config = {
  sexo: 'm',
  atividade: 1.55,
  objetivo: 'manter',
  protKg: 1.8,
  gordKg: 0.9,
  equip: ['halteres', 'cadeira', 'mesa', 'toalha', 'parede', 'sofa'],
  descansoPadrao: 90,
  ritmo: 3,
  voz: false,
  falar: true,
  aguaMeta: 3000,
}

export async function getConfig(): Promise<Config> {
  const row = await db.kv.get('config')
  return { ...CONFIG_PADRAO, ...((row?.valor as Partial<Config>) ?? {}) }
}

export async function salvarConfig(parcial: Partial<Config>) {
  const atual = await getConfig()
  await db.kv.put({ chave: 'config', valor: { ...atual, ...parcial } })
}

export function useConfig(): Config {
  const row = useLiveQuery(() => db.kv.get('config'), [])
  return { ...CONFIG_PADRAO, ...((row?.valor as Partial<Config>) ?? {}) }
}

export function usePesoAtual() {
  return useLiveQuery(async () => (await db.checkins.orderBy('data').last())?.peso, [])
}

export function useSessaoAtiva() {
  return useLiveQuery(() => db.sessoes.where('status').equals('ativa').first(), [])
}
