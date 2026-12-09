import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router-dom'
import { Topo } from '../components/ui'
import { db, useSessaoAtiva } from '../db'
import { useMapaExercicios } from '../lib/exercicios'
import { iniciarSessao } from '../lib/sessao'
import { relogio } from '../lib/util'
import type { Treino } from '../types'

export default function Treinos() {
  const nav = useNavigate()
  const treinos = useLiveQuery(() => db.treinos.orderBy('criado').toArray(), []) ?? []
  const ativa = useSessaoAtiva()
  const mapa = useMapaExercicios()

  const comecar = async (t?: Treino) => {
    await iniciarSessao(t)
    nav('/treino/sessao')
  }

  return (
    <div>
      <Topo titulo="Treino" direita={<Link className="btn mini" to="/treino/historico">📅 Histórico</Link>} />

      {ativa ? (
        <div className="card destaque">
          <div className="sub">Treino em andamento</div>
          <h2 style={{ margin: '4px 0' }}>{ativa.nome}</h2>
          <div className="sub">Começou há {relogio((Date.now() - ativa.inicio) / 1000)}</div>
          <Link to="/treino/sessao" className="btn pri gg bloco mt">▶ Continuar treino</Link>
        </div>
      ) : (
        <button className="btn pri gg bloco" onClick={() => comecar()}>▶ INICIAR TREINO LIVRE</button>
      )}

      <div className="entre">
        <h2>Meus treinos montados</h2>
        <Link className="btn mini" to="/treino/novo">+ Montar treino</Link>
      </div>
      {treinos.map(t => {
        const total = t.itens.reduce((a, i) => a + i.series, 0)
        return (
          <div className="card" key={t.id}>
            <div className="entre">
              <h3 className="cresce">{t.nome}</h3>
              <Link className="btn mini fantasma" to={'/treino/editar/' + t.id}>✏️</Link>
            </div>
            <p className="sub peq">{t.itens.length} exercícios · {total} séries</p>
            <p className="peq">{t.itens.map(i => mapa.get(i.exId)?.nome ?? i.exId).join(' · ')}</p>
            {!ativa && <button className="btn pri bloco mt" onClick={() => comecar(t)}>▶ Iniciar este treino</button>}
          </div>
        )
      })}
      {!treinos.length && <p className="sub centro">Nenhum treino montado ainda.</p>}
    </div>
  )
}
