import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icone } from '../components/Icone'
import { Modal, Topo } from '../components/ui'
import { db, salvarConfig, useConfig, useSessaoAtiva } from '../db'
import { DIAS_CURTO, DIAS_LETRA, DIAS_NOME, diaSemana, minutos, semanaDoPlano, sigla, tempoTreino, temPlano, treinosDoDia } from '../lib/plano'
import { iniciarSessao } from '../lib/sessao'
import { hoje, relogio, uid } from '../lib/util'
import type { Treino } from '../types'

export default function Treinos() {
  const nav = useNavigate()
  const cfg = useConfig()
  const treinos = useLiveQuery(() => db.treinos.orderBy('criado').toArray(), []) ?? []
  const sessoes = useLiveQuery(() => db.sessoes.where('status').equals('finalizada').toArray(), []) ?? []
  const ativa = useSessaoAtiva()
  const [menu, setMenu] = useState<Treino>()
  const [dia, setDia] = useState<number>()
  const [ajuda, setAjuda] = useState(false)

  const hojeDia = diaSemana()
  const semanaPlano = semanaDoPlano(cfg.planoInicio)

  const comecar = async (t?: Treino) => {
    await iniciarSessao(t)
    nav('/treino/sessao')
  }

  /** liga/desliga um dia num treino; a 1ª vez que monta o plano, marca o início dele */
  const alternarDia = async (t: Treino, d: number) => {
    const dias = t.dias?.includes(d) ? t.dias.filter(x => x !== d) : [...(t.dias ?? []), d].sort()
    await db.treinos.update(t.id, { dias })
    if (!cfg.planoInicio && dias.length) await salvarConfig({ planoInicio: hoje() })
  }

  const duplicar = async (t: Treino) => {
    await db.treinos.put({ ...t, id: uid(), nome: t.nome + ' (cópia)', criado: Date.now(), dias: [] })
    setMenu(undefined)
  }

  const apagar = async (t: Treino) => {
    if (!confirm(`Apagar o treino "${t.nome}"? O histórico dos treinos já feitos continua salvo.`)) return
    await db.treinos.delete(t.id)
    setMenu(undefined)
  }

  // menu aberto sempre com a versão atualizada do treino
  const menuT = menu && treinos.find(t => t.id === menu.id)

  return (
    <div>
      <Topo titulo="Treino" direita={<Link className="btn icone fantasma" to="/treino/historico" aria-label="Histórico"><Icone nome="historico" tam={22} /></Link>} />

      {ativa && (
        <Link to="/treino/sessao" className="aviso" style={{ borderColor: 'rgba(198,244,50,.35)' }}>
          <Icone nome="play" /><span className="cresce">Em andamento: {ativa.nome} · {relogio((Date.now() - ativa.inicio) / 1000)}</span><Icone nome="chevron" />
        </Link>
      )}

      {/* plano da semana */}
      <div className="entre" style={{ marginTop: 8 }}>
        <div className="secao" style={{ margin: 0 }}>Minha semana</div>
        <button className="btn icone fantasma" aria-label="Como funciona o plano" onClick={() => setAjuda(true)}><Icone nome="info" tam={20} /></button>
      </div>
      <div className="plano">
        {DIAS_LETRA.map((_, d) => {
          const doDia = treinosDoDia(treinos, d)
          return (
            <button key={d} className={'plano-dia' + (d === hojeDia ? ' hoje' : '') + (doDia.length ? ' tem' : '')} onClick={() => setDia(d)}>
              <span className="plano-letra">{DIAS_CURTO[d]}</span>
              <span className="plano-treino">{doDia.length ? doDia.map(sigla).join('+') : '–'}</span>
            </button>
          )
        })}
      </div>
      <p className="sub peq" style={{ margin: '8px 0 0' }}>
        {temPlano(treinos)
          ? <>Repete toda semana{semanaPlano > 0 && <> · <b style={{ color: 'var(--texto)' }}>semana {semanaPlano}</b> deste plano</>}. Toque num dia para mudar.</>
          : 'Toque num dia para escolher o treino dele. O plano se repete toda semana.'}
      </p>

      {/* treinos */}
      <div className="entre" style={{ marginTop: 24, marginBottom: 10 }}>
        <div className="secao" style={{ margin: 0 }}>Meus treinos</div>
        <div className="linha" style={{ gap: 6 }}>
          <Link className="btn mini" to="/treino/sugestoes"><Icone nome="livro" tam={16} /> Sugestões</Link>
          <Link className="btn mini" to="/treino/novo"><Icone nome="mais" tam={16} /> Novo</Link>
        </div>
      </div>
      <div className="card lista" style={{ padding: '4px 16px' }}>
        {treinos.map(t => {
          const tempo = tempoTreino(t, sessoes)
          return (
            <div className="item" key={t.id}>
              <span className="sigla">{sigla(t)}</span>
              <button className="item-btn cresce" style={{ minWidth: 0 }} onClick={() => setMenu(t)}>
                <div className="trunc" style={{ fontWeight: 600 }}>{t.nome}</div>
                <div className="sub peq">
                  <Icone nome="relogio" tam={12} /> {tempo.real ? `média ${minutos(tempo.seg)}` : `≈ ${minutos(tempo.seg)}`} · {t.itens.length} exercícios
                </div>
                <div className="peq" style={{ color: t.dias?.length ? 'var(--pri)' : 'var(--sub)' }}>
                  {t.dias?.length ? t.dias.map(d => DIAS_CURTO[d]).join(' · ') : 'Sem dia fixo'}
                </div>
              </button>
              <button className="btn icone fantasma" aria-label={'Opções de ' + t.nome} onClick={() => setMenu(t)}><Icone nome="menu" tam={22} /></button>
            </div>
          )
        })}
        {!treinos.length && <p className="sub centro">Nenhum treino ainda. Toque em “Novo”.</p>}
      </div>

      <div className="card lista" style={{ padding: '4px 16px' }}>
        {!ativa && (
          <button className="item item-btn" onClick={() => comecar()}>
            <Icone nome="play" /><span className="cresce">Treino livre <span className="sub peq">· escolhe na hora</span></span><Icone nome="chevron" />
          </button>
        )}
        <Link className="item" to="/exercicios"><Icone nome="livro" /><span className="cresce">Exercícios</span><Icone nome="chevron" /></Link>
      </div>

      {/* menu do treino */}
      <Modal aberto={!!menuT} fechar={() => setMenu(undefined)} titulo={menuT?.nome}>
        {menuT && (
          <>
            {(() => { const tp = tempoTreino(menuT, sessoes); return (
              <p className="sub" style={{ marginTop: 0 }}>
                {menuT.itens.length} exercícios · {menuT.itens.reduce((a, i) => a + i.series, 0)} séries ·{' '}
                {tp.real ? `média de ${minutos(tp.seg)} (${tp.vezes}× feito)` : `≈ ${minutos(tp.seg)} (estimado)`}
              </p>
            ) })()}
            {!ativa && <button className="btn pri gg bloco" onClick={() => comecar(menuT)}><Icone nome="play" tam={18} /> Começar agora</button>}

            <div className="sub peq" style={{ margin: '18px 0 8px' }}>Dias da semana deste treino</div>
            <div className="dias-chips">
              {DIAS_CURTO.map((n, d) => (
                <button key={d} className={'chip' + (menuT.dias?.includes(d) ? ' on' : '')} onClick={() => alternarDia(menuT, d)}>{n}</button>
              ))}
            </div>

            <div className="lista mt">
              <Link className="item" to={'/treino/editar/' + menuT.id}><Icone nome="editar" /><span className="cresce">Editar exercícios</span><Icone nome="chevron" /></Link>
              <button className="item item-btn" onClick={() => duplicar(menuT)}><Icone nome="copiar" /><span className="cresce">Duplicar</span></button>
              <button className="item item-btn" style={{ color: 'var(--vermelho)' }} onClick={() => apagar(menuT)}><Icone nome="lixo" /><span className="cresce">Apagar treino</span></button>
            </div>
          </>
        )}
      </Modal>

      {/* escolher treino de um dia */}
      <Modal aberto={dia !== undefined} fechar={() => setDia(undefined)} titulo={dia !== undefined ? 'Toda ' + DIAS_NOME[dia] : ''}>
        {dia !== undefined && (
          <>
            <p className="sub" style={{ marginTop: 0 }}>Marque o que você treina nesse dia. Pode marcar mais de um.</p>
            <div className="lista">
              {treinos.map(t => {
                const on = !!t.dias?.includes(dia)
                return (
                  <button key={t.id} className="item item-btn" onClick={() => alternarDia(t, dia)}>
                    <span className={'caixa' + (on ? ' on' : '')}>{on && <Icone nome="check" tam={14} />}</span>
                    <span className="cresce">{t.nome}</span>
                  </button>
                )
              })}
            </div>
            <p className="sub peq">Sem nada marcado = dia de descanso.</p>
            <button className="btn pri bloco" onClick={() => setDia(undefined)}>Pronto</button>
          </>
        )}
      </Modal>

      <Modal aberto={ajuda} fechar={() => setAjuda(false)} titulo="Como funciona">
        <div className="col" style={{ gap: 12 }}>
          <p style={{ margin: 0 }}><b>Treino</b> é uma lista de exercícios (ex.: “A · Empurrar”).</p>
          <p style={{ margin: 0 }}><b>Minha semana</b> diz qual treino cai em cada dia. Ela se <b>repete toda semana</b>, mês após mês.</p>
          <p style={{ margin: 0 }}>Você pode fazer <b>mais de um treino no mesmo dia</b>, ou treinar num dia de descanso: é só começar pelo menu do treino.</p>
          <p style={{ margin: 0 }}>Quando o corpo se acostumar (em geral depois de <b>6 a 8 semanas</b>), troque os treinos e reinicie a contagem de semanas.</p>
          {cfg.planoInicio && (
            <button className="btn bloco" onClick={async () => { await salvarConfig({ planoInicio: hoje() }); setAjuda(false) }}>
              Troquei de plano: recomeçar da semana 1
            </button>
          )}
        </div>
      </Modal>
    </div>
  )
}
