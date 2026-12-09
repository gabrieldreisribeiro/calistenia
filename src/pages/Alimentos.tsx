import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Modal, Topo } from '../components/ui'
import { NUTRI_INFO, nutrientesDe, somar, useAlimentos } from '../lib/alimentos'
import { norm, r0, r1 } from '../lib/util'
import { NUTRI_KEYS, type Alimento, type NK } from '../types'

const ORDENS: { k: NK | 'nome'; nome: string }[] = [
  { k: 'nome', nome: 'A–Z' }, { k: 'p', nome: '+ Proteína' }, { k: 'kcal', nome: '+ Calorias' },
  { k: 'c', nome: '+ Carbo' }, { k: 'g', nome: '+ Gordura' }, { k: 'fib', nome: '+ Fibra' },
  { k: 'fe', nome: '+ Ferro' }, { k: 'ca', nome: '+ Cálcio' },
]

export default function Alimentos() {
  const todos = useAlimentos()
  const [busca, setBusca] = useState('')
  const [cat, setCat] = useState('')
  const [ordem, setOrdem] = useState<NK | 'nome'>('nome')
  const [sel, setSel] = useState<Alimento>()
  const cats = useMemo(() => [...new Set(todos.map(a => a.cat))], [todos])

  const lista = useMemo(() => {
    const termos = norm(busca).split(/\s+/).filter(Boolean)
    const l = todos.filter(a => (!cat || a.cat === cat) && termos.every(t => norm(a.nome).includes(t)))
    return l.sort((a, b) => (ordem === 'nome' ? a.nome.localeCompare(b.nome) : b[ordem] - a[ordem])).slice(0, 200)
  }, [todos, busca, cat, ordem])

  return (
    <div>
      <Topo titulo="Tabela nutricional" voltar direita={<Link to="/dieta/alimentos/novo" className="btn mini">+ Alimento</Link>} />
      <p className="sub peq">{todos.length} alimentos · valores por 100 g · fonte: TACO 4ª ed. (NEPA/UNICAMP) + seus cadastros</p>
      <input placeholder="Buscar alimento…" value={busca} onChange={e => setBusca(e.target.value)} />
      <div className="chips mt">
        <button className={'chip' + (!cat ? ' on' : '')} onClick={() => setCat('')}>Todas</button>
        {cats.map(c => <button key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>{c}</button>)}
      </div>
      <div className="chips mt">
        {ORDENS.map(o => <button key={o.k} className={'chip' + (ordem === o.k ? ' on' : '')} onClick={() => setOrdem(o.k)}>{o.nome}</button>)}
      </div>

      <div className="card mt" style={{ padding: '4px 10px' }}>
        <div className="item peq sub" style={{ fontWeight: 600 }}>
          <span className="cresce">Alimento</span>
          <span style={{ width: 44, textAlign: 'right' }}>kcal</span>
          <span style={{ width: 34, textAlign: 'right' }}>P</span>
          <span style={{ width: 34, textAlign: 'right' }}>C</span>
          <span style={{ width: 34, textAlign: 'right' }}>G</span>
        </div>
        {lista.map(a => (
          <div key={a.id} className="item peq num" onClick={() => setSel(a)} style={{ cursor: 'pointer' }}>
            <span className="cresce">{a.nome}{a.custom ? ' · próprio' : ''}</span>
            <span style={{ width: 44, textAlign: 'right' }}>{r0(a.kcal)}</span>
            <span style={{ width: 34, textAlign: 'right', color: 'var(--verde)' }}>{r1(a.p)}</span>
            <span style={{ width: 34, textAlign: 'right', color: 'var(--azul)' }}>{r1(a.c)}</span>
            <span style={{ width: 34, textAlign: 'right', color: 'var(--amarelo)' }}>{r1(a.g)}</span>
          </div>
        ))}
      </div>
      <Modal aberto={!!sel} fechar={() => setSel(undefined)} titulo={sel?.nome}>{sel && <DetalheAlimento a={sel} />}</Modal>
    </div>
  )
}

function DetalheAlimento({ a }: { a: Alimento }) {
  const [g, setG] = useState(a.porcao?.g ?? 100)
  const n = somar([{ g, n: nutrientesDe(a) }])
  return (
    <div>
      <p className="sub peq">{a.cat}</p>
      <label className="campo">Calcular para (g)<input type="number" inputMode="decimal" value={g} onChange={e => setG(Number(e.target.value) || 0)} /></label>
      <div className="mt">
        {NUTRI_KEYS.map(k => (
          <div key={k} className="entre peq" style={{ padding: '5px 0', borderBottom: '1px solid var(--borda)', fontWeight: NUTRI_INFO[k].macro ? 700 : 400 }}>
            <span>{NUTRI_INFO[k].nome}</span>
            <span className="num">{r1(n[k])} {NUTRI_INFO[k].un}</span>
          </div>
        ))}
      </div>
      <p className="sub peq mt">Valor 0 na TACO pode significar “traço” ou “não analisado”.</p>
      {a.custom && <Link className="btn bloco mt" to={'/dieta/alimentos/editar/' + a.id}>Editar alimento</Link>}
    </div>
  )
}
