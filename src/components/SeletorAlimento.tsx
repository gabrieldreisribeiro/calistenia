import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../db'
import { nutrientesDe, somar, useAlimentos } from '../lib/alimentos'
import { norm, r0, r1 } from '../lib/util'
import type { Alimento, Refeicao } from '../types'
import { Modal } from './ui'

export function MacrosLinha({ kcal, p, c, g }: { kcal: number; p: number; c: number; g: number }) {
  return (
    <span className="sub peq num">
      {r0(kcal)} kcal · P {r1(p)} · C {r1(c)} · G {r1(g)}
    </span>
  )
}

/** escolher alimento + quantidade (ou uma refeição pronta) */
export function SeletorAlimento({
  aberto, fechar, escolher, escolherRefeicao,
}: {
  aberto: boolean
  fechar: () => void
  escolher: (a: Alimento, g: number) => void
  escolherRefeicao?: (r: Refeicao) => void
}) {
  const todos = useAlimentos()
  const refeicoes = useLiveQuery(() => db.refeicoes.toArray(), []) ?? []
  const recentesQ = useLiveQuery(async () => {
    const ult = await db.diario.reverse().limit(60).toArray()
    return [...new Set(ult.map(e => e.alimentoId))].slice(0, 12)
  }, [])
  const recentes = useMemo(() => recentesQ ?? [], [recentesQ])
  const [busca, setBusca] = useState('')
  const [aba, setAba] = useState<'alimentos' | 'refeicoes'>('alimentos')
  const [sel, setSel] = useState<Alimento>()
  const [g, setG] = useState(100)

  const lista = useMemo(() => {
    if (!busca.trim()) return recentes.map(id => todos.find(a => a.id === id)).filter(Boolean) as Alimento[]
    const termos = norm(busca).split(/\s+/).filter(Boolean)
    return todos.filter(a => { const n = norm(a.nome); return termos.every(t => n.includes(t)) }).slice(0, 80)
  }, [busca, todos, recentes])

  const fecharTudo = () => { setSel(undefined); setBusca(''); fechar() }

  if (sel) {
    const n = somar([{ g, n: nutrientesDe(sel) }])
    const rapidos = [sel.porcao?.g, 50, 100, 150, 200, 300].filter((v, i, arr): v is number => !!v && arr.indexOf(v) === i)
    return (
      <Modal aberto={aberto} fechar={fecharTudo} titulo={sel.nome}>
        <p className="sub peq">{sel.cat}{sel.porcao ? ` · 1 ${sel.porcao.nome} = ${sel.porcao.g} g` : ''}</p>
        <label className="campo mt">Quantidade (g)
          <input type="number" inputMode="decimal" value={g} onChange={e => setG(Number(e.target.value) || 0)} autoFocus />
        </label>
        <div className="chips mt">{rapidos.map(v => <button key={v} className={'chip' + (g === v ? ' on' : '')} onClick={() => setG(v)}>{v} g</button>)}</div>
        <div className="grade2 mt">
          <div className="stat"><b>{r0(n.kcal)}</b><span>kcal</span></div>
          <div className="stat"><b>{r1(n.p)} g</b><span>proteína</span></div>
          <div className="stat"><b>{r1(n.c)} g</b><span>carboidrato</span></div>
          <div className="stat"><b>{r1(n.g)} g</b><span>gordura</span></div>
        </div>
        <div className="grade2 mt">
          <button className="btn" onClick={() => setSel(undefined)}>← Voltar</button>
          <button className="btn pri" onClick={() => { escolher(sel, g); fecharTudo() }}>Adicionar</button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal aberto={aberto} fechar={fecharTudo} titulo="Adicionar">
      {escolherRefeicao && (
        <div className="grade2" style={{ marginBottom: 10 }}>
          <button className={'btn' + (aba === 'alimentos' ? ' pri' : '')} onClick={() => setAba('alimentos')}>Alimentos</button>
          <button className={'btn' + (aba === 'refeicoes' ? ' pri' : '')} onClick={() => setAba('refeicoes')}>Refeições prontas</button>
        </div>
      )}
      {aba === 'alimentos' ? (
        <>
          <input placeholder="Buscar: arroz, frango, ovo, banana…" value={busca} onChange={e => setBusca(e.target.value)} autoFocus />
          {!busca && <p className="sub peq">{recentes.length ? 'Usados recentemente:' : `Digite para buscar em ${todos.length} alimentos (Tabela TACO + seus).`}</p>}
          <div className="lista">
            {lista.map(a => (
              <button key={a.id} className="item btn fantasma" style={{ border: 0, borderBottom: '1px solid var(--borda)', borderRadius: 0, textAlign: 'left', justifyContent: 'flex-start', fontWeight: 400 }} onClick={() => { setSel(a); setG(a.porcao?.g ?? 100) }}>
                <div className="cresce">
                  <div>{a.nome}{a.custom ? ' · próprio' : ''}</div>
                  <MacrosLinha kcal={a.kcal} p={a.p} c={a.c} g={a.g} /> <span className="sub peq">/100 g</span>
                </div>
              </button>
            ))}
          </div>
          <Link to="/dieta/alimentos/novo" className="btn bloco mt" onClick={fecharTudo}>+ Cadastrar alimento que não achei</Link>
        </>
      ) : (
        <div className="lista">
          {refeicoes.map(r => {
            const t = somar(r.itens)
            return (
              <button key={r.id} className="item btn fantasma" style={{ border: 0, borderBottom: '1px solid var(--borda)', borderRadius: 0, textAlign: 'left', justifyContent: 'flex-start', fontWeight: 400 }} onClick={() => { escolherRefeicao?.(r); fecharTudo() }}>
                <div className="cresce"><div>{r.nome}</div><MacrosLinha kcal={t.kcal} p={t.p} c={t.c} g={t.g} /></div>
              </button>
            )
          })}
          {!refeicoes.length && <p className="sub centro">Nenhuma refeição montada. Crie em Dieta → Minhas refeições.</p>}
        </div>
      )}
    </Modal>
  )
}
