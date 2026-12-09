import type { Treino } from '../types'

const t = (exId: string, series: number, alvo: number, descanso = 90) => ({ exId, series, alvo, descanso })

/** treinos iniciais para casa (sem barra, com halteres). Você pode editar ou apagar. */
export const TREINOS_PADRAO: Treino[] = [
  {
    id: 'padrao-a', nome: 'A · Empurrar + Pernas (casa)', criado: 1,
    itens: [
      t('punhos', 1, 10, 30),
      t('flexao', 4, 15),
      t('pike-pushup', 3, 8),
      t('mergulho-banco', 3, 12),
      t('agachamento', 3, 20),
      t('afundo', 3, 10),
      t('prancha', 3, 45, 60),
    ],
  },
  {
    id: 'padrao-b', nome: 'B · Puxar + Core (casa, sem barra)', criado: 2,
    itens: [
      t('circulos-ombro', 1, 10, 30),
      t('remada-mesa', 4, 10),
      t('remada-unilateral', 3, 12),
      t('isometria-toalha', 4, 15, 45),
      t('rosca-martelo', 3, 12, 60),
      t('hollow', 3, 30, 60),
      t('elevacao-pernas', 3, 12, 60),
      t('superman', 3, 12, 60),
    ],
  },
  {
    id: 'padrao-c', nome: 'C · Corpo todo + Halteres', criado: 3,
    itens: [
      t('polichinelo', 1, 40, 30),
      t('flexao-diamante', 3, 10),
      t('remada-curvada', 3, 12),
      t('agachamento-bulgaro', 3, 10),
      t('stiff', 3, 12),
      t('desenvolvimento-halter', 3, 12),
      t('prancha-lateral', 2, 30, 45),
    ],
  },
]
