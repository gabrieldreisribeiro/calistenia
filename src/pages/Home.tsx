import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { Barra } from '../components/ui'
import { TRILHAS, metaDe } from '../data/exercicios'
import { db, useConfig, usePesoAtual, useSessaoAtiva } from '../db'
import { calcularMetas, somar } from '../lib/alimentos'
import { statusCheckin } from '../lib/checkin'
import { useExercicios, useProgresso } from '../lib/exercicios'
import { faseGeral, proximosObjetivos } from '../lib/fases'
import { duracaoSessao } from '../lib/sessao'
import { dataISO, duracao, fmtData, hoje, inicioSemana, r0, relogio } from '../lib/util'

export default function Home() {
  const cfg = useConfig()
  const ativa = useSessaoAtiva()
  const peso = usePesoAtual()
  const todos = useExercicios()
  const { progresso, sessoes } = useProgresso()
  const checkins = useLiveQuery(() => db.checkins.toArray(), []) ?? []
  const diario = useLiveQuery(() => db.diario.where('data').equals(hoje()).toArray(), []) ?? []

  const st = statusCheckin(cfg.inicio, checkins)
  const ini = inicioSemana().getTime()
  const daSemana = sessoes.filter(s => s.inicio >= ini)
  const segSemana = daSemana.reduce((a, s) => a + duracaoSessao(s), 0)

  // sequência de dias com treino (permitindo hoje ainda sem treino)
  const dias = new Set(sessoes.map(s => dataISO(new Date(s.inicio))))
  let seq = 0
  const d = new Date()
  if (!dias.has(dataISO(d))) d.setDate(d.getDate() - 1)
  while (dias.has(dataISO(d))) { seq++; d.setDate(d.getDate() - 1) }

  const metas = calcularMetas(cfg, peso)
  const tot = somar(diario)
  const objetivos = proximosObjetivos(todos, progresso, cfg.equip)
    .sort((a, b) => (progresso.get(b.id)?.melhor ?? 0) - (progresso.get(a.id)?.melhor ?? 0) || a.nivel - b.nivel)
    .slice(0, 4)
  const semBackup = !cfg.ultimoBackup || Date.now() - cfg.ultimoBackup > 14 * 86400000

  const saud = new Date().getHours() < 12 ? 'Bom dia' : new Date().getHours() < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <div>
      <div className="entre">
        <div>
          <div className="sub">{saud}{cfg.nome ? ', ' + cfg.nome : ''} 👊</div>
          <h1 style={{ margin: 0 }}>Calistenia</h1>
        </div>
        <Link to="/perfil" className="btn mini">⚙️</Link>
      </div>
      <p className="sub peq">Fase: <b>{faseGeral(todos, progresso)}</b>{st.configurado && <> · Semana {st.semana + 1}</>}</p>

      {ativa ? (
        <Link to="/treino/sessao" className="card destaque" style={{ display: 'block', color: 'inherit' }}>
          <div className="sub">Treino em andamento: {ativa.nome}</div>
          <div className="grande num">{relogio((Date.now() - ativa.inicio) / 1000)}</div>
          <div className="btn pri bloco mt">▶ Continuar</div>
        </Link>
      ) : (
        <Link to="/treino" className="btn pri gg bloco" style={{ marginBottom: 12 }}>▶ INICIAR TREINO</Link>
      )}

      {!st.configurado ? (
        <Link to="/evolucao" className="card alerta" style={{ display: 'block', color: 'inherit' }}>
          📅 <b>Defina o dia inicial do treino</b>
          <div className="sub peq">Para o app pedir foto, peso e altura a cada 7 dias.</div>
        </Link>
      ) : st.pendente ? (
        <Link to="/evolucao/checkin" className="card alerta" style={{ display: 'block', color: 'inherit' }}>
          📸 <b>Check-in da semana {st.semana + 1} pendente!</b>
          <div className="sub peq">Foto, peso e altura. Leva 1 minuto.</div>
        </Link>
      ) : (
        <p className="sub peq">✅ Check-in em dia. Próximo: {fmtData(st.proxima)} (em {st.diasParaProxima} dia{st.diasParaProxima === 1 ? '' : 's'}).</p>
      )}

      <div className="grade3">
        <div className="stat"><b>{daSemana.length}</b><span>treinos na semana</span></div>
        <div className="stat"><b>{duracao(segSemana)}</b><span>treinado na semana</span></div>
        <div className="stat"><b>{seq} 🔥</b><span>dias seguidos</span></div>
      </div>

      <Link to="/dieta" className="card mt" style={{ display: 'block', color: 'inherit' }}>
        <div className="entre"><b>🍽️ Dieta de hoje</b><span className="sub peq num">{r0(tot.kcal)} / {metas.kcal} kcal</span></div>
        <div className="mt"><Barra valor={tot.kcal} max={metas.kcal} /></div>
        <div className="grade3 mt peq">
          <div>Proteína <b className="num">{r0(tot.p)}/{metas.p}g</b><Barra valor={tot.p} max={metas.p} cor="#3ddc84" /></div>
          <div>Carbo <b className="num">{r0(tot.c)}/{metas.c}g</b><Barra valor={tot.c} max={metas.c} cor="#4da3ff" /></div>
          <div>Gordura <b className="num">{r0(tot.g)}/{metas.g}g</b><Barra valor={tot.g} max={metas.g} cor="#f5c542" /></div>
        </div>
      </Link>

      {objetivos.length > 0 && (
        <div className="card">
          <h3>🎯 Próximos objetivos</h3>
          {objetivos.map(e => {
            const p = progresso.get(e.id)
            const meta = metaDe(e)
            const un = e.tipo === 'tempo' ? 's' : ''
            return (
              <Link key={e.id} to={'/exercicios/' + e.id} className="item">
                <span>{TRILHAS[e.trilha].icone}</span>
                <div className="cresce">
                  <div>{e.nome}</div>
                  <div className="sub peq">meta {meta.series}×{meta.valor}{un}{p?.totalSeries ? ` · recorde ${p.melhor}${un}` : ' · ainda não feito'}</div>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {semBackup && (
        <Link to="/perfil" className="card" style={{ display: 'block', color: 'inherit' }}>
          💾 <b>Faça um backup</b>
          <div className="sub peq">Seus dados ficam só neste aparelho. Exporte um backup a cada 1–2 semanas.</div>
        </Link>
      )}
    </div>
  )
}
