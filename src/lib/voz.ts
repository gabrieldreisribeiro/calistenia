import { TextToSpeech } from '@capacitor-community/text-to-speech'
import { ehApp, escutarNativo } from './nativo'
import { norm } from './util'

/* ---------- Fala (o app falando com você) ---------- */
/** enquanto o app fala, o microfone ignora o que ouve (para não obedecer a si mesmo) */
let falandoAte = 0
export const appFalando = () => Date.now() < falandoAte

export function falar(texto: string) {
  falandoAte = Date.now() + 1200 + texto.length * 70
  if (ehApp()) {
    TextToSpeech.speak({ text: texto, lang: 'pt-BR', rate: 1.0, category: 'playback' }).catch(() => {})
    return
  }
  if (!('speechSynthesis' in window)) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(texto)
  u.lang = 'pt-BR'
  u.rate = 1.05
  const voz = window.speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith('pt'))
  if (voz) u.voice = voz
  window.speechSynthesis.speak(u)
}

/* ---------- Bipe + vibração ---------- */
let ctx: AudioContext | null = null
export function bipe(vezes = 1, freq = 880) {
  try {
    ctx ??= new AudioContext()
    const c = ctx
    for (let i = 0; i < vezes; i++) {
      const o = c.createOscillator()
      const g = c.createGain()
      o.frequency.value = freq
      o.connect(g)
      g.connect(c.destination)
      const t = c.currentTime + i * 0.25
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
      o.start(t)
      o.stop(t + 0.2)
    }
  } catch {
    /* sem áudio */
  }
  navigator.vibrate?.(vezes > 1 ? [200, 100, 200] : 200)
}

/* ---------- Reconhecimento de voz (comandos) ---------- */
export type Comando =
  | { tipo: 'iniciar' }
  | { tipo: 'parar' }
  | { tipo: 'pular' }
  | { tipo: 'encerrar' }
  | { tipo: 'reps'; n: number }
  | { tipo: 'mais' }

const NUMEROS: Record<string, number> = {
  zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10,
  onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18,
  dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60,
}

function extrairNumero(t: string): number | undefined {
  const d = t.match(/\d+/)
  if (d) return parseInt(d[0], 10)
  const palavras = t.split(/\s+/)
  let total = 0
  let achou = false
  for (const p of palavras) {
    if (p in NUMEROS) {
      total += NUMEROS[p]
      achou = true
    }
  }
  return achou ? total : undefined
}

export function interpretar(textoBruto: string): Comando | undefined {
  const t = norm(textoBruto).trim()
  if (/(encerrar|finalizar|terminar) (o )?treino/.test(t)) return { tipo: 'encerrar' }
  if (/\b(pular|pula|proximo|proxima|chega de descanso)\b/.test(t)) return { tipo: 'pular' }
  if (/\b(fiz|foram|repeticoes|reps|total)\b/.test(t)) {
    const n = extrairNumero(t)
    if (n !== undefined) return { tipo: 'reps', n }
  }
  if (/\b(parar|para|pare|terminei|acabei|pronto|fim|stop)\b/.test(t)) return { tipo: 'parar' }
  if (/\b(iniciar|inicia|inicie|comecar|comeca|comece|vai|bora|valendo|start|go)\b/.test(t)) return { tipo: 'iniciar' }
  if (/\b(mais um|mais uma|conta|contar)\b/.test(t)) return { tipo: 'mais' }
  const n = extrairNumero(t)
  if (n !== undefined && t.split(/\s+/).length <= 2) return { tipo: 'reps', n }
  return undefined
}

type SR = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

export function vozSuportada() {
  if (ehApp()) return true
  const w = window as unknown as Record<string, unknown>
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition)
}

/** escuta continuamente e chama `aoComando`. Retorna função para parar. */
export function escutar(aoComando: (c: Comando, texto: string) => void, aoTexto?: (t: string) => void, aoErro?: (e: string) => void) {
  if (ehApp()) {
    // reage já no resultado PARCIAL (no meio da fala) para comandos de uma palavra;
    // "fiz 12" espera o final, para não pegar "fiz 1" antes do "2"
    let fraseDisparada = -1
    return escutarNativo((texto, final, frase) => {
      // frase que pegou a voz do próprio app (ex.: "Anotado: 12") é descartada inteira,
      // senão o resultado final dela chega depois da fala e vira comando
      if (appFalando()) { fraseDisparada = frase; return }
      aoTexto?.(texto)
      if (frase === fraseDisparada) return
      const c = interpretar(texto)
      if (!c) return
      if (!final && c.tipo === 'reps') return
      fraseDisparada = frase
      aoComando(c, texto)
    }, aoErro)
  }
  const w = window as unknown as Record<string, new () => SR>
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition
  if (!Ctor) {
    aoErro?.('Seu navegador não suporta comandos de voz. Use o Chrome no Android.')
    return () => {}
  }
  let ativo = true
  let rec: SR | null = null
  const iniciar = () => {
    if (!ativo) return
    rec = new Ctor()
    rec.lang = 'pt-BR'
    rec.continuous = true
    rec.interimResults = false
    rec.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (!r.isFinal) continue
        const texto = r[0].transcript
        if (appFalando()) continue
        aoTexto?.(texto)
        const c = interpretar(texto)
        if (c) aoComando(c, texto)
      }
    }
    rec.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        ativo = false
        aoErro?.('Permissão do microfone negada.')
      }
    }
    rec.onend = () => {
      if (ativo) setTimeout(iniciar, 300)
    }
    try {
      rec.start()
    } catch {
      /* já iniciado */
    }
  }
  iniciar()
  return () => {
    ativo = false
    rec?.abort()
  }
}
