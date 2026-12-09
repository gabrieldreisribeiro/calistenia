import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { SeletorExercicio } from '../components/SeletorExercicio'
import { Stepper, TagNivel, Topo } from '../components/ui'
import { db, useConfig } from '../db'
import { useMapaExercicios } from '../lib/exercicios'
import { uid } from '../lib/util'
import type { ItemTreino, Treino } from '../types'

export default function TreinoEditor() {
  const { id } = useParams()
  const nav = useNavigate()
  const cfg = useConfig()
  const mapa = useMapaExercicios()
  const [nome, setNome] = useState('')
  const [itens, setItens] = useState<ItemTreino[]>([])
  const [criado, setCriado] = useState(Date.now())
  const [sel, setSel] = useState(false)

  useEffect(() => {
    if (!id) return
    db.treinos.get(id).then(t => {
      if (!t) return
      setNome(t.nome)
      setItens(t.itens)
      setCriado(t.criado)
    })
  }, [id])

  const mudar = (i: number, p: Partial<ItemTreino>) => setItens(its => its.map((it, k) => (k === i ? { ...it, ...p } : it)))
  const mover = (i: number, d: number) =>
    setItens(its => {
      const j = i + d
      if (j < 0 || j >= its.length) return its
      const c = [...its]
      ;[c[i], c[j]] = [c[j], c[i]]
      return c
    })

  const salvar = async () => {
    const t: Treino = { id: id ?? uid(), nome: nome.trim() || 'Meu treino', itens, criado }
    await db.treinos.put(t)
    nav('/treino')
  }

  return (
    <div>
      <Topo titulo={id ? 'Editar treino' : 'Montar treino'} voltar />
      <label className="campo">Nome do treino<input value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex.: Treino A — Empurrar" /></label>

      <h2>Exercícios</h2>
      {itens.map((it, i) => {
        const ex = mapa.get(it.exId)
        const tempo = ex?.tipo === 'tempo'
        return (
          <div className="card" key={i}>
            <div className="entre">
              <b className="cresce">{i + 1}. {ex?.nome ?? it.exId}</b>
              {ex && <TagNivel n={ex.nivel} />}
            </div>
            <div className="col mt">
              <div className="entre"><span className="sub">Séries</span><Stepper valor={it.series} mudar={v => mudar(i, { series: v })} min={1} /></div>
              <div className="entre"><span className="sub">{tempo ? 'Segundos' : 'Repetições'}</span><Stepper valor={it.alvo} mudar={v => mudar(i, { alvo: v })} passo={tempo ? 5 : 1} min={1} /></div>
              <div className="entre"><span className="sub">Descanso (s)</span><Stepper valor={it.descanso} mudar={v => mudar(i, { descanso: v })} passo={15} min={0} /></div>
            </div>
            <div className="linha mt">
              <button className="btn mini" onClick={() => mover(i, -1)}>↑</button>
              <button className="btn mini" onClick={() => mover(i, 1)}>↓</button>
              <span className="cresce" />
              <button className="btn mini perigo" onClick={() => setItens(its => its.filter((_, k) => k !== i))}>Remover</button>
            </div>
          </div>
        )
      })}
      <button className="btn bloco" onClick={() => setSel(true)}>+ Adicionar exercício</button>

      <button className="btn pri gg bloco mt" onClick={salvar} disabled={!itens.length}>Salvar treino</button>
      {id && (
        <button className="btn perigo bloco mt" onClick={async () => { if (confirm('Apagar este treino?')) { await db.treinos.delete(id); nav('/treino') } }}>
          Apagar treino
        </button>
      )}

      <SeletorExercicio
        aberto={sel}
        fechar={() => setSel(false)}
        escolher={ex => setItens(its => [...its, { exId: ex.id, series: 3, alvo: ex.meta?.valor ?? (ex.tipo === 'tempo' ? 30 : 10), descanso: cfg.descansoPadrao }])}
      />
    </div>
  )
}
