import { programaPorId, type Programa } from '../data/programas'
import { db, salvarConfig } from '../db'
import { hoje, uid } from './util'

/**
 * Transforma o programa em treinos seus: cria A, B, C… com os dias da semana e começa a contar as semanas.
 * Os treinos que você já tinha continuam na lista, só saem do plano da semana (ficam sem dia fixo).
 */
export async function usarPrograma(p: Programa) {
  const agora = Date.now()
  await db.transaction('rw', db.treinos, async () => {
    const atuais = await db.treinos.toArray()
    for (const t of atuais) if (t.dias?.length) await db.treinos.update(t.id, { dias: [] })
    await db.treinos.bulkAdd(
      p.treinos.map((t, i) => ({ id: uid(), nome: `${t.letra} · ${t.nome}`, itens: t.itens.map(x => ({ ...x })), dias: t.dias, criado: agora + i })),
    )
  })
  await salvarConfig({ planoInicio: hoje(), programa: { id: p.id, nome: p.nome, semanas: p.semanas } })
}

/** situação do programa atual: semana X de Y e se já é hora de trocar */
export function statusPrograma(cfg: { programa?: { id: string; nome: string; semanas: number } }, semanaAtual: number) {
  if (!cfg.programa || semanaAtual <= 0) return undefined
  const prog = programaPorId(cfg.programa.id)
  const trocar = semanaAtual > cfg.programa.semanas
  return { ...cfg.programa, semanaAtual, trocar, proximo: programaPorId(prog?.proximo) }
}
