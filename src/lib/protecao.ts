/**
 * Proteção dos dados:
 * 1. Backup automático (só no app Android): uma cópia de tudo vai para a pasta interna do app,
 *    que o Android não limpa sozinho como faz com o armazenamento do navegador.
 * 2. Recuperação: se o app abrir com o banco vazio e existir a cópia, restaura sozinho.
 * 3. Treino esquecido aberto: se ficou "em andamento" de outro dia, é encerrado e salvo.
 */
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { db } from '../db'
import { gerarBackupJSON, restaurarBackupTexto } from './backup'
import { ehApp } from './nativo'

const ARQUIVO = 'calistenia-auto-backup.json'
const DOZE_HORAS = 12 * 3600 * 1000

/** tem algum dado do usuário (além dos treinos de exemplo)? */
async function temDados() {
  const [s, c, d, f] = await Promise.all([db.sessoes.count(), db.checkins.count(), db.diario.count(), db.fotos.count()])
  return s + c + d + f > 0
}

export async function salvarBackupAutomatico() {
  if (!ehApp()) return
  if (!(await temDados())) return // nunca sobrescreve a cópia boa com um banco vazio
  const json = await gerarBackupJSON()
  const tmp = ARQUIVO + '.tmp'
  // grava num temporário e depois troca: se o app fechar no meio, a cópia antiga continua inteira
  await Filesystem.writeFile({ path: tmp, data: json, directory: Directory.Data, encoding: Encoding.UTF8 })
  await Filesystem.rename({ from: tmp, to: ARQUIVO, directory: Directory.Data, toDirectory: Directory.Data })
  await db.kv.put({ chave: 'autoBackup', valor: Date.now() })
}

/** no início do app: se o banco estiver vazio e houver cópia, restaura */
export async function recuperarSeVazio(): Promise<boolean> {
  if (!ehApp() || (await temDados())) return false
  try {
    const r = await Filesystem.readFile({ path: ARQUIVO, directory: Directory.Data, encoding: Encoding.UTF8 })
    const texto = typeof r.data === 'string' ? r.data : await r.data.text()
    await restaurarBackupTexto(texto)
    await db.kv.put({ chave: 'recuperadoEm', valor: Date.now() })
    return true
  } catch {
    return false // não há cópia ainda
  }
}

/** treino que ficou aberto de outro dia: encerra no horário da última série */
export async function fecharTreinosEsquecidos() {
  const abertas = await db.sessoes.where('status').equals('ativa').toArray()
  for (const s of abertas) {
    const ultima = Math.max(s.faseInicio, ...s.itens.flatMap(i => i.feitas.map(f => f.ts)))
    if (Date.now() - ultima < DOZE_HORAS) continue
    const itens = s.itens.filter(i => i.feitas.length > 0)
    if (!itens.length) {
      await db.sessoes.delete(s.id) // aberto por engano, nada feito
      continue
    }
    await db.sessoes.put({ ...s, itens, status: 'finalizada', fase: 'pronto', fim: ultima, notas: (s.notas ? s.notas + '\n' : '') + 'Encerrado automaticamente (o treino ficou aberto).' })
  }
}

export interface Diagnostico {
  ondeEsta: 'app' | 'site'
  treinos: number
  sessoes: number
  checkins: number
  fotos: number
  refeicoes: number
  persistente?: boolean
  autoBackup?: number
  recuperadoEm?: number
}

export async function diagnostico(): Promise<Diagnostico> {
  const [treinos, sessoes, checkins, fotos, refeicoes, ab, rec] = await Promise.all([
    db.treinos.count(), db.sessoes.where('status').equals('finalizada').count(), db.checkins.count(), db.fotos.count(), db.diario.count(),
    db.kv.get('autoBackup'), db.kv.get('recuperadoEm'),
  ])
  let persistente: boolean | undefined
  try { persistente = await navigator.storage?.persisted?.() } catch { /* sem suporte */ }
  return {
    ondeEsta: ehApp() ? 'app' : 'site', treinos, sessoes, checkins, fotos, refeicoes, persistente,
    autoBackup: ab?.valor as number | undefined, recuperadoEm: rec?.valor as number | undefined,
  }
}

/* ---------- gatilho do backup automático ---------- */
let timer: ReturnType<typeof setTimeout> | undefined
let sujo = false
const IGNORAR_KV = new Set(['autoBackup', 'recuperadoEm'])

function agendar() {
  sujo = true
  clearTimeout(timer)
  timer = setTimeout(executar, 5000)
}

async function executar() {
  if (!sujo) return
  sujo = false
  try { await salvarBackupAutomatico() } catch { sujo = true }
}

/** liga o backup automático: qualquer mudança no banco agenda uma cópia (5 s depois) */
export function iniciarProtecao() {
  if (!ehApp()) return
  for (const t of db.tables) {
    const marcar = (chave: unknown) => { if (!(t.name === 'kv' && IGNORAR_KV.has(String(chave)))) agendar() }
    // treino em andamento muda a cada toque: só copia quando ele for encerrado
    const emAndamento = (o: unknown) => t.name === 'sessoes' && (o as { status?: string })?.status === 'ativa'
    t.hook('creating', (chave, obj) => { if (!emAndamento(obj)) marcar(chave) })
    t.hook('updating', (mods, chave, obj) => {
      const status = (mods as { status?: string }).status ?? (obj as { status?: string })?.status
      if (!(t.name === 'sessoes' && status === 'ativa')) marcar(chave)
    })
    t.hook('deleting', chave => { marcar(chave) })
  }
  // app indo para segundo plano / sendo fechado: salva na hora
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && sujo) { clearTimeout(timer); executar() }
  })
  // primeira cópia (para quem já tem dados de antes desta versão)
  setTimeout(() => { sujo = true; executar() }, 8000)
}
