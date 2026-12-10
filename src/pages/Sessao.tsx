import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { MidiaExercicio } from '../components/Midia'
import { ExercicioInfo } from '../components/ExercicioInfo'
import { Icone } from '../components/Icone'
import { SeletorExercicio } from '../components/SeletorExercicio'
import { Barra, Modal, Stepper } from '../components/ui'
import { db, salvarConfig, useConfig } from '../db'
import { useMapaExercicios } from '../lib/exercicios'
import {
  adicionarItem, ajustarDescanso, ajustarUltima, descartarSessao, encerrarSessao, fimDescanso, iniciarSerie,
  irPara, itemCompleto, mudarSeries, removerSerie, salvarReps, terminarSerie, todosCompletos,
} from '../lib/sessao'
import { agendarFimDescanso, cancelarFimDescanso, manterTelaLigada } from '../lib/nativo'
import { relogio } from '../lib/util'
import { bipe, escutar, falar, vozSuportada, type Comando } from '../lib/voz'
import type { Sessao as TSessao } from '../types'

function useAgora(ms = 250) {
  const [agora, setAgora] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return agora
}

function useWakeLock() {
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null
    const pedir = async () => {
      try {
        lock = await (navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen') ?? null
      } catch { /* sem suporte */ }
    }
    pedir()
    manterTelaLigada(true)
    const vis = () => document.visibilityState === 'visible' && pedir()
    document.addEventListener('visibilitychange', vis)
    return () => {
      document.removeEventListener('visibilitychange', vis)
      lock?.release().catch(() => {})
      manterTelaLigada(false)
    }
  }, [])
}

export default function Sessao() {
  const res = useLiveQuery(async () => ({ s: await db.sessoes.where('status').equals('ativa').first() }), [])
  if (!res) return <p className="sub">Carregando…</p>
  if (!res.s) return <Navigate to="/treino" replace />
  return <SessaoAtiva s={res.s} />
}

