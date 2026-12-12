import { db, salvarConfig } from '../db'
import { compartilharArquivo, ehApp } from './nativo'
import { hoje } from './util'

const TABELAS = ['exercicios', 'treinos', 'sessoes', 'checkins', 'alimentos', 'refeicoes', 'diario', 'agua', 'kv'] as const

function blobParaDataURL(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(r.result as string)
    r.onerror = () => rej(r.error)
    r.readAsDataURL(b)
  })
}

/** todo o banco (com as fotos) num texto JSON */
export async function gerarBackupJSON() {
  const dados: Record<string, unknown[]> = {}
  for (const t of TABELAS) dados[t] = await db.table(t).toArray()
  const fotos = await db.fotos.toArray()
  dados.fotos = await Promise.all(fotos.map(async f => ({ ...f, blob: await blobParaDataURL(f.blob) })))
  return JSON.stringify({ app: 'calistenia', versao: 1, data: new Date().toISOString(), dados })
}

export async function exportarBackup() {
  const json = await gerarBackupJSON()
  if (ehApp()) {
    await compartilharArquivo(`calistenia-backup-${hoje()}.json`, json)
    await salvarConfig({ ultimoBackup: Date.now() })
    return
  }
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `calistenia-backup-${hoje()}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
  await salvarConfig({ ultimoBackup: Date.now() })
}

export async function importarBackup(arquivo: File) {
  await restaurarBackupTexto(await arquivo.text())
}

/** substitui todos os dados pelos do backup */
export async function restaurarBackupTexto(texto: string) {
  const obj = JSON.parse(texto)
  if (obj?.app !== 'calistenia' || !obj.dados) throw new Error('Arquivo não é um backup deste app.')
  const d = obj.dados as Record<string, unknown[]>
  // converte as fotos ANTES da transação (fetch dentro dela encerraria a transação)
  const fotos = await Promise.all(
    ((d.fotos ?? []) as { blob: string }[]).map(async f => ({ ...f, blob: await (await fetch(f.blob)).blob() })),
  )
  await db.transaction('rw', [...TABELAS, 'fotos'], async () => {
    for (const t of TABELAS) {
      await db.table(t).clear()
      if (d[t]?.length) await db.table(t).bulkPut(d[t])
    }
    await db.fotos.clear()
    if (fotos.length) await db.fotos.bulkPut(fotos as never[])
  })
}
