import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { FotoBlob } from '../components/FotoBlob'
import { Icone } from '../components/Icone'
import { Topo } from '../components/ui'
import { db, salvarConfig, useConfig } from '../db'
import { semanaAtual } from '../lib/checkin'
import { comprimirImagem, hoje, imc, imcCategoria, r1, uid } from '../lib/util'
import type { Checkin, TipoFoto } from '../types'

const TIPOS: { t: TipoFoto; nome: string }[] = [
  { t: 'frente', nome: 'Frente' },
  { t: 'lado', nome: 'Lado' },
  { t: 'costas', nome: 'Costas' },
]

const MEDIDAS: { k: keyof Checkin; nome: string }[] = [
  { k: 'cintura', nome: 'Cintura' },
  { k: 'quadril', nome: 'Quadril' },
  { k: 'peito', nome: 'Peito' },
  { k: 'braco', nome: 'Braço' },
  { k: 'coxa', nome: 'Coxa' },
]

export default function CheckinForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const cfg = useConfig()
  const [c, setC] = useState<Partial<Checkin>>({ data: hoje() })
  const [fotos, setFotos] = useState<Partial<Record<TipoFoto, Blob>>>({})
  const [salvando, setSalvando] = useState(false)
  const inputs = useRef<Partial<Record<TipoFoto, HTMLInputElement | null>>>({})

  useEffect(() => {
    ;(async () => {
      if (id) {
        const ck = await db.checkins.get(id)
        if (ck) setC(ck)
        const fs = await db.fotos.where('checkinId').equals(id).toArray()
        setFotos(Object.fromEntries(fs.map(f => [f.tipo, f.blob])))
      } else {
        const ultimo = await db.checkins.orderBy('data').last()
        setC(x => ({ ...x, altura: ultimo?.altura ?? cfg.altura, peso: ultimo?.peso }))
      }
    })()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (p: Partial<Checkin>) => setC(x => ({ ...x, ...p }))
  const num = (v: string) => (v === '' ? undefined : Number(v.replace(',', '.')))

  const escolherFoto = async (t: TipoFoto, file?: File) => {
    if (!file) return
    const blob = await comprimirImagem(file)
    setFotos(f => ({ ...f, [t]: blob }))
  }

  const salvar = async () => {
    if (!c.peso || !c.altura) return alert('Informe peso e altura.')
    setSalvando(true)
    const inicio = cfg.inicio ?? c.data!
    if (!cfg.inicio) await salvarConfig({ inicio })
    const ck: Checkin = { ...(c as Checkin), id: id ?? uid(), semana: semanaAtual(inicio, c.data!) }
    await db.transaction('rw', db.checkins, db.fotos, async () => {
      await db.checkins.put(ck)
      await db.fotos.where('checkinId').equals(ck.id).delete()
      for (const t of TIPOS) {
        const b = fotos[t.t]
        if (b) await db.fotos.put({ id: ck.id + '-' + t.t, checkinId: ck.id, tipo: t.t, blob: b, data: ck.data })
      }
    })
    await salvarConfig({ altura: ck.altura })
    nav('/evolucao', { replace: true })
  }

  const valorImc = c.peso && c.altura ? imc(c.peso, c.altura) : 0
  const cat = imcCategoria(valorImc)

  return (
    <div style={{ paddingBottom: 70 }}>
      <Topo titulo={id ? 'Editar check-in' : 'Check-in semanal'} voltar direita={id && (
        <button className="btn icone fantasma" style={{ color: 'var(--vermelho)' }} aria-label="Apagar check-in" onClick={async () => {
          if (!confirm('Apagar este check-in e as fotos?')) return
          await db.fotos.where('checkinId').equals(id).delete()
          await db.checkins.delete(id)
          nav('/evolucao', { replace: true })
        }}><Icone nome="lixo" tam={20} /></button>
      )} />
      {cfg.inicio && <p className="sub">Semana {semanaAtual(cfg.inicio, c.data ?? hoje()) + 1} desde o início ({cfg.inicio.split('-').reverse().join('/')})</p>}

      <div className="card">
        <h3>Fotos</h3>
        <p className="sub peq">Tire sempre no mesmo lugar, com a mesma luz e a mesma roupa. Assim a comparação fica justa.</p>
        <div className="fotos mt">
          {TIPOS.map(t => (
            <div key={t.t} className="centro">
              <FotoBlob blob={fotos[t.t]} alt={t.nome} onClick={() => inputs.current[t.t]?.click()} />
              <input ref={el => { inputs.current[t.t] = el }} type="file" accept="image/*" hidden onChange={e => escolherFoto(t.t, e.target.files?.[0])} />
              {fotos[t.t] && <button className="btn mini fantasma" onClick={() => setFotos(f => ({ ...f, [t.t]: undefined }))}>{t.nome}: tirar</button>}
            </div>
          ))}
        </div>
      </div>

      <div className="card col">
        <label className="campo">Data<input type="date" value={c.data} onChange={e => set({ data: e.target.value })} /></label>
        <div className="grade2">
          <label className="campo">Peso (kg)<input type="number" inputMode="decimal" step="0.1" value={c.peso ?? ''} onChange={e => set({ peso: num(e.target.value) })} /></label>
          <label className="campo">Altura (cm)<input type="number" inputMode="decimal" value={c.altura ?? ''} onChange={e => set({ altura: num(e.target.value) })} /></label>
        </div>
        {valorImc > 0 && (
          <div className="stat">
            <b style={{ color: cat.cor }}>IMC {r1(valorImc)}</b>
            <span>{cat.nome}</span>
          </div>
        )}
      </div>

      <div className="card">
        <h3>Medidas (cm), opcional</h3>
        <div className="grade2">
          {MEDIDAS.map(m => (
            <label key={m.k} className="campo">{m.nome}
              <input type="number" inputMode="decimal" step="0.1" value={(c[m.k] as number | undefined) ?? ''} onChange={e => set({ [m.k]: num(e.target.value) })} />
            </label>
          ))}
        </div>
        <label className="campo mt">Observações<textarea rows={2} value={c.obs ?? ''} onChange={e => set({ obs: e.target.value })} /></label>
      </div>

      <div className="rodape-fixo">
        <button className="btn pri gg bloco" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar check-in'}</button>
      </div>
    </div>
  )
}
