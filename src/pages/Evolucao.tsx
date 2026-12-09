import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { FotoBlob } from '../components/FotoBlob'
import { Topo } from '../components/ui'
import { db, salvarConfig, useConfig } from '../db'
import { statusCheckin } from '../lib/checkin'
import { fmtData, hoje, imc, imcCategoria, r1 } from '../lib/util'
import type { Checkin, Foto, TipoFoto } from '../types'

const tip = { contentStyle: { background: '#1f2530', border: '1px solid #2a313d', borderRadius: 10 } }

function Grafico({ dados, linhas, dominio }: { dados: object[]; linhas: { k: string; nome: string; cor: string }[]; dominio?: [string, string] }) {
  return (
    <div style={{ height: 200 }}>
      <ResponsiveContainer>
        <LineChart data={dados}>
          <CartesianGrid stroke="#2a313d" vertical={false} />
          <XAxis dataKey="rotulo" tickLine={false} axisLine={false} />
          <YAxis width={36} tickLine={false} axisLine={false} domain={dominio ?? ['auto', 'auto']} />
          <Tooltip {...tip} />
          {linhas.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
          {linhas.map(l => <Line key={l.k} dataKey={l.k} name={l.nome} stroke={l.cor} strokeWidth={2} dot={{ r: 3 }} connectNulls />)}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function Evolucao() {
  const cfg = useConfig()
  const checkins = useLiveQuery(() => db.checkins.orderBy('data').toArray(), []) ?? []
  const fotos = useLiveQuery(() => db.fotos.toArray(), []) ?? []
  const [inicioTmp, setInicioTmp] = useState(hoje())
  const st = statusCheckin(cfg.inicio, checkins)

  if (!cfg.inicio) {
    return (
      <div>
        <Topo titulo="Evolução" />
        <div className="card destaque col">
          <h2 style={{ margin: 0 }}>Qual é o dia inicial do seu treino?</h2>
          <p className="sub">A cada 7 dias a partir dele, o app pede um check-in com foto, peso e altura.</p>
          <input type="date" value={inicioTmp} onChange={e => setInicioTmp(e.target.value)} />
          <button className="btn pri bloco" onClick={() => salvarConfig({ inicio: inicioTmp })}>Definir dia inicial</button>
        </div>
      </div>
    )
  }

  const ultimo = checkins[checkins.length - 1]
  const primeiro = checkins[0]
  const dados = checkins.map(c => ({
    rotulo: 'S' + (c.semana + 1),
    peso: c.peso,
    altura: c.altura,
    imc: r1(imc(c.peso, c.altura)),
    cintura: c.cintura, quadril: c.quadril, peito: c.peito, braco: c.braco, coxa: c.coxa,
  }))
  const temMedidas = checkins.some(c => c.cintura || c.braco || c.peito || c.quadril || c.coxa)
  const valorImc = ultimo ? imc(ultimo.peso, ultimo.altura) : 0
  const cat = imcCategoria(valorImc)
  const delta = ultimo && primeiro ? r1(ultimo.peso - primeiro.peso) : 0

  return (
    <div>
      <Topo titulo="Evolução" direita={<Link to="/evolucao/checkin" className="btn mini pri">+ Check-in</Link>} />

      {st.configurado && (
        <div className={'card ' + (st.pendente ? 'alerta' : '')}>
          <div className="entre">
            <div>
              <b>Semana {st.semana + 1}</b>
              <div className="sub peq">
                {st.pendente ? `Check-in desta semana pendente (desde ${fmtData(st.dataDaSemana)})` : `✅ Check-in feito · próximo em ${st.diasParaProxima} dia(s) (${fmtData(st.proxima)})`}
              </div>
            </div>
            {st.pendente && <Link to="/evolucao/checkin" className="btn pri mini">Fazer agora</Link>}
          </div>
        </div>
      )}

      {ultimo ? (
        <div className="grade2">
          <div className="stat"><b>{ultimo.peso} kg</b><span>peso atual {delta !== 0 && `(${delta > 0 ? '+' : ''}${delta} kg desde o início)`}</span></div>
          <div className="stat"><b style={{ color: cat.cor }}>{r1(valorImc)}</b><span>IMC · {cat.nome}</span></div>
        </div>
      ) : (
        <p className="sub centro">Faça seu primeiro check-in para ver os gráficos.</p>
      )}
      {ultimo && <p className="sub peq">ℹ️ O IMC não diferencia músculo de gordura. Quem ganha massa muscular pode subir de IMC. Olhe também as medidas e as fotos.</p>}

      {checkins.length > 0 && (
        <>
          <div className="card mt"><h3>Peso (kg)</h3><Grafico dados={dados} linhas={[{ k: 'peso', nome: 'Peso', cor: '#3ddc84' }]} /></div>
          <div className="card"><h3>IMC</h3><Grafico dados={dados} linhas={[{ k: 'imc', nome: 'IMC', cor: '#f5c542' }]} /></div>
          <div className="card"><h3>Altura (cm)</h3><Grafico dados={dados} linhas={[{ k: 'altura', nome: 'Altura', cor: '#a78bfa' }]} /></div>
          {temMedidas && (
            <div className="card"><h3>Medidas (cm)</h3>
              <Grafico dados={dados} linhas={[
                { k: 'cintura', nome: 'Cintura', cor: '#ff9f43' }, { k: 'quadril', nome: 'Quadril', cor: '#ff5c5c' },
                { k: 'peito', nome: 'Peito', cor: '#4da3ff' }, { k: 'braco', nome: 'Braço', cor: '#3ddc84' }, { k: 'coxa', nome: 'Coxa', cor: '#a78bfa' },
              ]} />
            </div>
          )}
          <Comparador checkins={checkins} fotos={fotos} />
          <h2>Check-ins</h2>
          <div className="card">
            {[...checkins].reverse().map(c => (
              <Link key={c.id} to={'/evolucao/checkin/' + c.id} className="item">
                <div style={{ width: 46 }}><FotoBlob blob={fotos.find(f => f.checkinId === c.id)?.blob} alt="—" /></div>
                <div className="cresce">
                  <div>Semana {c.semana + 1} · {fmtData(c.data, { day: '2-digit', month: 'short', year: 'numeric' })}</div>
                  <div className="sub peq">{c.peso} kg · {c.altura} cm · IMC {r1(imc(c.peso, c.altura))}</div>
                </div>
                <span className="sub">›</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function Comparador({ checkins, fotos }: { checkins: Checkin[]; fotos: Foto[] }) {
  const comFoto = checkins.filter(c => fotos.some(f => f.checkinId === c.id))
  const [tipo, setTipo] = useState<TipoFoto>('frente')
  const [a, setA] = useState<string>()
  const [b, setB] = useState<string>()
  if (comFoto.length < 1) return null
  const idA = a ?? comFoto[0].id
  const idB = b ?? comFoto[comFoto.length - 1].id
  const foto = (id: string) => fotos.find(f => f.checkinId === id && f.tipo === tipo)?.blob
  const ck = (id: string) => checkins.find(c => c.id === id)
  const sel = (v: string | undefined, set: (s: string) => void) => (
    <select value={v} onChange={e => set(e.target.value)}>
      {comFoto.map(c => <option key={c.id} value={c.id}>Semana {c.semana + 1} ({c.peso} kg)</option>)}
    </select>
  )
  return (
    <div className="card">
      <h3>📸 Antes × Depois</h3>
      <div className="chips">
        {(['frente', 'lado', 'costas'] as TipoFoto[]).map(t => <button key={t} className={'chip' + (tipo === t ? ' on' : '')} onClick={() => setTipo(t)}>{t}</button>)}
      </div>
      <div className="grade2 mt">
        <div className="col">{sel(idA, setA)}<FotoBlob blob={foto(idA)} alt="sem foto" /><span className="sub peq centro">{ck(idA)?.data.split('-').reverse().join('/')}</span></div>
        <div className="col">{sel(idB, setB)}<FotoBlob blob={foto(idB)} alt="sem foto" /><span className="sub peq centro">{ck(idB)?.data.split('-').reverse().join('/')}</span></div>
      </div>
    </div>
  )
}
