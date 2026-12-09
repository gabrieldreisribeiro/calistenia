import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router-dom'
import { Icone } from '../components/Icone'
import { Topo } from '../components/ui'
import { db, useSessaoAtiva } from '../db'
import { iniciarSessao } from '../lib/sessao'
import { relogio } from '../lib/util'
import type { Treino } from '../types'

export default function Treinos() {
  const nav = useNavigate()
  const treinos = useLiveQuery(() => db.treinos.orderBy('criado').toArray(), []) ?? []
  const ativa = useSessaoAtiva()

  const comecar = async (t?: Treino) => {
    await iniciarSessao(t)
    nav('/treino/sessao')
  }

  return (
    <div>
      <Topo titulo="Treino" direita={<Link className="btn icone fantasma" to="/treino/historico" aria-label="Histórico"><Icone nome="historico" tam={22} /></Link>} />

      {ativa && (
        <Link to="/treino/sessao" className="aviso" style={{ borderColor: 'rgba(198,244,50,.35)' }}>
          <Icone nome="play" /><span className="cresce">{ativa.nome} · {relogio((Date.now() - ativa.inicio) / 1000)}</span><Icone nome="chevron" />
        </Link>
      )}

      <div className="secao">Meus treinos</div>
      <div className="card lista" style={{ padding: '4px 16px' }}>
        {treinos.map(t => (
          <div className="item" key={t.id}>
            <button className="item-btn cresce" disabled={!!ativa} onClick={() => comecar(t)}>
              <div className="trunc" style={{ fontWeight: 600 }}>{t.nome}</div>
              <div className="sub peq">{t.itens.length} exercícios · {t.itens.reduce((a, i) => a + i.series, 0)} séries</div>
            </button>
            <Link className="btn icone fantasma" to={'/treino/editar/' + t.id} aria-label="Editar"><Icone nome="editar" tam={18} /></Link>
            {!ativa && <button className="btn icone play" aria-label={'Começar ' + t.nome} onClick={() => comecar(t)}><Icone nome="play" tam={16} /></button>}
          </div>
        ))}
        {!treinos.length && <p className="sub centro">Nenhum treino montado ainda.</p>}
      </div>

      <div className="card lista" style={{ padding: '4px 16px' }}>
        {!ativa && (
          <button className="item item-btn" onClick={() => comecar()}>
            <Icone nome="play" /><span className="cresce">Treino livre</span><Icone nome="chevron" />
          </button>
        )}
        <Link className="item" to="/treino/novo"><Icone nome="mais" /><span className="cresce">Montar treino</span><Icone nome="chevron" /></Link>
        <Link className="item" to="/exercicios"><Icone nome="livro" /><span className="cresce">Exercícios</span><Icone nome="chevron" /></Link>
      </div>
    </div>
  )
}
