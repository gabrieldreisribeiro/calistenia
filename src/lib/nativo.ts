/**
 * Recursos do app Android (Capacitor). No navegador, tudo aqui vira "não faz nada"
 * e o app continua usando as APIs da web.
 */
import { Capacitor } from '@capacitor/core'
import { KeepAwake } from '@capacitor-community/keep-awake'
import { SpeechRecognition } from '@capacitor-community/speech-recognition'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { LocalNotifications } from '@capacitor/local-notifications'
import { Share } from '@capacitor/share'
import { db, getConfig } from '../db'
import { semanaAtual } from './checkin'
import { addDias, hoje, parseData } from './util'

export const ehApp = () => Capacitor.isNativePlatform()

/* ---------------- Tela sempre ligada ---------------- */
export async function manterTelaLigada(ligar: boolean) {
  if (!ehApp()) return false
  try {
    if (ligar) await KeepAwake.keepAwake()
    else await KeepAwake.allowSleep()
  } catch { /* ignora */ }
  return true
}

/* ---------------- Notificações ---------------- */
const ID_DESCANSO = 1
const ID_CHECKIN_BASE = 1000
let permissaoNotif: boolean | undefined

async function podeNotificar() {
  if (!ehApp()) return false
  if (permissaoNotif !== undefined) return permissaoNotif
  try {
    let p = await LocalNotifications.checkPermissions()
    if (p.display !== 'granted') p = await LocalNotifications.requestPermissions()
    permissaoNotif = p.display === 'granted'
  } catch {
    permissaoNotif = false
  }
  return permissaoNotif
}

/** avisa quando o descanso acabar, mesmo com a tela apagada */
export async function agendarFimDescanso(quando: number, texto: string) {
  if (!(await podeNotificar())) return
  await LocalNotifications.cancel({ notifications: [{ id: ID_DESCANSO }] }).catch(() => {})
  if (quando <= Date.now() + 1000) return
  await LocalNotifications.schedule({
    notifications: [{ id: ID_DESCANSO, title: 'Descanso acabou! 💪', body: texto, schedule: { at: new Date(quando), allowWhileIdle: true } }],
  }).catch(() => {})
}

export async function cancelarFimDescanso() {
  if (!ehApp()) return
  await LocalNotifications.cancel({ notifications: [{ id: ID_DESCANSO }] }).catch(() => {})
}

/** reagenda os lembretes de check-in (às 9h do dia de cada semana) para as próximas 12 semanas */
export async function agendarLembretesCheckin() {
  if (!(await podeNotificar())) return
  const cfg = await getConfig()
  const ids = Array.from({ length: 60 }, (_, i) => ({ id: ID_CHECKIN_BASE + i }))
  await LocalNotifications.cancel({ notifications: ids }).catch(() => {})
  if (!cfg.inicio) return
  const feitas = new Set((await db.checkins.toArray()).map(c => c.semana))
  const atual = semanaAtual(cfg.inicio)
  const notifs = []
  for (let k = 0; k < 13; k++) {
    const semana = atual + k
    if (feitas.has(semana)) continue
    const quando = parseData(addDias(cfg.inicio, semana * 7))
    quando.setHours(9, 0, 0, 0)
    // semana atual já pendente: lembra hoje às 19h (se ainda não passou)
    if (quando.getTime() < Date.now()) {
      if (k > 0) continue
      quando.setTime(parseData(hoje()).getTime())
      quando.setHours(19, 0, 0, 0)
      if (quando.getTime() < Date.now()) continue
    }
    notifs.push({
      id: ID_CHECKIN_BASE + k,
      title: `📸 Check-in da semana ${semana + 1}`,
      body: 'Hora da foto, do peso e da altura. Leva 1 minuto!',
      schedule: { at: quando, allowWhileIdle: true },
    })
  }
  if (notifs.length) await LocalNotifications.schedule({ notifications: notifs }).catch(() => {})
}

/* ---------------- Voz ---------------- */
export async function vozNativaDisponivel() {
  if (!ehApp()) return false
  try {
    return (await SpeechRecognition.available()).available
  } catch {
    return false
  }
}

/**
 * Escuta em loop usando o reconhecimento de voz do Android.
 * (dentro de app, a API de voz do navegador não funciona)
 */
export function escutarNativo(aoTexto: (t: string) => void, aoErro?: (e: string) => void) {
  let ativo = true
  ;(async () => {
    try {
      const p = await SpeechRecognition.requestPermissions()
      if (p.speechRecognition !== 'granted') {
        aoErro?.('Permissão do microfone negada.')
        return
      }
    } catch {
      aoErro?.('Reconhecimento de voz indisponível neste aparelho.')
      return
    }
    let falhas = 0
    while (ativo) {
      try {
        const r = await SpeechRecognition.start({ language: 'pt-BR', maxResults: 1, popup: false, partialResults: false })
        falhas = 0
        const t = r.matches?.[0]
        if (t && ativo) aoTexto(t)
      } catch {
        // silêncio / nada reconhecido: tenta de novo (com pausa se falhar seguido)
        falhas++
        await new Promise(res => setTimeout(res, Math.min(3000, 250 * falhas)))
      }
    }
  })()
  return () => {
    ativo = false
    SpeechRecognition.stop().catch(() => {})
  }
}

/* ---------------- Backup (salvar/compartilhar arquivo) ---------------- */
export async function compartilharArquivo(nome: string, conteudo: string) {
  const r = await Filesystem.writeFile({ path: nome, data: conteudo, directory: Directory.Cache, encoding: Encoding.UTF8 })
  await Share.share({ title: 'Backup do Calistenia', text: 'Guarde este arquivo (Drive, WhatsApp…)', files: [r.uri], dialogTitle: 'Salvar backup em…' })
}
