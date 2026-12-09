import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Topo } from '../components/ui'
import { db } from '../db'
import { useMapaExercicios } from '../lib/exercicios'
import { duracaoSessao } from '../lib/sessao'
import { duracao, relogio } from '../lib/util'

export default function SessaoDetalhe() {
  const { id } = useParams()
  const nav = useNavigate()
  const mapa = useMapaExercicios()
  const s = useLiveQuery(() => db.sessoes.get(id ?? ''), [id])
  if (!s) return <Topo titulo="Treino" voltar />

  const series = s.itens.reduce((a, i) => a + i.feitas.length, 0)
  const reps = s.itens.reduce((a, i) => a + (mapa.get(i.exId)?.tipo === 'tempo' ? 0 : i.feitas.reduce((b, f) => b + f.valor, 0)), 0)
  const tempoExec = s.itens.reduce((a, i) => a + i.feitas.reduce((b, f) => b + f.tempo, 0), 0)
  const tempoDesc = s.itens.reduce((a, i) => a + i.feitas.reduce((b, f) => b + (f.descanso ?? 0), 0), 0)

  return (
    <div>
      <Topo titulo={s.nome} voltar />
      <p className="sub">
        {new Date(s.inicio).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })} ·{' '}
        {new Date(s.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} às{' '}
        {s.fim && new Date(s.fim).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
      </p>
      <div className="grade2 mt">
        <div className="stat"><b>{duracao(duracaoSessao(s))}</b><span>duração total</span></div>
        <div className="stat"><b>{series}</b><span>séries</span></div>
        <div className="stat"><b>{reps}</b><span>repetições</span></div>
        <div className="stat"><b>{relogio(tempoExec)} / {relogio(tempoDesc)}</b><span>executando / descansando</span></div>
      </div>

      {s.itens.map((it, i) => {
        const ex = mapa.get(it.exId)
        const un = ex?.tipo === 'tempo' ? 's' : ' reps'
        return (
          <div className="card mt" key={i}>
            <Link to={'/exercicios/' + it.exId}><h3>{ex?.nome ?? it.exId}</h3></Link>
            {it.feitas.map((f, j) => (
              <div key={j} className="entre peq" style={{ padding: '3px 0' }}>
                <span>Série {j + 1}: <b>{f.valor}{un}</b></span>
                <span className="sub">execução {relogio(f.tempo)}{f.descanso !== undefined && <> · descanso {relogio(f.descanso)}</>}</span>
              </div>
            ))}
          </div>
        )
      })}

      <label className="campo mt">Anotações
        <textarea rows={3} defaultValue={s.notas} onBlur={e => db.sessoes.update(s.id, { notas: e.target.value })} placeholder="Como se sentiu, dores, observações…" />
      </label>
      <button className="btn perigo bloco mt" onClick={async () => { if (confirm('Apagar este treino do histórico?')) { await db.sessoes.delete(s.id); nav('/treino/historico') } }}>
        Apagar treino
      </button>
    </div>
  )
}
