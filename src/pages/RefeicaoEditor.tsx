import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MacrosLinha, SeletorAlimento } from '../components/SeletorAlimento'
import { Topo } from '../components/ui'
import { db } from '../db'
import { NUTRI_INFO, nutrientesDe, somar } from '../lib/alimentos'
import { r0, r1, uid } from '../lib/util'
import type { ItemRefeicao, NK } from '../types'

export default function RefeicaoEditor() {
  const { id } = useParams()
  const nova = id === 'nova'
  const nav = useNavigate()
  const [nome, setNome] = useState('')
  const [itens, setItens] = useState<ItemRefeicao[]>([])
  const [sel, setSel] = useState(false)

  useEffect(() => {
    if (nova || !id) return
    db.refeicoes.get(id).then(r => { if (r) { setNome(r.nome); setItens(r.itens) } })
  }, [id, nova])

  const t = somar(itens)
  const salvar = async () => {
    await db.refeicoes.put({ id: nova ? uid() : id!, nome: nome.trim() || 'Refeição', itens })
    nav('/dieta/refeicoes', { replace: true })
  }

  return (
    <div>
      <Topo titulo={nova ? 'Montar refeição' : 'Editar refeição'} voltar />
      <label className="campo">Nome<input value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex.: Café da manhã padrão" /></label>

      <div className="card mt">
        {itens.map((it, i) => (
          <div key={i} className="item">
            <div className="cresce">
              <div className="trunc peq">{it.nome}</div>
              <span className="sub peq">{r0((it.n.kcal * it.g) / 100)} kcal · P {r1((it.n.p * it.g) / 100)} g</span>
            </div>
            <input type="number" inputMode="decimal" value={it.g} style={{ width: 70, padding: 6 }} onChange={e => setItens(x => x.map((y, k) => (k === i ? { ...y, g: Number(e.target.value) || 0 } : y)))} />
            <span className="sub peq">g</span>
            <button className="btn mini fantasma" onClick={() => setItens(x => x.filter((_, k) => k !== i))}>✕</button>
          </div>
        ))}
        <button className="btn bloco mt" onClick={() => setSel(true)}>+ Adicionar alimento</button>
      </div>

      {itens.length > 0 && (
        <div className="card">
          <h3>Total da refeição</h3>
          <MacrosLinha kcal={t.kcal} p={t.p} c={t.c} g={t.g} />
          <div className="grade2 mt peq">
            {(['fib', 'ca', 'fe', 'na', 'k', 'vc'] as NK[]).map(k => (
              <div key={k} className="entre"><span className="sub">{NUTRI_INFO[k].nome}</span><span className="num">{r1(t[k])} {NUTRI_INFO[k].un}</span></div>
            ))}
          </div>
        </div>
      )}

      <button className="btn pri gg bloco" onClick={salvar} disabled={!itens.length}>Salvar refeição</button>
      {!nova && (
        <button className="btn perigo bloco mt" onClick={async () => { if (confirm('Apagar refeição?')) { await db.refeicoes.delete(id!); nav('/dieta/refeicoes', { replace: true }) } }}>Apagar</button>
      )}
      <SeletorAlimento aberto={sel} fechar={() => setSel(false)} escolher={(a, g) => setItens(x => [...x, { alimentoId: a.id, nome: a.nome, g, n: nutrientesDe(a) }])} />
    </div>
  )
}