function SessaoAtiva({ s }: { s: TSessao }) {
  const nav = useNavigate()
  const cfg = useConfig()
  const mapa = useMapaExercicios()
  const agora = useAgora()
  useWakeLock()

  const [reps, setReps] = useState(s.reps)
  const [verInfo, setVerInfo] = useState(false)
  const [addEx, setAddEx] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [verLista, setVerLista] = useState(false)
  const [ouvido, setOuvido] = useState('')
  const [erroVoz, setErroVoz] = useState('')

  const item = s.itens[s.idx]
  const ex = item ? mapa.get(item.exId) : undefined
  const decorrido = (agora - s.faseInicio) / 1000
  const restante = s.descansoAlvo - decorrido
  const acabou = todosCompletos(s)
  const ultimaSerie = s.ultima ? s.itens[s.ultima[0]]?.feitas[s.ultima[1]] : undefined
  const exUltima = s.ultima ? mapa.get(s.itens[s.ultima[0]]?.exId) : undefined

  // zera o contador local ao mudar de fase
  useEffect(() => { setReps(s.reps) }, [s.faseInicio]) // eslint-disable-line react-hooks/exhaustive-deps

  const fala = (t: string) => cfg.falar && falar(t)

  /* ---- ações ---- */
  // evita registrar duas vezes se apertar/falar repetido antes do banco atualizar
  const trava = useRef(0)
  const travar = () => {
    if (trava.current === s.faseInicio) return false
    trava.current = s.faseInicio
    return true
  }
  const acoes = {
    iniciar: () => {
      if (!item || s.fase === 'execucao' || itemCompleto(s, s.idx) || !travar()) return
      bipe(1, 660)
      fala('Valendo!')
      iniciarSerie(s)
    },
    parar: () => {
      if (s.fase !== 'execucao' || !travar()) return
      bipe(2, 520)
      const n = ex?.tipo !== 'tempo' ? reps : 0
      terminarSerie(s, ex, reps)
      fala(n ? `${n} repetições. Descansa.` : 'Descansa.')
    },
    pular: () => { if (s.fase === 'descanso' && travar()) fimDescanso(s) },
  }
  const acoesRef = useRef(acoes)
  acoesRef.current = acoes
  const sRef = useRef(s)
  sRef.current = s

  /* ---- bipe de ritmo: um bipe = uma repetição; na meta a série termina sozinha ---- */
  const ritmo = cfg.ritmo ?? 3
  const comBipe = s.fase === 'execucao' && ex?.tipo === 'reps' && ritmo > 0 && !!item
  const [contagem, setContagem] = useState(0)
  useEffect(() => {
    if (!comBipe || !item) return
    const alvo = item.alvo
    let t: ReturnType<typeof setTimeout>
    const proximo = () => {
      const k = Math.floor((Date.now() - s.faseInicio) / (ritmo * 1000)) // reps já feitas
      setContagem(Math.min(k, alvo))
      if (k >= alvo) return
      const quando = s.faseInicio + (k + 1) * ritmo * 1000
      t = setTimeout(() => {
        const n = k + 1
        setContagem(n)
        setReps(n)
        if (n >= alvo) {
          bipe(2, 990)
          setTimeout(() => acoesRef.current.parar(), 500)
        } else {
          bipe(1, n === alvo - 1 ? 990 : 780)
          proximo()
        }
      }, Math.max(0, quando - Date.now()))
    }
    proximo()
    return () => clearTimeout(t)
  }, [comBipe, s.faseInicio, ritmo, item?.alvo]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- fim automático do descanso + bipes 3-2-1 ---- */
  const ultimoBipe = useRef(-1)
  const fimFeito = useRef(0)
  useEffect(() => {
    if (s.fase !== 'descanso') return
    const seg = Math.ceil(restante)
    if (seg <= 3 && seg >= 1 && ultimoBipe.current !== seg) {
      ultimoBipe.current = seg
      bipe(1, 740)
    }
    if (restante <= 0 && fimFeito.current !== s.faseInicio) {
      fimFeito.current = s.faseInicio
      ultimoBipe.current = -1
      const it = s.itens[s.idx]
      const e = it && mapa.get(it.exId)
      bipe(3, 990)
      if (it && e) fala(`Descanso acabou. ${e.nome}, série ${it.feitas.length + 1} de ${it.series}`)
      fimDescanso(s)
    }
  }, [agora]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- aviso quando bate o tempo alvo (exercício de tempo) ---- */
  const avisouAlvo = useRef(0)
  useEffect(() => {
    if (s.fase === 'execucao' && ex?.tipo === 'tempo' && item && decorrido >= item.alvo && avisouAlvo.current !== s.faseInicio) {
      avisouAlvo.current = s.faseInicio
      bipe(3, 990)
      fala('Tempo! Pode parar.')
    }
  }, [agora]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- no app Android: notificação quando o descanso acabar (funciona com a tela apagada) ---- */
  useEffect(() => {
    if (s.fase !== 'descanso') { cancelarFimDescanso(); return }
    const it = s.itens[s.idx]
    const e = it && mapa.get(it.exId)
    agendarFimDescanso(s.faseInicio + s.descansoAlvo * 1000, e && it ? `${e.nome} · série ${it.feitas.length + 1} de ${it.series}` : 'Hora da próxima série!')
  }, [s.fase, s.faseInicio, s.descansoAlvo]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { cancelarFimDescanso() }, [])

  /* ---- comandos de voz ---- */
  useEffect(() => {
    if (!cfg.voz) return
    setErroVoz('')
    const parar = escutar(
      (c: Comando) => {
        const a = acoesRef.current
        const atual = sRef.current
        if (c.tipo === 'iniciar') a.iniciar()
        else if (c.tipo === 'parar') a.parar()
        else if (c.tipo === 'pular') a.pular()
        else if (c.tipo === 'encerrar') setConfirmar(true)
        else if (c.tipo === 'reps') {
          if (atual.fase === 'execucao') { setReps(c.n); salvarReps(atual.id, c.n) }
          else ajustarUltima(atual, c.n).then(() => falar(`Anotado: ${c.n}`))
        }
      },
      t => setOuvido(t),
      e => setErroVoz(e),
    )
    return parar
  }, [cfg.voz])

  const encerrar = async () => {
    // navega antes: assim que a sessão deixa de estar ativa, esta tela redirecionaria para /treino
    nav('/treino/historico/' + s.id, { replace: true })
    await encerrarSessao(s)
    fala('Treino encerrado. Mandou bem!')
  }

  const un = ex?.tipo === 'tempo' ? 's' : ' reps'
  const feitasTotal = s.itens.reduce((a, i) => a + i.feitas.length, 0)
  const seriesTotal = s.itens.reduce((a, i) => a + i.series, 0)
  const ajusteUltima = ultimaSerie && exUltima?.tipo === 'reps' && (
    <div className="entre mt">
      <span className="sub">Reps da última série</span>
      <Stepper valor={ultimaSerie.valor} mudar={v => ajustarUltima(s, v)} />
    </div>
  )

  return (
    <div className="foco">
      {/* topo: nome, tempo total, voz, sair */}
      <div className="entre">
        <span className="sub trunc cresce">{s.nome}</span>
        <span className="num" style={{ fontWeight: 600 }}>{relogio((agora - s.inicio) / 1000)}</span>
        {vozSuportada() && (
          <button className={'btn icone fantasma' + (cfg.voz ? ' ouvindo' : '')} aria-label="Comandos de voz" onClick={() => salvarConfig({ voz: !cfg.voz })}>
            <Icone nome="microfone" />
          </button>
        )}
        <button className="btn icone fantasma" aria-label="Encerrar treino" onClick={() => setConfirmar(true)}><Icone nome="fechar" /></button>
      </div>
      {cfg.voz && (
        <p className="peq sub" style={{ margin: 0 }}>
          <span className="voz-ind">ouvindo</span> “começar”, “parar”, “pular”{ouvido && <> · ouvi: “{ouvido}”</>}
        </p>
      )}
      {erroVoz && <p className="peq" style={{ color: 'var(--vermelho)' }}>{erroVoz}</p>}
      <div className="barra" style={{ marginTop: 10 }}><div style={{ width: (seriesTotal ? (feitasTotal / seriesTotal) * 100 : 0) + '%' }} /></div>

      <div className="foco-meio">
        {!s.itens.length && (
          <>
            <div className="titulo-heroi">Treino livre</div>
            <p className="sub">Adicione o primeiro exercício.</p>
          </>
        )}

        {acabou && (
          <>
            <div className="rotulo">Concluído</div>
            <div className="titulo-heroi">Todas as séries feitas</div>
            <p className="sub">{feitasTotal} séries em {relogio((agora - s.inicio) / 1000)}</p>
            {ajusteUltima}
          </>
        )}

        {s.fase === 'descanso' && !acabou && (
          <>
            <div className="rotulo">Descanso</div>
            <div className="enorme" style={{ color: 'var(--azul)' }}>{relogio(Math.max(0, restante))}</div>
            <div className="barra mt"><div style={{ width: Math.min(100, ((s.descansoAlvo - restante) / (s.descansoAlvo || 1)) * 100) + '%', background: 'var(--azul)' }} /></div>
            {item && ex && <p className="sub mt">A seguir: <b style={{ color: 'var(--texto)' }}>{ex.nome}</b> · série {item.feitas.length + 1} de {item.series}</p>}
            {item && ex && item.feitas.length === 0 && <MidiaExercicio ex={ex} />}
            {ajusteUltima}
          </>
        )}

        {item && ex && !acabou && s.fase !== 'descanso' && (
          <>
            <MidiaExercicio ex={ex} />
            <div className="rotulo">Exercício {s.idx + 1} de {s.itens.length}</div>
            <div className="titulo-heroi">{ex.nome}</div>
            <div className="pontos">
              {Array.from({ length: item.series }, (_, i) => <i key={i} className={i < item.feitas.length ? 'on' : i === item.feitas.length ? 'atual' : ''} />)}
            </div>
            <div className="sub">Série {Math.min(item.feitas.length + 1, item.series)} de {item.series} · meta {item.alvo}{un}</div>
            <button className="link" style={{ marginTop: 6 }} onClick={() => setVerInfo(true)}>Ver passo a passo</button>

            {s.fase === 'execucao' && (
              comBipe ? (
                <div className="mt">
                  <div className="enorme" style={{ color: 'var(--pri)' }}>{contagem}<span className="sub" style={{ fontSize: '1.6rem' }}> / {item.alvo}</span></div>
                  <div className="sub peq">uma repetição a cada bipe · {relogio(decorrido)}</div>
                </div>
              ) : (
                <div className="mt">
                  <div className="enorme" style={{ color: 'var(--pri)', fontSize: '3.2rem' }}>{relogio(decorrido)}</div>
                  {ex.tipo === 'tempo' && <div className="mt"><Barra valor={decorrido} max={item.alvo} /></div>}
                </div>
              )
            )}
            {ex.tipo === 'reps' && (
              <div className="ritmo">
                <span className="sub peq">Bipe</span>
                {[0, 2, 3, 4, 5].map(r => (
                  <button key={r} className={'chip' + (ritmo === r ? ' on' : '')} onClick={() => salvarConfig({ ritmo: r })}>{r ? r + 's' : 'sem'}</button>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* ação principal sempre no mesmo lugar */}
      <div className="foco-base">
        {!s.itens.length && <button className="btn pri gg bloco" onClick={() => setAddEx(true)}>Adicionar exercício</button>}
        {acabou && (
          <div className="grade2">
            <button className="btn gg" onClick={() => setAddEx(true)}>+ Exercício</button>
            <button className="btn pri gg" onClick={() => setConfirmar(true)}>Encerrar</button>
          </div>
        )}
        {!acabou && s.fase === 'descanso' && (
          <div className="grade3">
            <button className="btn gg" onClick={() => ajustarDescanso(s, -15)}>−15s</button>
            <button className="btn azul gg" onClick={acoes.pular}>Pular</button>
            <button className="btn gg" onClick={() => ajustarDescanso(s, 15)}>+15s</button>
          </div>
        )}
        {!acabou && item && s.fase === 'pronto' && <button className="btn pri gg bloco" onClick={acoes.iniciar}>Iniciar série</button>}
        {!acabou && item && s.fase === 'execucao' && <button className="btn vermelho gg bloco" onClick={acoes.parar}>Terminei a série</button>}
        {s.itens.length > 0 && (
          <button className="link" onClick={() => setVerLista(true)}>Ver todos os exercícios ({s.itens.filter((_, i) => itemCompleto(s, i)).length}/{s.itens.length})</button>
        )}
      </div>

      <Modal aberto={verLista} fechar={() => setVerLista(false)} titulo="Exercícios do treino">
        <div className="lista">
          {s.itens.map((it, i) => {
            const e = mapa.get(it.exId)
            const atual = i === s.idx && !acabou
            return (
              <div key={i} className="item" style={{ alignItems: 'flex-start', opacity: itemCompleto(s, i) && !atual ? 0.55 : 1 }}>
                <div className="cresce" onClick={() => { irPara(s, i); setVerLista(false) }} style={{ cursor: 'pointer' }}>
                  <div style={{ fontWeight: atual ? 700 : 500, color: atual ? 'var(--pri)' : undefined }}>
                    {itemCompleto(s, i) ? '✓ ' : ''}{e?.nome ?? it.exId}
                  </div>
                  <div className="sub peq">{it.feitas.length}/{it.series} séries · meta {it.alvo}{e?.tipo === 'tempo' ? 's' : ''}</div>
                  {it.feitas.length > 0 && (
                    <div className="linha wrap" style={{ gap: 4, marginTop: 6 }}>
                      {it.feitas.map((f, j) => (
                        <span key={j} className="tag" onClick={ev => { ev.stopPropagation(); if (confirm('Apagar esta série?')) removerSerie(s, i, j) }}>
                          {f.valor}{e?.tipo === 'tempo' ? 's' : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <Stepper valor={it.series} mudar={v => mudarSeries(s, i, v)} min={1} />
              </div>
            )
          })}
        </div>
        <button className="btn bloco mt" onClick={() => { setVerLista(false); setAddEx(true) }}>+ Adicionar exercício</button>
        <p className="sub peq centro">Toque num exercício para ir até ele. Toque numa série para apagá-la.</p>
      </Modal>

      <Modal aberto={verInfo} fechar={() => setVerInfo(false)} titulo={ex?.nome}>
        {ex && <ExercicioInfo ex={ex} compacto />}
      </Modal>
      <SeletorExercicio aberto={addEx} fechar={() => setAddEx(false)} escolher={e => adicionarItem(s, e)} />
      <Modal aberto={confirmar} fechar={() => setConfirmar(false)} titulo="Encerrar treino?">
        <p>Duração: <b>{relogio((agora - s.inicio) / 1000)}</b> · {feitasTotal} séries feitas</p>
        {s.fase === 'execucao' && <p className="sub">A série em andamento não será salva.</p>}
        <button className="btn pri bloco gg mt" onClick={encerrar}>Salvar e encerrar</button>
        <button className="btn perigo bloco mt" onClick={async () => { if (confirm('Descartar o treino inteiro sem salvar?')) { await descartarSessao(s); nav('/treino') } }}>
          Descartar sem salvar
        </button>
      </Modal>
    </div>
  )
}
