import { Link, useNavigate, useParams } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ExercicioInfo } from '../components/ExercicioInfo'
import { Icone } from '../components/Icone'
import { Topo } from '../components/ui'
import { db } from '../db'
import { ehPadrao, marcarDominado, useExercicios, useProgresso } from '../lib/exercicios'

export default function ExercicioDetalhe() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const { progresso, mapa, manuais } = useProgresso()
  const lista = useExercicios()
  const ex = mapa.get(id)
  if (!ex) return <Topo titulo="Exercício não encontrado" voltar />
  const p = progresso.get(id)
  const un = ex.tipo === 'tempo' ? 's' : ''
  const dados = (p?.historico ?? []).map(h => ({ data: new Date(h.data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), melhor: h.melhor, volume: h.volume }))

  return (
    <div>
      <Topo titulo={ex.nome} voltar direita={<Link className="btn icone fantasma" aria-label="Editar" to={'/exercicios/editar/' + ex.id}><Icone nome="editar" tam={20} /></Link>} />

      <ExercicioInfo ex={ex} />

      {p && p.totalSeries > 0 && (
        <>
          <div className="secao">Meu progresso{p.dominado ? ' · dominado' : ''}</div>
          <div className="grade3">
            <div className="stat"><b>{p.melhor}{un}</b><span>recorde</span></div>
            <div className="stat"><b>{p.totalSeries}</b><span>séries feitas</span></div>
            <div className="stat"><b>{p.totalReps}{un}</b><span>total {ex.tipo === 'tempo' ? 'segurado' : 'reps'}</span></div>
          </div>
          {dados.length > 1 && (
            <div className="card mt" style={{ height: 190 }}>
              <ResponsiveContainer>
                <LineChart data={dados}>
                  <CartesianGrid stroke="#262a31" vertical={false} />
                  <XAxis dataKey="data" tickLine={false} axisLine={false} />
                  <YAxis width={30} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: '#15181d', border: '1px solid #262a31', borderRadius: 10 }} />
                  <Line dataKey="melhor" name="Melhor série" stroke="#c6f432" strokeWidth={2} dot={{ r: 3 }} />
                  <Line dataKey="volume" name="Volume total" stroke="#5cb8ff" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}

      <div style={{ margin: '20px 0' }}>
        {manuais.includes(ex.id) ? (
          <button className="link" onClick={() => marcarDominado(ex.id, lista, false)}>Desmarcar “já domino”</button>
        ) : !p?.dominado && (
          <button className="link" onClick={() => marcarDominado(ex.id, lista, true)}>Já domino este exercício</button>
        )}
      </div>

      {ex.custom && (
        <button
          className="btn perigo bloco"
          onClick={async () => {
            const padrao = ehPadrao(ex.id)
            if (!confirm(padrao ? 'Restaurar a versão original deste exercício?' : 'Apagar este exercício?')) return
            await db.exercicios.delete(ex.id)
            if (!padrao) nav('/exercicios')
          }}
        >
          {ehPadrao(ex.id) ? 'Restaurar versão original' : 'Apagar exercício'}
        </button>
      )}
    </div>
  )
}
