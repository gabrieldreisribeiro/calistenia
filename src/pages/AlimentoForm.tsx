import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Topo } from '../components/ui'
import { db } from '../db'
import { NUTRI_INFO, nutrientesZero } from '../lib/alimentos'
import { r1, uid } from '../lib/util'
import { NUTRI_KEYS, type Alimento, type Nutrientes } from '../types'

export default function AlimentoForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const [nome, setNome] = useState('')
  const [cat, setCat] = useState('Meus alimentos')
  const [base, setBase] = useState(100)
  const [porcaoNome, setPorcaoNome] = useState('')
  const [porcaoG, setPorcaoG] = useState<number | ''>('')
  const [v, setV] = useState<Nutrientes>(nutrientesZero())

  useEffect(() => {
    if (!id) return
    db.alimentos.get(id).then(a => {
      if (!a) return
      setNome(a.nome)
      setCat(a.cat)
      setPorcaoNome(a.porcao?.nome ?? '')
      setPorcaoG(a.porcao?.g ?? '')
      const n = nutrientesZero()
      for (const k of NUTRI_KEYS) n[k] = a[k]
      setV(n)
    })
  }, [id])

  const salvar = async () => {
    if (!nome.trim()) return alert('Informe o nome.')
    const f = 100 / (base || 100)
    const n = nutrientesZero()
    for (const k of NUTRI_KEYS) n[k] = r1((v[k] || 0) * f * 100) / 100
    const a: Alimento = {
      ...n, id: id ?? 'meu-' + uid(), nome: nome.trim(), cat: cat.trim() || 'Meus alimentos', custom: true,
      porcao: porcaoNome && porcaoG ? { nome: porcaoNome, g: Number(porcaoG) } : undefined,
    }
    await db.alimentos.put(a)
    nav(-1)
  }

  return (
    <div>
      <Topo titulo={id ? 'Editar alimento' : 'Novo alimento'} voltar />
      <div className="col">
        <label className="campo">Nome<input value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex.: Pão integral marca X" /></label>
        <label className="campo">Categoria<input value={cat} onChange={e => setCat(e.target.value)} /></label>
        <div className="card mb0">
          <p className="peq sub">Copie do rótulo. Se o rótulo traz os valores “por porção de 50 g”, coloque 50 aqui que o app converte para 100 g.</p>
          <label className="campo">Valores abaixo referentes a (g)<input type="number" inputMode="decimal" value={base} onChange={e => setBase(Number(e.target.value) || 0)} /></label>
        </div>
        <div className="grade2">
          {NUTRI_KEYS.map(k => (
            <label key={k} className="campo">{NUTRI_INFO[k].nome} ({NUTRI_INFO[k].un})
              <input type="number" inputMode="decimal" step="0.1" value={v[k] || ''} onChange={e => setV(x => ({ ...x, [k]: Number(e.target.value.replace(',', '.')) || 0 }))} />
            </label>
          ))}
        </div>
        <div className="grade2">
          <label className="campo">Medida caseira (opcional)<input value={porcaoNome} onChange={e => setPorcaoNome(e.target.value)} placeholder="fatia, unidade…" /></label>
          <label className="campo">Peso da medida (g)<input type="number" inputMode="decimal" value={porcaoG} onChange={e => setPorcaoG(e.target.value === '' ? '' : Number(e.target.value))} /></label>
        </div>
        <button className="btn pri gg bloco" onClick={salvar}>Salvar</button>
        {id && <button className="btn perigo bloco" onClick={async () => { if (confirm('Apagar alimento?')) { await db.alimentos.delete(id); nav('/dieta/alimentos') } }}>Apagar</button>}
      </div>
    </div>
  )
}
