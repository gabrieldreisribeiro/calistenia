import { disponivel } from '../data/exercicios'
import type { Exercicio, Trilha } from '../types'
import { preRequisitos, type Progresso } from './exercicios'

export const TRILHAS_PRINCIPAIS: Trilha[] = ['empurrar', 'puxar', 'pernas', 'core']

/** fase da trilha = maior nível dominado (0 = ainda começando) */
export function faseTrilha(t: Trilha, lista: Exercicio[], prog: Map<string, Progresso>) {
  return lista.filter(e => e.trilha === t && prog.get(e.id)?.dominado).reduce((m, e) => Math.max(m, e.nivel), 0)
}

export function faseGeral(lista: Exercicio[], prog: Map<string, Progresso>) {
  const fases = TRILHAS_PRINCIPAIS.map(t => faseTrilha(t, lista, prog)).sort((a, b) => a - b)
  const med = fases[1] // conservador: segunda menor
  return med >= 3 ? 'Avançado' : med >= 2 ? 'Intermediário' : 'Iniciante'
}

/** próximos objetivos: não dominados cujos pré-requisitos já foram dominados */
export function proximosObjetivos(lista: Exercicio[], prog: Map<string, Progresso>, equip: string[]) {
  return lista.filter(e => {
    if (prog.get(e.id)?.dominado || !disponivel(e, equip) || e.trilha === 'mobilidade') return false
    // se você já domina algo que vem DEPOIS dele, ele é fácil demais
    if (e.prepara.some(id => prog.get(id)?.dominado)) return false
    const pre = preRequisitos(e.id, lista)
    if (!pre.length) return e.nivel === 1
    return pre.some(p => prog.get(p.id)?.dominado)
  })
}
