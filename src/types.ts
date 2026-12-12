export type Trilha = 'empurrar' | 'puxar' | 'pernas' | 'core' | 'equilibrio' | 'mobilidade'
export type Nivel = 1 | 2 | 3
export type TipoEx = 'reps' | 'tempo'

export interface Exercicio {
  id: string
  nome: string
  trilha: Trilha
  nivel: Nivel
  tipo: TipoEx
  equip: string[]
  musculos: string
  passos: string[]
  erros: string[]
  /** ids dos exercícios que este prepara (próximos passos) */
  prepara: string[]
  /** meta para considerar o exercício dominado: X séries de Y reps/segundos */
  meta?: { series: number; valor: number }
  video?: string
  dica?: string
  custom?: boolean
}

export interface ItemTreino {
  exId: string
  series: number
  /** reps ou segundos, conforme o tipo do exercício */
  alvo: number
  /** descanso em segundos */
  descanso: number
}

export interface Treino {
  id: string
  nome: string
  itens: ItemTreino[]
  criado: number
  /** dias da semana em que ele entra no plano (0 = segunda … 6 = domingo); vazio = sem dia fixo */
  dias?: number[]
}

export interface Serie {
  /** reps feitas, ou segundos sustentados (exercício de tempo) */
  valor: number
  /** duração da série em segundos */
  tempo: number
  /** descanso feito depois dela, em segundos */
  descanso?: number
  ts: number
}

export interface ItemSessao extends ItemTreino {
  feitas: Serie[]
}

export type Fase = 'pronto' | 'execucao' | 'descanso'

export interface Sessao {
  id: string
  inicio: number
  fim?: number
  status: 'ativa' | 'finalizada'
  treinoId?: string
  nome: string
  itens: ItemSessao[]
  idx: number
  fase: Fase
  faseInicio: number
  descansoAlvo: number
  /** contador de toques da série em andamento */
  reps: number
  /** posição [item, série] da última série feita (para registrar o descanso / ajustar reps) */
  ultima?: [number, number]
  notas?: string
}

export interface Checkin {
  id: string
  data: string
  semana: number
  peso: number
  altura: number
  cintura?: number
  quadril?: number
  peito?: number
  braco?: number
  coxa?: number
  obs?: string
}

export type TipoFoto = 'frente' | 'lado' | 'costas'

export interface Foto {
  id: string
  checkinId: string
  tipo: TipoFoto
  blob: Blob
  data: string
}

export const NUTRI_KEYS = ['kcal', 'p', 'c', 'g', 'fib', 'sat', 'col', 'ca', 'mg', 'fe', 'na', 'k', 'zn', 'vc', 'va', 'b1', 'b6'] as const
export type NK = (typeof NUTRI_KEYS)[number]
export type Nutrientes = Record<NK, number>

export interface Alimento extends Nutrientes {
  id: string
  nome: string
  cat: string
  custom?: boolean
  porcao?: { nome: string; g: number }
}

export interface ItemRefeicao {
  alimentoId: string
  nome: string
  g: number
  /** nutrientes por 100 g (cópia no momento do registro) */
  n: Nutrientes
}

export interface EntradaDiario extends ItemRefeicao {
  id: string
  data: string
  refeicao: string
}

export interface Refeicao {
  id: string
  nome: string
  itens: ItemRefeicao[]
}

export interface Agua {
  data: string
  ml: number
}

export interface Config {
  inicio?: string
  nome?: string
  sexo: 'm' | 'f'
  nascimento?: string
  altura?: number
  atividade: number
  objetivo: 'perder' | 'manter' | 'ganhar'
  protKg: number
  gordKg: number
  metaKcal?: number
  equip: string[]
  descansoPadrao: number
  /** segundos entre os bipes de repetição (0 = sem bipe) */
  ritmo?: number
  voz: boolean
  falar: boolean
  aguaMeta: number
  ultimoBackup?: number
  /** desde quando o plano semanal atual vale (para contar as semanas até trocar de treino) */
  planoInicio?: string
  /** programa sugerido em uso (área Sugestões) */
  programa?: { id: string; nome: string; semanas: number }
}
