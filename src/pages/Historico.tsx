import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Icone } from '../components/Icone'
import { Topo } from '../components/ui'
import { db } from '../db'
import { minutos, sigla, tempoTreino } from '../lib/plano'
import { useProgresso } from '../lib/exercicios'
import { duracaoSessao } from '../lib/sessao'
import { dataISO, duracao, hoje, inicioSemana, r1 } from '../lib/util'

export default function Historico() {
  const { sessoes } = useProgresso()
  const treinos = useLiveQuery(() => db.treinos.orderBy('criado').toArray(), []) ?? []
  const medias = treinos.map(t => ({ t, ...tempoTreino(t, sessoes) })).filter(m => m.real)
  const [mes, setMes] = useState(() => { const d = new Date(); d.setDate(1); return d })
  const ord = [...sessoes].sort((a, b) => b.inicio - a.inicio)

  const diasTreino = new Set(sessoes.map(s => dataISO(new Date(s.inicio))))

  // calendário do mês
  const primeiro = new Date(mes)
  const offset = (primeiro.getDay() + 6) % 7
  const diasNoMes = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate()
  const celulas: (string | null)[] = [...Array(offset).fill(null), ...Array.from({ length: diasNoMes }, (_, i) => dataISO(new Date(mes.getFullYear(), mes.getMonth(), i + 1)))]

  // horas por semana (últimas 8)
  const semanas = Array.from({ length: 8 }, (_, k) => {
    const ini = inicioSemana()
    ini.setDate(ini.getDate() - 7 * (7 - k))
    const fim = new Date(ini)
    fim.setDate(fim.getDate() + 7)
    const doPeriodo = sessoes.filter(s => s.inicio >= ini.getTime() && s.inicio < fim.getTime())
    return {
      semana: ini.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      horas: r1(doPeriodo.reduce((a, s) => a + duracaoSessao(s), 0) / 3600),
      treinos: doPeriodo.length,
    }
  })

  const totalSeg = sessoes.reduce((a, s) => a + duracaoSessao(s), 0)

  return (
    <div>
      <Topo titulo="Histórico" voltar />
      <div className="grade3">
        <div className="stat"><b>{sessoes.length}</b><span>treinos</span></div>
        <div className="stat"><b>{duracao(totalSeg)}</b><span>tempo total</span></div>
        <div className="stat"><b>{sessoes.length ? duracao(totalSeg / sessoes.length) : '—'}</b><span>média/treino</span></div>
      </div>

      <div className="card mt">
        <div className="entre">
          <button className="btn icone fantasma" aria-label="Mês anterior" style={{ transform: 'scaleX(-1)' }} onClick={() => setMes(m => new Date(m.getFullYear(), m.getMonth() - 1, 1))}><Icone nome="chevron" /></button>
          <b>{mes.toLocaleDateString('pt-BR', { month: 'long' }).replace(/^./, c => c.toUpperCase())} {mes.getFullYear()}</b>
          <button className="btn icone fantasma" aria-label="Próximo mês" onClick={() => setMes(m => new Date(m.getFullYear(), m.getMonth() + 1, 1))}><Icone nome="chevron" /></button>
        </div>
        <div className="cal mt">
          {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, i) => <div key={'h' + i} style={{ background: 'none' }}>{d}</div>)}
          {celulas.map((c, i) => (
            <div key={i} className={(c && diasTreino.has(c) ? 'on' : '') + (c === hoje() ? ' hoje' : '')} style={c ? undefined : { background: 'none' }}>
              {c ? Number(c.slice(8)) : ''}
            </div>
          ))}
        </div>
      </div>

      {medias.length > 0 && (
        <>
          <div className="secao">Tempo médio por treino</div>
          <div className="card lista" style={{ padding: '4px 16px' }}>
            {medias.map(m => (
              <div key={m.t.id} className="item">
                <span className="sigla">{sigla(m.t)}</span>
                <div className="cresce" style={{ minWidth: 0 }}>
                  <div className="trunc">{m.t.nome}</div>
                  <div className="sub peq">feito {m.vezes}×</div>
                </div>
                <b className="num">{minutos(m.seg)}</b>
              </div>
            ))}
          </div>
        </>
      )}

      {sessoes.length > 0 && <div className="card">
        <h3>Horas treinadas por semana</h3>
        <div style={{ height: 180 }}>
          <ResponsiveContainer>
            <BarChart data={semanas}>
              <XAxis dataKey="semana" tickLine={false} axisLine={false} />
              <YAxis width={28} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#15181d', border: '1px solid #262a31', borderRadius: 10 }} formatter={(v, n) => [v, n === 'horas' ? 'horas' : n]} />
              <Bar dataKey="horas" fill="#c6f432" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>}

      <div className="secao">Treinos feitos</div>
      <div className="card">
        {ord.map(s => (
          <Link key={s.id} to={'/treino/historico/' + s.id} className="item">
            <div className="cresce">
              <div>{s.nome}</div>
              <div className="sub peq">
                {new Date(s.inicio).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })} ·{' '}
                {new Date(s.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}–
                {s.fim && new Date(s.fim).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
            <b className="num">{duracao(duracaoSessao(s))}</b>
          </Link>
        ))}
        {!ord.length && <p className="sub centro">Nenhum treino registrado ainda.</p>}
      </div>
    </div>
  )
}
