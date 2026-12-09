import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Campo } from '../components/Campo'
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
      <div className="ck">
        <p className="sub peq ck-dica">
          {cfg.inicio && <>Semana {semanaAtual(cfg.inicio, c.data ?? hoje()) + 1} · </>}
          Fotos sempre no mesmo lugar, luz e roupa.
        </p>
        <div className="fotos ck-fotos">
          {TIPOS.map(t => (
            <div key={t.t} className="ck-foto">
              {fotos[t.t]
                ? <FotoBlob blob={fotos[t.t]} alt={t.nome} onClick={() => inputs.current[t.t]?.click()} />
                : <button className="foto-vazia" onClick={() => inputs.current[t.t]?.click()}><Icone nome="camera" tam={22} /><span>{t.nome}</span></button>}
              <input ref={el => { inputs.current[t.t] = el }} type="file" accept="image/*" hidden onChange={e => escolherFoto(t.t, e.target.files?.[0])} />
              {fotos[t.t] && <button className="ck-tirar" aria-label={'Tirar foto ' + t.nome} onClick={() => setFotos(f => ({ ...f, [t.t]: undefined }))}><Icone nome="fechar" tam={14} /></button>}
            </div>
          ))}
        </div>

        <div className="grade3">
          <Campo rotulo="Data" type="date" sempreEmCima value={c.data} onChange={e => set({ data: e.target.value })} />
          <Campo rotulo="Peso" unidade="kg" type="number" inputMode="decimal" step="0.1" value={c.peso ?? ''} onChange={e => set({ peso: num(e.target.value) })} />
          <Campo rotulo="Altura" unidade="cm" type="number" inputMode="decimal" value={c.altura ?? ''} onChange={e => set({ altura: num(e.target.value) })} />
        </div>
        {valorImc > 0 && <p className="peq ck-imc">IMC <b style={{ color: cat.cor }}>{r1(valorImc)}</b> · {cat.nome}</p>}

        <div className="sub peq ck-titulo">Medidas em cm · opcional</div>
        <div className="grade3">
          {MEDIDAS.map(m => (
            <Campo key={m.k} rotulo={m.nome} type="number" inputMode="decimal" step="0.1"
              value={(c[m.k] as number | undefined) ?? ''} onChange={e => set({ [m.k]: num(e.target.value) })} />
          ))}
          <Campo rotulo="Obs." value={c.obs ?? ''} onChange={e => set({ obs: e.target.value })} />
        </div>
      </div>

      <div className="rodape-fixo">
        <button className="btn pri gg bloco" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar check-in'}</button>
      </div>
    </div>
  )
}
