import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App.tsx'
import { TREINOS_PADRAO } from './data/treinosPadrao'
import { db } from './db'
import { Lembretes } from './components/Lembretes'
import { ehApp } from './lib/nativo'
import { fecharTreinosEsquecidos, iniciarProtecao, recuperarSeVazio } from './lib/protecao'
import './index.css'

async function preparar() {
  // app Android: se o armazenamento foi limpo, volta a cópia automática
  try { await recuperarSeVazio() } catch { /* segue */ }
  // primeira vez: cadastra os treinos de exemplo
  const seed = await db.kv.get('seed')
  if (!seed) {
    await db.treinos.bulkPut(TREINOS_PADRAO)
    await db.kv.put({ chave: 'seed', valor: 1 })
  }
  // treino que ficou aberto de outro dia é encerrado e salvo (assim o dia aparece marcado)
  try { await fecharTreinosEsquecidos() } catch { /* segue */ }
  // pede ao navegador para não apagar os dados locais
  navigator.storage?.persist?.().catch(() => {})
  iniciarProtecao()
}

preparar().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HashRouter>
        <App />
        <Lembretes />
      </HashRouter>
    </StrictMode>,
  )
})

if ('serviceWorker' in navigator && import.meta.env.PROD && !ehApp()) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
}
