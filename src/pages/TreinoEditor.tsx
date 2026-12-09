import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Icone } from '../components/Icone'
import { ThumbExercicio } from '../components/Midia'
import { SeletorExercicio } from '../components/SeletorExercicio'
import { Stepper, Topo } from '../components/ui'
import { db, salvarConfig, useConfig } from '../db'
import { useMapaExercicios } from '../lib/exercicios'
import { DIAS_CURTO } from '../lib/plano'
import { hoje, uid } from '../lib/util'
import type { ItemTreino, Treino } from '../types'

export default function TreinoEditor() {
  const { id } = useParams()
  const nav = useNavigate()
  const cfg = useConfig()
  const mapa = useMapaExercicios()
  const [nome, setNome] = useState('')
  const [itens, setItens] = useState<ItemTreino[]>([])
  const [dias, setDias] = useState<number[]>([])
  const [criado, setCriado] = useState(Date.now())
  const [sel, setSel] = useState(false)
  const [aberto, setAberto] = useState<number>()

  useEffect(() => {
    if (!id) return
    db.treinos.get(id).then(t => {
      if (!t) return
      setNome(t.nome)
      setItens(t.itens)
      setDias(t.dias ?? [])
      setCriado(t.criado)
    })
  }, [id])

  const mudar = (i: number, p: Partial<ItemTreino>) => setItens(its => its.map((it, k) => (k === i ? { ...it, ...p } : it)))
  const mover = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= itens.length) return
    setItens(its => { const c = [...its]; [c[i], c[j]] = [c[j], c[i]]; return c })
    setAberto(a => (a === i ? j : a))
  }

  const salvar = async () => {
    const t: Treino = { id: id ?? uid(), nome: nome.trim() || 'Meu treino', itens, criado, dias }
    await db.treinos.put(t)
    if (!cfg.planoInicio && dias.length) await salvarConfig({ planoInicio: hoje() })
    nav('/treino')
  }

  const apagar = async () => {
    if (!id || !confirm('Apagar este treino? O histórico dos treinos já feitos continua salvo.')) return
    await db.treinos.delete(id)
    nav('/treino')
  }

  return (
    <div style={{ paddingBottom: 70 }}>
      <Topo
        titulo={id ? 'Editar treino' : 'Novo treino'}
        voltar
        direita={id && <button className="btn icone fantasma" style={{ color: 'var(--vermelho)' }} aria-label="Apagar treino" onClick={apagar}><Icone nome="lixo" tam={20} /></button>}
      />

      <label className="campo">Nome<input value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex.: A · Empurrar" /></label>
      <p className="sub peq" style={{ margin: '6px 0 0' }}>Dica: comece com uma letra (A, B, C…) e ela aparece no plano da semana.</p>

      <div className="campo mt">
        <span>Dias da semana <span className="peq">(se repete toda semana; pode deixar sem)</span></span>
        <div className="dias-chips">
          {DIAS_CURTO.map((n, d) => (
            <button key={d} className={'chip' + (dias.includes(d) ? ' on' : '')} onClick={() => setDias(ds => (ds.includes(d) ? ds.filter(x => x !== d) : [...ds, d].sort()))}>{n}</button>
          ))}
        </div>
      </div>

      <div className="secao">Exercícios ({itens.length})</div>
      <div className="card lista" style={{ padding: '4px 16px' }}>
        {itens.map((it, i) => {
          const ex = mapa.get(it.exId)
          const tempo = ex?.tipo === 'tempo'
          const ab = aberto === i
          return (
            <div key={i} className="ed-item">
              <button className="item-btn entre" style={{ width: '100%' }} onClick={() => setAberto(ab ? undefined : i)}>
                {ex && <ThumbExercicio ex={ex} />}
                <span className="cresce" style={{ minWidth: 0 }}>
                  <span className="trunc" style={{ display: 'block', fontWeight: 600 }}>{i + 1}. {ex?.nome ?? it.exId}</span>
                  <span className="sub peq num">{it.series} × {it.alvo}{tempo ? 's' : ' reps'} · descanso {it.descanso}s</span>
                </span>
                <span className="sub"><Icone nome={ab ? 'cima' : 'baixo'} tam={18} /></span>
              </button>
              {ab && (
                <div className="col" style={{ padding: '10px 0 4px' }}>
                  <div className="entre"><span className="sub">Séries</span><Stepper valor={it.series} mudar={v => mudar(i, { series: v })} min={1} /></div>
                  <div className="entre"><span className="sub">{tempo ? 'Segundos' : 'Repetições'}</span><Stepper valor={it.alvo} mudar={v => mudar(i, { alvo: v })} passo={tempo ? 5 : 1} min={1} /></div>
                  <div className="entre"><span className="sub">Descanso (s)</span><Stepper valor={it.descanso} mudar={v => mudar(i, { descanso: v })} passo={15} min={0} /></div>
                  <div className="linha">
                    <button className="btn mini" disabled={i === 0} onClick={() => mover(i, -1)}><Icone nome="cima" tam={16} /> Subir</button>
                    <button className="btn mini" disabled={i === itens.length - 1} onClick={() => mover(i, 1)}><Icone nome="baixo" tam={16} /> Descer</button>
                    <span className="cresce" />
                    <button className="btn mini perigo" onClick={() => { setItens(its => its.filter((_, k) => k !== i)); setAberto(undefined) }}><Icone nome="lixo" tam={16} /> Tirar</button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
        <button className="item item-btn" style={{ color: 'var(--pri)' }} onClick={() => setSel(true)}>
          <Icone nome="mais" /><span className="cresce" style={{ fontWeight: 600 }}>Adicionar exercício</span>
        </button>
      </div>
      {itens.length > 0 && <p className="sub peq">Toque num exercício para mudar séries, repetições, descanso ou a ordem.</p>}

      <div className="rodape-fixo">
        <button className="btn pri gg bloco" onClick={salvar} disabled={!itens.length}>{itens.length ? 'Salvar treino' : 'Adicione pelo menos 1 exercício'}</button>
      </div>

      <SeletorExercicio
        aberto={sel}
        fechar={() => setSel(false)}
        escolher={ex => setItens(its => [...its, { exId: ex.id, series: 3, alvo: ex.meta?.valor ?? (ex.tipo === 'tempo' ? 30 : 10), descanso: cfg.descansoPadrao }])}
      />
    </div>
  )
}
