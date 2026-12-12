import type { ItemTreino } from '../types'

const t = (exId: string, series: number, alvo: number, descanso = 90): ItemTreino => ({ exId, series, alvo, descanso })

export interface TreinoSugerido {
  /** "A", "B", "C"… */
  letra: string
  nome: string
  /** dias da semana: 0 = segunda … 6 = domingo */
  dias: number[]
  itens: ItemTreino[]
}

export interface Programa {
  id: string
  nome: string
  nivel: 'Iniciante' | 'Intermediário'
  /** quantas semanas repetir antes de trocar (o corpo leva ~4 semanas para se adaptar) */
  semanas: number
  vezes: number
  resumo: string
  porque: string
  /** programa recomendado depois deste */
  proximo?: string
  treinos: TreinoSugerido[]
}

const SEG = 0, TER = 1, QUA = 2, QUI = 3, SEX = 4, SAB = 5

/* blocos reaproveitados */
const A2 = [t('punhos', 1, 10, 30), t('flexao-diamante', 4, 8), t('pike-elevado', 3, 8), t('flexao-declinada', 3, 10), t('mergulho-banco', 3, 15), t('desenvolvimento-halter', 3, 10), t('prancha-rkc', 3, 20, 60)]
const B2 = [t('goblet', 4, 12), t('agachamento-bulgaro', 3, 10), t('stiff', 3, 12), t('ponte-unilateral', 3, 12, 60), t('panturrilha-unilateral', 3, 15, 60), t('hollow', 3, 30, 60), t('mountain-climber', 3, 30, 45)]
const C2 = [t('circulos-ombro', 1, 10, 30), t('remada-mesa-pes', 4, 8), t('isometria-toalha', 5, 15, 45), t('remada-curvada', 3, 12), t('pullover-halter', 3, 12), t('ytw', 3, 8, 60), t('rosca-direta', 3, 10, 60), t('arch-hold', 3, 30, 45)]

export const PROGRAMAS: Programa[] = [
  {
    id: 'ini-abc-1',
    nome: 'Mês 1 · Adaptação ABC',
    nivel: 'Iniciante',
    semanas: 4,
    vezes: 3,
    resumo: 'Seg A · Qua B · Sex C, sempre com um dia de descanso entre os treinos.',
    porque: 'Cada treino foca uma parte do corpo, e ela descansa até a próxima vez. Repetindo os mesmos 3 treinos por 4 semanas, você aprende os movimentos e vê a carga subir semana a semana.',
    proximo: 'ini-abc-2',
    treinos: [
      { letra: 'A', nome: 'Empurrar + Core', dias: [SEG], itens: [t('punhos', 1, 10, 30), t('flexao', 4, 12), t('pike-pushup', 3, 8), t('mergulho-banco', 3, 10), t('flexao-aberta', 2, 10), t('prancha', 3, 30, 60), t('dead-bug', 3, 10, 45)] },
      { letra: 'B', nome: 'Pernas + Core', dias: [QUA], itens: [t('agachamento', 3, 15), t('afundo', 3, 10), t('ponte-gluteo', 3, 15, 60), t('panturrilha', 3, 20, 60), t('cadeira-isometrica', 2, 40, 60), t('hollow', 3, 20, 60)] },
      { letra: 'C', nome: 'Puxar + Braços (sem barra)', dias: [SEX], itens: [t('circulos-ombro', 1, 10, 30), t('remada-mesa', 4, 8), t('remada-toalha', 3, 10), t('remada-unilateral', 3, 12), t('crucifixo-inverso', 3, 12, 60), t('rosca-martelo', 3, 12, 60), t('superman', 3, 12, 45)] },
    ],
  },
  {
    id: 'ini-ab',
    nome: 'Pouco tempo · Corpo todo AB',
    nivel: 'Iniciante',
    semanas: 4,
    vezes: 3,
    resumo: 'Seg A · Qua B · Sex A (na semana seguinte, comece pelo B).',
    porque: 'Dois treinos curtos que trabalham o corpo todo. Bom para quando a semana está corrida: mesmo treinando só 2 ou 3 vezes, nenhum músculo fica parado.',
    proximo: 'ini-abc-1',
    treinos: [
      { letra: 'A', nome: 'Corpo todo 1', dias: [SEG, SEX], itens: [t('flexao', 3, 12), t('remada-mesa', 3, 10), t('agachamento', 3, 15), t('prancha', 3, 30, 60), t('rosca-martelo', 2, 12, 60)] },
      { letra: 'B', nome: 'Corpo todo 2', dias: [QUA], itens: [t('pike-pushup', 3, 8), t('remada-unilateral', 3, 12), t('afundo', 3, 10), t('ponte-gluteo', 3, 15, 60), t('hollow', 3, 20, 60)] },
    ],
  },
  {
    id: 'ini-abc-2',
    nome: 'Mês 2 · Força ABC',
    nivel: 'Iniciante',
    semanas: 4,
    vezes: 3,
    resumo: 'Seg A · Qua B · Sex C, com versões mais difíceis e halteres.',
    porque: 'Mesma divisão do mês 1, que você já conhece, mas com exercícios um nível acima (diamante, búlgaro, remada com os pés elevados). É a hora de ganhar força de verdade.',
    proximo: 'int-abcabc',
    treinos: [
      { letra: 'A', nome: 'Empurrar forte', dias: [SEG], itens: A2 },
      { letra: 'B', nome: 'Pernas forte', dias: [QUA], itens: B2 },
      { letra: 'C', nome: 'Puxar forte (sem barra)', dias: [SEX], itens: C2 },
    ],
  },
  {
    id: 'int-abcabc',
    nome: 'Mês 3 · ABCABC',
    nivel: 'Intermediário',
    semanas: 5,
    vezes: 6,
    resumo: 'Seg A · Ter B · Qua C · Qui A · Sex B · Sáb C · Dom descanso.',
    porque: 'Cada parte do corpo treina 2 vezes por semana, o que acelera a evolução. Só comece quando os treinos do mês 2 estiverem confortáveis. Se cansar demais, volte para 3x.',
    proximo: 'ini-abc-2',
    treinos: [
      { letra: 'A', nome: 'Empurrar', dias: [SEG, QUI], itens: A2 },
      { letra: 'B', nome: 'Pernas', dias: [TER, SEX], itens: B2 },
      { letra: 'C', nome: 'Puxar (sem barra)', dias: [QUA, SAB], itens: C2 },
    ],
  },
]

export const programaPorId = (id?: string) => PROGRAMAS.find(p => p.id === id)
