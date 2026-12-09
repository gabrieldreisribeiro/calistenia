import { Link, useNavigate, useParams } from 'react-router-dom'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ExercicioInfo } from '../components/ExercicioInfo'
import { Topo } from '../components/ui'
import { metaDe } from '../data/exercicios'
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
  const meta = metaDe(ex)
  const dados = (p?.historico ?? []).map(h => ({ data: new Date(h.data).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), melhor: h.melhor, volume: h.volume }))

  return (
    <div>
      <Topo titulo={ex.nome} voltar direita={<Link className="btn mini" to={'/exercicios/editar/' + ex.id}>✏️ Editar</Link>} />

      <div className={'card' + (p?.dominado ? ' destaque' : '')}>
        <h3>Meu progresso</h3>
        {p && p.totalSeries > 0 ? (
          <>
            <div className="grade3">
              <div className="stat"><b>{p.melhor}{un}</b><span>recorde (série)</span></div>
              <div className="stat"><b>{p.totalSeries}</b><span>séries feitas</span></div>
              <div className="stat"><b>{p.totalReps}{un}</b><span>total {ex.tipo === 'tempo' ? 'segurado' : 'reps'}</span></div>
            </div>
            <p className="mt">{p.dominado ? '✅ Dominado! Hora de partir para o próximo da trilha.' : `🎯 Meta: ${meta.series}×${meta.valor}${un}. Seu recorde é ${p.melhor}${un}.`}</p>
            {dados.length > 1 && (
              <div style={{ height: 170 }}>
                <ResponsiveContainer>
                  <LineChart data={dados}>
                    <CartesianGrid stroke="#2a313d" vertical={false} />
                    <XAxis dataKey="data" tickLine={false} axisLine={false} />
                    <YAxis width={30} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ background: '#1f2530', border: '1px solid #2a313d', borderRadius: 10 }} />
                    <Line dataKey="melhor" name="Melhor série" stroke="#3ddc84" strokeWidth={2} dot={{ r: 3 }} />
                    <Line dataKey="volume" name="Volume total" stroke="#4da3ff" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </>
        ) : (
          <p className="sub">Você ainda não fez este exercício. Meta para dominar: {meta.series}×{meta.valor}{un}.</p>
        )}
      </div>

      {manuais.includes(ex.id) ? (
        <button className="btn bloco fantasma" style={{ marginBottom: 12 }} onClick={() => marcarDominado(ex.id, lista, false)}>Desmarcar “já domino”</button>
      ) : !p?.dominado && (
        <button className="btn bloco" style={{ marginBottom: 12 }} onClick={() => marcarDominado(ex.id, lista, true)}>
          ✅ Já domino este exercício (marca também os anteriores)
        </button>
      )}

      <div className="card"><ExercicioInfo ex={ex} /></div>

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
