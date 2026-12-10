/**
 * Recursos do app Android (Capacitor). No navegador, tudo aqui vira "não faz nada"
 * e o app continua usando as APIs da web.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { KeepAwake } from '@capacitor-community/keep-awake'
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
/** plugin próprio (android/.../VozLocalPlugin.java) */
interface VozLocal {
  iniciar(o: { idioma: string }): Promise<{ noAparelho: boolean }>
  parar(): Promise<void>
  baixarIdioma(): Promise<{ pedido: boolean }>
  addListener(ev: 'texto', fn: (d: { texto: string; final: boolean; frase: number }) => void): Promise<PluginListenerHandle>
  addListener(ev: 'aviso', fn: (d: { mensagem: string }) => void): Promise<PluginListenerHandle>
}
const VozLocal = registerPlugin<VozLocal>('VozLocal')
let geracaoVoz = 0

/**
 * Escuta contínua pelo Android. Chama `aoTexto` com o parcial (enquanto você fala) e com o final.
 * `aoInfo` recebe avisos (ex.: se está reconhecendo no aparelho ou online).
 */
export function escutarNativo(
  aoTexto: (texto: string, final: boolean, frase: number) => void,
  aoErro?: (e: string) => void,
  aoInfo?: (i: string) => void,
) {
  // o plugin é um só no Android: cada escuta ganha um número, e só a mais nova pode parar o microfone
  const minha = ++geracaoVoz
  let ativo = true
  const handles: PluginListenerHandle[] = []
  const guardar = (h: PluginListenerHandle) => { if (ativo) handles.push(h); else h.remove() }
  ;(async () => {
    guardar(await VozLocal.addListener('texto', d => ativo && aoTexto(d.texto, d.final, d.frase)))
    guardar(await VozLocal.addListener('aviso', d => ativo && aoErro?.(d.mensagem)))
    if (!ativo) return
    try {
      const r = await VozLocal.iniciar({ idioma: 'pt-BR' })
      if (!ativo) { if (minha === geracaoVoz) VozLocal.parar().catch(() => {}); return }
      aoInfo?.(r.noAparelho ? 'reconhecendo no aparelho' : 'reconhecendo online')
      if (!r.noAparelho) VozLocal.baixarIdioma().catch(() => {})
    } catch (e) {
      if (ativo) aoErro?.((e as Error).message || 'Reconhecimento de voz indisponível.')
    }
  })()
  return () => {
    ativo = false
    if (minha === geracaoVoz) VozLocal.parar().catch(() => {})
    handles.forEach(h => h.remove())
  }
}

/* ---------------- Backup (salvar/compartilhar arquivo) ---------------- */
export async function compartilharArquivo(nome: string, conteudo: string) {
  const r = await Filesystem.writeFile({ path: nome, data: conteudo, directory: Directory.Cache, encoding: Encoding.UTF8 })
  await Share.share({ title: 'Backup do Calistenia', text: 'Guarde este arquivo (Drive, WhatsApp…)', files: [r.uri], dialogTitle: 'Salvar backup em…' })
}
