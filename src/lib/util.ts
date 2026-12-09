export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

/** data local no formato AAAA-MM-DD */
export function dataISO(d: Date = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dd}`
}

export const hoje = () => dataISO()

export function parseData(s: string) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDias(s: string, n: number) {
  const d = parseData(s)
  d.setDate(d.getDate() + n)
  return dataISO(d)
}

export function diffDias(a: string, b: string) {
  return Math.round((parseData(b).getTime() - parseData(a).getTime()) / 86400000)
}

export function fmtData(s: string, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short' }) {
  return parseData(s).toLocaleDateString('pt-BR', opts)
}

/** 125 -> "2:05" ; 3725 -> "1:02:05" */
export function relogio(seg: number) {
  seg = Math.max(0, Math.floor(seg))
  const h = Math.floor(seg / 3600)
  const m = Math.floor((seg % 3600) / 60)
  const s = seg % 60
  const mm = h ? String(m).padStart(2, '0') : String(m)
  return (h ? h + ':' : '') + mm + ':' + String(s).padStart(2, '0')
}

/** 3725 -> "1h 02min" */
export function duracao(seg: number) {
  const h = Math.floor(seg / 3600)
  const m = Math.round((seg % 3600) / 60)
  if (!h) return `${m} min`
  return `${h}h ${String(m).padStart(2, '0')}min`
}

export function imc(peso: number, alturaCm: number) {
  const a = alturaCm / 100
  return a > 0 ? peso / (a * a) : 0
}

export function imcCategoria(v: number): { nome: string; cor: string } {
  if (v < 18.5) return { nome: 'Abaixo do peso', cor: 'var(--amarelo)' }
  if (v < 25) return { nome: 'Peso normal', cor: 'var(--verde)' }
  if (v < 30) return { nome: 'Sobrepeso', cor: 'var(--amarelo)' }
  if (v < 35) return { nome: 'Obesidade grau I', cor: 'var(--laranja)' }
  if (v < 40) return { nome: 'Obesidade grau II', cor: 'var(--vermelho)' }
  return { nome: 'Obesidade grau III', cor: 'var(--vermelho)' }
}

export function idade(nascimento?: string) {
  if (!nascimento) return undefined
  const n = parseData(nascimento)
  const h = new Date()
  let i = h.getFullYear() - n.getFullYear()
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) i--
  return i
}

/** minúsculas, sem acentos */
export function norm(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export const r1 = (n: number) => Math.round(n * 10) / 10
export const r0 = (n: number) => Math.round(n)

/** reduz a foto para no máximo `max` px e converte em JPEG */
export async function comprimirImagem(file: File, max = 1280, qualidade = 0.82): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const esc = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * esc)
  const h = Math.round(bmp.height * esc)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  return new Promise((res, rej) => canvas.toBlob(b => (b ? res(b) : rej(new Error('falha ao converter imagem'))), 'image/jpeg', qualidade))
}

export function inicioSemana(d = new Date()) {
  const x = new Date(d)
  const dia = (x.getDay() + 6) % 7 // segunda = 0
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - dia)
  return x
}
