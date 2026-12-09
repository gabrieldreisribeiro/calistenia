import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ExercicioInfo } from '../components/ExercicioInfo'
import { SeletorExercicio } from '../components/SeletorExercicio'
import { Barra, Modal, Stepper } from '../components/ui'
import { db, salvarConfig, useConfig } from '../db'
import { useMapaExercicios } from '../lib/exercicios'
import {
  adicionarItem, ajustarDescanso, ajustarUltima, descartarSessao, encerrarSessao, fimDescanso, iniciarSerie,
  irPara, itemCompleto, mudarSeries, removerSerie, salvarReps, terminarSerie, todosCompletos,
} from '../lib/sessao'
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
    const vis = () => document.visibilityState === 'visible' && pedir()
    document.addEventListener('visibilitychange', vis)
    return () => {
      document.removeEventListener('visibilitychange', vis)
      lock?.release().catch(() => {})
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
    tocar: () => {
      if (s.fase !== 'execucao') return
      const n = reps + 1
      setReps(n)
      navigator.vibrate?.(30)
      salvarReps(s.id, n)
    },
  }
  const acoesRef = useRef(acoes)
  acoesRef.current = acoes
  const sRef = useRef(s)
  sRef.current = s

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
      if (it && e) fala(`Bora! ${e.nome}, série ${it.feitas.length + 1} de ${it.series}`)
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
        else if (c.tipo === 'mais') a.tocar()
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

  const corFase = s.fase === 'execucao' ? ' fase-exec' : s.fase === 'descanso' ? ' fase-desc' : ''
  const un = ex?.tipo === 'tempo' ? 's' : ' reps'

  return (
    <div>
      {/* cabeçalho */}
      <div className="entre" style={{ marginBottom: 10 }}>
        <div className="cresce">
          <div className="sub peq trunc">{s.nome}</div>
          <div className="grande num">{relogio((agora - s.inicio) / 1000)}</div>
        </div>
        {vozSuportada() && (
          <button className={'btn mini' + (cfg.voz ? ' vermelho' : '')} onClick={() => salvarConfig({ voz: !cfg.voz })}>
            🎤 {cfg.voz ? 'Ouvindo' : 'Voz'}
          </button>
        )}
        <button className="btn mini perigo" onClick={() => setConfirmar(true)}>Encerrar</button>
      </div>
      {cfg.voz && (
        <p className="peq sub" style={{ marginTop: -4 }}>
          <span className="voz-ind">ouvindo</span> diga: <i>começar</i>, <i>parar</i>, <i>pular</i>, <i>fiz 12</i>, <i>encerrar treino</i>
          {ouvido && <> · ouvi: “{ouvido}”</>}
        </p>
      )}
      {erroVoz && <p className="peq" style={{ color: 'var(--vermelho)' }}>{erroVoz}</p>}

      {/* sem exercícios */}
      {!s.itens.length && (
        <div className="card centro">
          <p>Treino livre: adicione o primeiro exercício.</p>
          <button className="btn pri bloco mt" onClick={() => setAddEx(true)}>+ Adicionar exercício</button>
        </div>
      )}

      {/* exercício atual */}
      {item && ex && !acabou && (
        <div className={'card' + corFase}>
          <div className="entre">
            <div className="cresce">
              <h2 style={{ margin: 0 }}>{ex.nome}</h2>
              <div className="sub">
                Série {Math.min(item.feitas.length + 1, item.series)} de {item.series} · meta {item.alvo}{un}
              </div>
            </div>
            <button className="btn mini" onClick={() => setVerInfo(true)}>ℹ️ Execução</button>
          </div>
          {ex.prepara.length > 0 && (
            <p className="peq sub">🚀 Te prepara para: {ex.prepara.map(id => mapa.get(id)?.nome).filter(Boolean).join(', ')}</p>
          )}

          {s.fase === 'pronto' && (
            <div className="mt">
              <button className="btn pri gg bloco" onClick={acoes.iniciar}>▶ INICIAR SÉRIE</button>
            </div>
          )}

          {s.fase === 'execucao' && (
            <div className="mt col">
              <div className="centro">
                <div className="sub peq">{ex.tipo === 'tempo' ? 'segurando' : 'tempo da série'}</div>
                <div className="enorme" style={{ color: 'var(--pri)' }}>{relogio(decorrido)}</div>
                {ex.tipo === 'tempo' && <div className="mt"><Barra valor={decorrido} max={item.alvo} /></div>}
              </div>
              {ex.tipo === 'reps' && (
                <div className="toque" onClick={acoes.tocar}>
                  <div className="enorme">{reps}</div>
                  <div className="sub">toque a cada repetição</div>
                </div>
              )}
              <button className="btn vermelho gg bloco" onClick={acoes.parar}>⏹ TERMINEI A SÉRIE</button>
            </div>
          )}
        </div>
      )}

      {/* descanso */}
      {s.fase === 'descanso' && (
        <div className="card fase-desc">
          <div className="centro">
            <div className="sub">descanso</div>
            <div className="enorme" style={{ color: 'var(--azul)' }}>{relogio(Math.max(0, restante))}</div>
            <div className="mt"><Barra valor={s.descansoAlvo - restante} max={s.descansoAlvo} cor="var(--azul)" /></div>
          </div>
          <div className="grade3 mt">
            <button className="btn" onClick={() => ajustarDescanso(s, -15)}>−15s</button>
            <button className="btn azul" onClick={acoes.pular}>Pular ⏭</button>
            <button className="btn" onClick={() => ajustarDescanso(s, 15)}>+15s</button>
          </div>
          {ultimaSerie && exUltima && exUltima.tipo === 'reps' && (
            <div className="entre mt">
              <span className="sub">Reps da última série ({exUltima.nome}):</span>
              <Stepper valor={ultimaSerie.valor} mudar={v => ajustarUltima(s, v)} />
            </div>
          )}
          {item && ex && !acabou && <p className="sub mt">Próximo: <b>{ex.nome}</b> · série {item.feitas.length + 1} de {item.series}</p>}
        </div>
      )}

      {acabou && (
        <div className="card destaque centro">
          <h2>🎉 Todos os exercícios concluídos!</h2>
          {ultimaSerie && exUltima?.tipo === 'reps' && (
            <div className="entre mt">
              <span className="sub">Reps da última série:</span>
              <Stepper valor={ultimaSerie.valor} mudar={v => ajustarUltima(s, v)} />
            </div>
          )}
          <div className="grade2 mt">
            <button className="btn" onClick={() => setAddEx(true)}>+ Exercício</button>
            <button className="btn pri" onClick={() => setConfirmar(true)}>Encerrar treino</button>
          </div>
        </div>
      )}

      {/* lista de exercícios da sessão */}
      {s.itens.length > 0 && (
        <>
          <h2>Exercícios do treino</h2>
          <div className="card">
            {s.itens.map((it, i) => {
              const e = mapa.get(it.exId)
              const atual = i === s.idx && !acabou
              return (
                <div key={i} className="item" style={{ alignItems: 'flex-start', opacity: itemCompleto(s, i) && !atual ? 0.6 : 1 }}>
                  <div className="cresce" onClick={() => irPara(s, i)} style={{ cursor: 'pointer' }}>
                    <div style={{ fontWeight: atual ? 700 : 400, color: atual ? 'var(--pri)' : undefined }}>
                      {itemCompleto(s, i) ? '✅ ' : atual ? '▶ ' : ''}{e?.nome ?? it.exId}
                    </div>
                    <div className="sub peq">
                      {it.feitas.length}/{it.series} séries · meta {it.alvo}{e?.tipo === 'tempo' ? 's' : ''}
                    </div>
                    {it.feitas.length > 0 && (
                      <div className="linha wrap" style={{ gap: 4, marginTop: 4 }}>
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
          <button className="btn bloco" onClick={() => setAddEx(true)}>+ Adicionar exercício</button>
        </>
      )}

      <Modal aberto={verInfo} fechar={() => setVerInfo(false)} titulo={ex?.nome}>
        {ex && <ExercicioInfo ex={ex} compacto />}
      </Modal>
      <SeletorExercicio aberto={addEx} fechar={() => setAddEx(false)} escolher={e => adicionarItem(s, e)} />
      <Modal aberto={confirmar} fechar={() => setConfirmar(false)} titulo="Encerrar treino?">
        <p>Duração: <b>{relogio((agora - s.inicio) / 1000)}</b> · {s.itens.reduce((a, i) => a + i.feitas.length, 0)} séries feitas</p>
        {s.fase === 'execucao' && <p className="sub">A série em andamento não será salva.</p>}
        <button className="btn pri bloco gg mt" onClick={encerrar}>✔ Salvar e encerrar</button>
        <button className="btn perigo bloco mt" onClick={async () => { if (confirm('Descartar o treino inteiro sem salvar?')) { await descartarSessao(s); nav('/treino') } }}>
          Descartar sem salvar
        </button>
      </Modal>
    </div>
  )
}
