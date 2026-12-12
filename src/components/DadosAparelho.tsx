import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { diagnostico } from '../lib/protecao'

const quando = (t?: number) => (t ? new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'ainda não')

/** mostra o que está realmente salvo neste aparelho (para conferir que nada se perdeu) */
export function DadosAparelho() {
  // recalcula sempre que algo muda no banco
  const d = useLiveQuery(async () => {
    await Promise.all([db.sessoes.count(), db.checkins.count(), db.fotos.count(), db.kv.count()])
    return diagnostico()
  }, [])
  if (!d) return null
  return (
    <div className="card col">
      <h3>Seus dados neste aparelho</h3>
      <div className="grade2 peq">
        <div className="stat"><b>{d.sessoes}</b><span>treinos feitos</span></div>
        <div className="stat"><b>{d.checkins}</b><span>check-ins</span></div>
        <div className="stat"><b>{d.fotos}</b><span>fotos</span></div>
        <div className="stat"><b>{d.refeicoes}</b><span>alimentos no diário</span></div>
      </div>
      <p className="sub peq" style={{ margin: 0 }}>
        Você está usando: <b>{d.ondeEsta === 'app' ? 'o app Android' : 'o site no navegador'}</b>. Os dados do app e do site são separados.
      </p>
      {d.ondeEsta === 'app' ? (
        <p className="sub peq" style={{ margin: 0 }}>
          Cópia automática (pasta interna do app): <b>{quando(d.autoBackup)}</b>. Se o Android limpar o armazenamento, o app restaura sozinho ao abrir.
        </p>
      ) : (
        <p className="sub peq" style={{ margin: 0 }}>
          Armazenamento protegido pelo navegador: <b>{d.persistente ? 'sim' : 'não (o navegador pode limpar se faltar espaço)'}</b>.
        </p>
      )}
      {d.recuperadoEm && <p className="peq" style={{ margin: 0, color: 'var(--amarelo)' }}>Dados recuperados da cópia automática em {quando(d.recuperadoEm)}.</p>}
    </div>
  )
}
