import { db, getConfig } from '../db'
import type { Exercicio, Sessao, Treino } from '../types'
import { uid } from './util'

export async function iniciarSessao(treino?: Treino) {
  const ativa = await db.sessoes.where('status').equals('ativa').first()
  if (ativa) return ativa.id
  const agora = Date.now()
  const s: Sessao = {
    id: uid(),
    inicio: agora,
    status: 'ativa',
    treinoId: treino?.id,
    nome: treino?.nome ?? 'Treino livre',
    itens: (treino?.itens ?? []).map(i => ({ ...i, feitas: [] })),
    idx: 0,
    fase: 'pronto',
    faseInicio: agora,
    descansoAlvo: 0,
    reps: 0,
  }
  await db.sessoes.put(s)
  return s.id
}

const salvar = (s: Sessao) => db.sessoes.put(s)

export const itemCompleto = (s: Sessao, i: number) => {
  const it = s.itens[i]
  return !!it && it.feitas.length >= it.series
}

function proximoIncompleto(s: Sessao, aPartirDe: number) {
  for (let k = 0; k < s.itens.length; k++) {
    const i = (aPartirDe + k) % s.itens.length
    if (!itemCompleto(s, i)) return i
  }
  return -1
}

export const todosCompletos = (s: Sessao) => s.itens.length > 0 && s.itens.every((_, i) => itemCompleto(s, i))

export async function iniciarSerie(s: Sessao) {
  if (s.fase === 'descanso') registrarDescanso(s)
  await salvar({ ...s, fase: 'execucao', faseInicio: Date.now(), reps: 0 })
}

function registrarDescanso(s: Sessao) {
  if (!s.ultima) return
  const [i, j] = s.ultima
  const serie = s.itens[i]?.feitas[j]
  if (serie) serie.descanso = Math.round((Date.now() - s.faseInicio) / 1000)
}

export async function terminarSerie(s: Sessao, ex: Exercicio | undefined, reps: number) {
  if (s.fase !== 'execucao') return
  const agora = Date.now()
  const it = s.itens[s.idx]
  if (!it) return
  const tempo = Math.round((agora - s.faseInicio) / 1000)
  const valor = ex?.tipo === 'tempo' ? tempo : reps > 0 ? reps : it.alvo
  it.feitas.push({ valor, tempo, ts: agora })
  const ultima: [number, number] = [s.idx, it.feitas.length - 1]
  let idx = s.idx
  if (it.feitas.length >= it.series) {
    const prox = proximoIncompleto(s, s.idx + 1)
    if (prox >= 0) idx = prox
  }
  const acabou = todosCompletos(s)
  await salvar({
    ...s,
    idx,
    ultima,
    reps: 0,
    fase: acabou ? 'pronto' : 'descanso',
    faseInicio: agora,
    descansoAlvo: it.descanso || (await getConfig()).descansoPadrao,
  })
}

export async function fimDescanso(s: Sessao) {
  if (s.fase !== 'descanso') return
  registrarDescanso(s)
  await salvar({ ...s, fase: 'pronto', faseInicio: Date.now() })
}

export async function ajustarDescanso(s: Sessao, delta: number) {
  await salvar({ ...s, descansoAlvo: Math.max(5, s.descansoAlvo + delta) })
}

/** guarda o contador de toques (para não perder se a página recarregar) */
export async function salvarReps(id: string, reps: number) {
  await db.sessoes.update(id, { reps })
}

export async function ajustarUltima(s: Sessao, valor: number) {
  if (!s.ultima) return
  const [i, j] = s.ultima
  const serie = s.itens[i]?.feitas[j]
  if (!serie) return
  serie.valor = Math.max(0, valor)
  await salvar({ ...s })
}

export async function irPara(s: Sessao, idx: number) {
  if (s.fase === 'execucao') return
  await salvar({ ...s, idx })
}

export async function adicionarItem(s: Sessao, ex: Exercicio) {
  const cfg = await getConfig()
  s.itens.push({ exId: ex.id, series: 3, alvo: ex.meta?.valor ?? (ex.tipo === 'tempo' ? 30 : 10), descanso: cfg.descansoPadrao, feitas: [] })
  await salvar({ ...s, idx: s.fase === 'execucao' ? s.idx : s.itens.length - 1 })
}

export async function mudarSeries(s: Sessao, idx: number, series: number) {
  const it = s.itens[idx]
  if (!it) return
  it.series = Math.max(it.feitas.length, Math.max(1, series))
  await salvar({ ...s })
}

export async function removerSerie(s: Sessao, i: number, j: number) {
  s.itens[i]?.feitas.splice(j, 1)
  await salvar({ ...s, ultima: undefined })
}

export async function encerrarSessao(s: Sessao) {
  if (s.fase === 'execucao') {
    // série em andamento é descartada
  } else if (s.fase === 'descanso') registrarDescanso(s)
  await salvar({ ...s, status: 'finalizada', fim: Date.now(), fase: 'pronto', itens: s.itens.filter(i => i.feitas.length > 0) })
}

export async function descartarSessao(s: Sessao) {
  await db.sessoes.delete(s.id)
}

export function duracaoSessao(s: Sessao) {
  return Math.round(((s.fim ?? Date.now()) - s.inicio) / 1000)
}
