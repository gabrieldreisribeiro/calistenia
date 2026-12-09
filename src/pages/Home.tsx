import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icone } from '../components/Icone'
import { Modal } from '../components/ui'
import { db, useConfig, useSessaoAtiva } from '../db'
import { statusCheckin } from '../lib/checkin'
import { iniciarSessao } from '../lib/sessao'
import { dataISO, inicioSemana, relogio } from '../lib/util'
import type { Treino } from '../types'

const DIAS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']

// Uma coisa só: começar o próximo treino. O resto fica nas outras abas.
export default function Home() {
  const nav = useNavigate()
  const cfg = useConfig()
  const ativa = useSessaoAtiva()
  const treinos = useLiveQuery(() => db.treinos.orderBy('criado').toArray(), []) ?? []
  const sessoes = useLiveQuery(() => db.sessoes.where('status').equals('finalizada').sortBy('inicio'), []) ?? []
  const checkins = useLiveQuery(() => db.checkins.toArray(), []) ?? []
  const [escolher, setEscolher] = useState(false)

  // próximo da sequência: o que vem depois do último treino montado que você fez
  const ultimoMontado = [...sessoes].reverse().find(s => s.treinoId && treinos.some(t => t.id === s.treinoId))
  const iUltimo = ultimoMontado ? treinos.findIndex(t => t.id === ultimoMontado.treinoId) : -1
  const proximo = treinos.length ? treinos[(iUltimo + 1) % treinos.length] : undefined

  const ini = inicioSemana()
  const diasFeitos = new Set(sessoes.map(s => dataISO(new Date(s.inicio))))
  const semana = DIAS.map((l, i) => {
    const d = new Date(ini); d.setDate(d.getDate() + i)
    return { l, feito: diasFeitos.has(dataISO(d)), hoje: dataISO(d) === dataISO(new Date()) }
  })
  const nSemana = semana.filter(d => d.feito).length

  const st = statusCheckin(cfg.inicio, checkins)
  const semBackup = !cfg.ultimoBackup || Date.now() - cfg.ultimoBackup > 14 * 86400000
  const aviso = !st.configurado
    ? { to: '/evolucao', icone: 'calendario' as const, txt: 'Defina o dia inicial do treino' }
    : st.pendente
      ? { to: '/evolucao/checkin', icone: 'camera' as const, txt: `Check-in da semana ${st.semana + 1}` }
      : semBackup ? { to: '/perfil', icone: 'backup' as const, txt: 'Fazer backup dos dados' } : undefined

  const comecar = async (t?: Treino) => { await iniciarSessao(t); nav('/treino/sessao') }

  const h = new Date().getHours()
  const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'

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
        ) : proximo ? (
          <>
            <div className="rotulo">Próximo treino</div>
            <div className="titulo-heroi">{proximo.nome}</div>
            <div className="sub">{proximo.itens.length} exercícios · {proximo.itens.reduce((a, i) => a + i.series, 0)} séries</div>
            <button className="btn pri gg bloco" style={{ marginTop: 28 }} onClick={() => comecar(proximo)}>Começar</button>
            <button className="link" onClick={() => setEscolher(true)}>Escolher outro treino</button>
          </>
        ) : (
          <>
            <div className="rotulo">Nenhum treino montado</div>
            <button className="btn pri gg bloco" style={{ marginTop: 20 }} onClick={() => comecar()}>Treino livre</button>
            <Link className="link" to="/treino/novo">Montar um treino</Link>
          </>
        )}
      </div>

      <Link to="/treino/historico" className="semana">
        <div className="semana-dias">
          {semana.map((d, i) => (
            <div key={i} className={'dia' + (d.feito ? ' on' : '') + (d.hoje ? ' hoje' : '')}>
              <span>{d.l}</span>
              <i>{d.feito && <Icone nome="check" tam={14} />}</i>
            </div>
          ))}
        </div>
        <div className="sub peq centro">{nSemana === 0 ? 'Nenhum treino esta semana' : `${nSemana} ${nSemana === 1 ? 'treino' : 'treinos'} esta semana`}</div>
      </Link>

      {aviso && (
        <Link to={aviso.to} className="aviso" style={{ marginTop: 24 }}>
          <Icone nome={aviso.icone} /><span className="cresce">{aviso.txt}</span><Icone nome="chevron" />
        </Link>
      )}

      <Modal aberto={escolher} fechar={() => setEscolher(false)} titulo="Escolher treino">
        <div className="lista">
          {treinos.map(t => (
            <button key={t.id} className="item item-btn" onClick={() => comecar(t)}>
              <div className="cresce">
                <div>{t.nome}</div>
                <div className="sub peq">{t.itens.length} exercícios</div>
              </div>
              <Icone nome="play" tam={16} />
            </button>
          ))}
          <button className="item item-btn" onClick={() => comecar()}>
            <div className="cresce"><div>Treino livre</div><div className="sub peq">Você escolhe os exercícios na hora</div></div>
            <Icone nome="play" tam={16} />
          </button>
        </div>
      </Modal>
    </div>
  )
}
