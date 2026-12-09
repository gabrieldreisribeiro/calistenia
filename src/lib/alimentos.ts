import { useLiveQuery } from 'dexie-react-hooks'
import taco from '../data/taco.json'
import { db } from '../db'
import type { Alimento, Config, NK, Nutrientes } from '../types'
import { idade } from './util'

const zero = (): Nutrientes => ({ kcal: 0, p: 0, c: 0, g: 0, fib: 0, sat: 0, col: 0, ca: 0, mg: 0, fe: 0, na: 0, k: 0, zn: 0, vc: 0, va: 0, b1: 0, b6: 0 })
export const nutrientesZero = zero

const SUP = 'Suplementos (média — confira o rótulo)'
const EXTRAS: Alimento[] = [
  { ...zero(), id: 'x-whey', nome: 'Whey protein concentrado (média)', cat: SUP, kcal: 400, p: 75, c: 10, g: 7, sat: 4, col: 150, ca: 450, na: 200, k: 500, porcao: { nome: 'scoop', g: 30 } },
  { ...zero(), id: 'x-whey-iso', nome: 'Whey protein isolado (média)', cat: SUP, kcal: 370, p: 88, c: 3, g: 1, ca: 500, na: 200, k: 400, porcao: { nome: 'scoop', g: 30 } },
  { ...zero(), id: 'x-pasta-amendoim', nome: 'Pasta de amendoim integral (média)', cat: SUP, kcal: 590, p: 26, c: 18, g: 49, fib: 8, sat: 9, mg: 170, fe: 1.9, na: 10, k: 650, zn: 2.8, porcao: { nome: 'colher de sopa', g: 15 } },
  { ...zero(), id: 'x-creatina', nome: 'Creatina monohidratada', cat: SUP, porcao: { nome: 'dose', g: 3 } },
  { ...zero(), id: 'x-albumina', nome: 'Albumina (clara de ovo em pó, média)', cat: SUP, kcal: 370, p: 82, c: 5, g: 0.5, na: 1200, k: 1000, porcao: { nome: 'colher de sopa', g: 10 } },
]

export const ALIMENTOS_BASE: Alimento[] = [...(taco as Alimento[]), ...EXTRAS]

export function useAlimentos(): Alimento[] {
  const meus = useLiveQuery(() => db.alimentos.toArray(), []) ?? []
  return [...meus, ...ALIMENTOS_BASE]
}

export const NUTRI_INFO: Record<NK, { nome: string; un: string; macro?: boolean }> = {
  kcal: { nome: 'Calorias', un: 'kcal', macro: true },
  p: { nome: 'Proteína', un: 'g', macro: true },
  c: { nome: 'Carboidrato', un: 'g', macro: true },
  g: { nome: 'Gordura', un: 'g', macro: true },
  fib: { nome: 'Fibra', un: 'g' },
  sat: { nome: 'Gordura saturada', un: 'g' },
  col: { nome: 'Colesterol', un: 'mg' },
  ca: { nome: 'Cálcio', un: 'mg' },
  mg: { nome: 'Magnésio', un: 'mg' },
  fe: { nome: 'Ferro', un: 'mg' },
  na: { nome: 'Sódio', un: 'mg' },
  k: { nome: 'Potássio', un: 'mg' },
  zn: { nome: 'Zinco', un: 'mg' },
  vc: { nome: 'Vitamina C', un: 'mg' },
  va: { nome: 'Vitamina A (RAE)', un: 'µg' },
  b1: { nome: 'Vitamina B1 (tiamina)', un: 'mg' },
  b6: { nome: 'Vitamina B6', un: 'mg' },
}

export const MICROS: NK[] = ['fib', 'ca', 'mg', 'fe', 'k', 'zn', 'vc', 'va', 'b1', 'b6', 'na', 'sat', 'col']
/** nutrientes que são LIMITE (quanto menos, melhor), não meta */
export const LIMITES: NK[] = ['na', 'sat', 'col']

/** referências diárias para adultos (DRI/IOM), aproximadas */
export function referenciasMicros(cfg: Config, kcal: number): Partial<Record<NK, number>> {
  const m = cfg.sexo === 'm'
  return {
    fib: m ? 38 : 25,
    ca: 1000,
    mg: m ? 400 : 310,
    fe: m ? 8 : 18,
    k: m ? 3400 : 2600,
    zn: m ? 11 : 8,
    vc: m ? 90 : 75,
    va: m ? 900 : 700,
    b1: m ? 1.2 : 1.1,
    b6: 1.3,
    na: 2000,
    sat: Math.round((kcal * 0.1) / 9),
    col: 300,
  }
}

export interface Metas {
  tmb: number
  tdee: number
  kcal: number
  p: number
  g: number
  c: number
  completo: boolean
}

/** Mifflin-St Jeor + fator de atividade + objetivo */
export function calcularMetas(cfg: Config, peso?: number): Metas {
  const alt = cfg.altura
  const id = idade(cfg.nascimento)
  if (!peso || !alt || id === undefined) {
    const kcal = cfg.metaKcal ?? 2200
    return { tmb: 0, tdee: 0, kcal, p: 130, g: 70, c: Math.round((kcal - 130 * 4 - 70 * 9) / 4), completo: false }
  }
  const tmb = 10 * peso + 6.25 * alt - 5 * id + (cfg.sexo === 'm' ? 5 : -161)
  const tdee = tmb * cfg.atividade
  const ajuste = cfg.objetivo === 'perder' ? -450 : cfg.objetivo === 'ganhar' ? 300 : 0
  const kcal = Math.round(cfg.metaKcal ?? tdee + ajuste)
  const p = Math.round(peso * cfg.protKg)
  const g = Math.round(peso * cfg.gordKg)
  const c = Math.max(0, Math.round((kcal - p * 4 - g * 9) / 4))
  return { tmb: Math.round(tmb), tdee: Math.round(tdee), kcal, p, g, c, completo: true }
}

export function somar(itens: { g: number; n: Nutrientes }[]): Nutrientes {
  const t = zero()
  for (const it of itens) {
    const f = it.g / 100
    for (const k of Object.keys(t) as NK[]) t[k] += (it.n[k] || 0) * f
  }
  return t
}

export function nutrientesDe(a: Alimento): Nutrientes {
  const n = zero()
  for (const k of Object.keys(n) as NK[]) n[k] = a[k] || 0
  return n
}

export const REFEICOES_DIA = ['Café da manhã', 'Lanche da manhã', 'Almoço', 'Lanche da tarde', 'Jantar', 'Ceia']

export const ATIVIDADES = [
  { v: 1.2, nome: 'Sedentário (pouco ou nenhum exercício)' },
  { v: 1.375, nome: 'Leve (1–3 treinos/semana)' },
  { v: 1.55, nome: 'Moderado (3–5 treinos/semana)' },
  { v: 1.725, nome: 'Intenso (6–7 treinos/semana)' },
  { v: 1.9, nome: 'Muito intenso (treino + trabalho físico)' },
]
