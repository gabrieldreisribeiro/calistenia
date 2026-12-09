import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { MacrosLinha } from '../components/SeletorAlimento'
import { Topo } from '../components/ui'
import { db } from '../db'
import { somar } from '../lib/alimentos'

export default function Refeicoes() {
  const refeicoes = useLiveQuery(() => db.refeicoes.toArray(), []) ?? []
  return (
    <div>
      <Topo titulo="Minhas refeições" voltar direita={<Link to="/dieta/refeicoes/nova" className="btn mini pri">+ Montar</Link>} />
      <p className="sub">Monte refeições que você repete (ex.: “Café padrão”, “Pós-treino”) e adicione no diário com um toque.</p>
      {refeicoes.map(r => {
        const t = somar(r.itens)
        return (
          <Link key={r.id} to={'/dieta/refeicoes/' + r.id} className="card" style={{ display: 'block', color: 'inherit' }}>
            <b>{r.nome}</b>
            <div><MacrosLinha kcal={t.kcal} p={t.p} c={t.c} g={t.g} /></div>
            <div className="peq sub mt">{r.itens.map(i => `${i.nome.split(',')[0]} (${i.g} g)`).join(' · ')}</div>
          </Link>
        )
      })}
      {!refeicoes.length && <p className="sub centro mt">Nenhuma refeição ainda.</p>}
    </div>
  )
}
