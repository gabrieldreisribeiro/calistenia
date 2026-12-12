import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icone } from '../components/Icone'
import { Modal } from '../components/ui'
import { db, useConfig, useSessaoAtiva } from '../db'
import { statusCheckin } from '../lib/checkin'
import { statusPrograma } from '../lib/programa'
import { DIAS_LETRA, DIAS_NOME, diaSemana, feitoHoje, minutos, semanaDoPlano, sigla, tempoTreino, temPlano, treinosDoDia } from '../lib/plano'
import { iniciarSessao } from '../lib/sessao'
import { dataISO, inicioSemana, relogio } from '../lib/util'
import type { Treino } from '../types'

// Uma coisa só: o treino de hoje. O resto fica nas outras abas.
export default function Home() {
  const nav = useNavigate()
  const cfg = useConfig()
  const ativa = useSessaoAtiva()
  const treinos = useLiveQuery(() => db.treinos.orderBy('criado').toArray(), []) ?? []
  const sessoes = useLiveQuery(() => db.sessoes.where('status').equals('finalizada').sortBy('inicio'), []) ?? []
  const checkins = useLiveQuery(() => db.checkins.toArray(), []) ?? []
  const [escolher, setEscolher] = useState(false)

  const hojeDia = diaSemana()
  const plano = temPlano(treinos)
  const deHoje = plano ? treinosDoDia(treinos, hojeDia) : []
  const pendentes = deHoje.filter(t => !feitoHoje(t, sessoes))

  // sem plano: segue a sequência A → B → C a partir do último feito
  const ultimoMontado = [...sessoes].reverse().find(s => s.treinoId && treinos.some(t => t.id === s.treinoId))
  const iUltimo = ultimoMontado ? treinos.findIndex(t => t.id === ultimoMontado.treinoId) : -1
  const proximoSeq = treinos.length ? treinos[(iUltimo + 1) % treinos.length] : undefined

  const ini = inicioSemana()
  const diasFeitos = new Set(sessoes.map(s => dataISO(new Date(s.inicio))))
  const semana = DIAS_LETRA.map((l, i) => {
    const d = new Date(ini); d.setDate(d.getDate() + i)
    const previstos = plano ? treinosDoDia(treinos, i) : []
    return { l, feito: diasFeitos.has(dataISO(d)), hoje: i === hojeDia, previsto: previstos.map(sigla).join('+') }
  })
  const nSemana = sessoes.filter(s => s.inicio >= ini.getTime()).length
  const previstosSemana = plano ? treinos.reduce((a, t) => a + (t.dias?.length ?? 0), 0) : 0

  const st = statusCheckin(cfg.inicio, checkins)
  const semBackup = !cfg.ultimoBackup || Date.now() - cfg.ultimoBackup > 14 * 86400000
  const prog = statusPrograma(cfg, semanaDoPlano(cfg.planoInicio))
  const aviso = prog?.trocar
    ? { to: '/treino/sugestoes', icone: 'livro' as const, txt: `Hora de trocar de treino (${prog.semanas} semanas feitas)${prog.proximo ? ': ' + prog.proximo.nome : ''}` }
    : !treinos.some(t => t.dias?.length) && !sessoes.length
      ? { to: '/treino/sugestoes', icone: 'livro' as const, txt: 'Ver sugestões de treino para iniciantes' }
      : !st.configurado
    ? { to: '/evolucao', icone: 'calendario' as const, txt: 'Ativar check-in semanal (foto e peso)' }
    : st.pendente
      ? { to: '/evolucao/checkin', icone: 'camera' as const, txt: `Check-in da semana ${st.semana + 1}` }
      : semBackup ? { to: '/perfil', icone: 'backup' as const, txt: 'Fazer backup dos dados' } : undefined

  const comecar = async (t?: Treino) => { await iniciarSessao(t); nav('/treino/sessao') }
  const info = (t: Treino) => {
    const tp = tempoTreino(t, sessoes)
    return `${t.itens.length} exercícios · ${tp.real ? 'média ' : '≈ '}${minutos(tp.seg)}`
  }

  const h = new Date().getHours()
  const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
  const semanaPlano = semanaDoPlano(cfg.planoInicio)

  return (
    <div className="tela">
      <div className="entre">
        <span className="sub" style={{ fontSize: '1rem' }}>{saud}{cfg.nome ? ', ' + cfg.nome : ''}</span>
        <Link to="/perfil" className="btn icone fantasma" aria-label="Ajustes"><Icone nome="ajustes" tam={22} /></Link>
      </div>

      <div className="heroi">
        {ativa ? (
          <>
            <div className="rotulo">Treino em andamento</div>
            <div className="titulo-heroi">{ativa.nome}</div>
            <div className="sub num">{relogio((Date.now() - ativa.inicio) / 1000)}</div>
            <Link to="/treino/sessao" className="btn pri gg bloco" style={{ marginTop: 28 }}>Continuar</Link>
          </>
        ) : plano ? (
          pendentes.length ? (
            <>
              <div className="rotulo">Hoje · {DIAS_NOME[hojeDia]}</div>
              <div className="titulo-heroi">{pendentes[0].nome}</div>
              <div className="sub">{info(pendentes[0])}</div>
              <button className="btn pri gg bloco" style={{ marginTop: 28 }} onClick={() => comecar(pendentes[0])}>Começar</button>
              {pendentes.length > 1 && <p className="sub peq" style={{ marginBottom: 0 }}>Depois: {pendentes.slice(1).map(t => t.nome).join(', ')}</p>}
              <button className="link" onClick={() => setEscolher(true)}>Fazer outro treino</button>
            </>
          ) : deHoje.length ? (
            <>
              <div className="rotulo">Hoje · {DIAS_NOME[hojeDia]}</div>
              <div className="titulo-heroi"><span style={{ color: 'var(--pri)' }}>✓</span> Treino de hoje feito</div>
              <div className="sub">{deHoje.map(t => t.nome).join(', ')}</div>
              <button className="btn gg bloco" style={{ marginTop: 28 }} onClick={() => setEscolher(true)}>Fazer mais um treino</button>
            </>
          ) : (
            <>
              <div className="rotulo">Hoje · {DIAS_NOME[hojeDia]}</div>
              <div className="titulo-heroi">Dia de descanso</div>
              <div className="sub">Nenhum treino marcado para hoje no seu plano.</div>
              <button className="btn gg bloco" style={{ marginTop: 28 }} onClick={() => setEscolher(true)}>Treinar mesmo assim</button>
            </>
          )
        ) : proximoSeq ? (
          <>
            <div className="rotulo">Próximo treino</div>
            <div className="titulo-heroi">{proximoSeq.nome}</div>
            <div className="sub">{info(proximoSeq)}</div>
            <button className="btn pri gg bloco" style={{ marginTop: 28 }} onClick={() => comecar(proximoSeq)}>Começar</button>
            <button className="link" onClick={() => setEscolher(true)}>Escolher outro treino</button>
          </>
        ) : (
          <>
            <div className="rotulo">Nenhum treino montado</div>
            <Link className="btn pri gg bloco" style={{ marginTop: 20 }} to="/treino/novo">Montar meu primeiro treino</Link>
            <button className="link" onClick={() => comecar()}>Ou fazer um treino livre</button>
          </>
        )}
      </div>

      <Link to="/treino" className="semana">
        <div className="semana-dias">
          {semana.map((d, i) => (
            <div key={i} className={'dia' + (d.feito ? ' on' : '') + (d.hoje ? ' hoje' : '')}>
              <span>{d.l}</span>
              <i>{d.feito ? <Icone nome="check" tam={14} /> : <small>{d.previsto}</small>}</i>
            </div>
          ))}
        </div>
        <div className="sub peq centro">
          {plano
            ? <>{nSemana} de {previstosSemana} {previstosSemana === 1 ? 'treino' : 'treinos'} esta semana{semanaPlano > 0 && <> · semana {semanaPlano}{prog ? ` de ${prog.semanas}` : ''} do plano</>}</>
            : <>Sem plano semanal · <span style={{ color: 'var(--pri)' }}>toque para montar</span></>}
        </div>
      </Link>

      {aviso && (
        <Link to={aviso.to} className="aviso" style={{ marginTop: 24 }}>
          <Icone nome={aviso.icone} /><span className="cresce">{aviso.txt}</span><Icone nome="chevron" />
        </Link>
      )}

      <Modal aberto={escolher} fechar={() => setEscolher(false)} titulo="Qual treino?">
        <div className="lista">
          {treinos.map(t => (
            <button key={t.id} className="item item-btn" onClick={() => comecar(t)}>
              <span className="sigla">{sigla(t)}</span>
              <div className="cresce">
                <div>{t.nome}{feitoHoje(t, sessoes) && <span className="sub peq"> · feito hoje</span>}</div>
                <div className="sub peq">{info(t)}</div>
              </div>
              <Icone nome="play" tam={16} />
            </button>
          ))}
          <button className="item item-btn" onClick={() => comecar()}>
            <span className="sigla">+</span>
            <div className="cresce"><div>Treino livre</div><div className="sub peq">Você escolhe os exercícios na hora</div></div>
            <Icone nome="play" tam={16} />
          </button>
        </div>
      </Modal>
    </div>
  )
}
