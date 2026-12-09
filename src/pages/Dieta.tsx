import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icone } from '../components/Icone'
import { MacrosLinha, SeletorAlimento } from '../components/SeletorAlimento'
import { Barra, Modal, Topo } from '../components/ui'
import { db, useConfig, usePesoAtual } from '../db'
import { LIMITES, MICROS, NUTRI_INFO, REFEICOES_DIA, calcularMetas, nutrientesDe, referenciasMicros, somar } from '../lib/alimentos'
import { addDias, fmtData, hoje, r0, r1, uid } from '../lib/util'
import type { EntradaDiario } from '../types'

export default function Dieta() {
  const cfg = useConfig()
  const peso = usePesoAtual()
  const [data, setData] = useState(hoje())
  const entradas = useLiveQuery(() => db.diario.where('data').equals(data).toArray(), [data]) ?? []
  const agua = useLiveQuery(() => db.agua.get(data), [data])
  const [slot, setSlot] = useState<string>()
  const [editar, setEditar] = useState<EntradaDiario>()
  const [verMicros, setVerMicros] = useState(false)
  const [mais, setMais] = useState(false)

  const metas = calcularMetas(cfg, peso)
  const tot = somar(entradas)
  const refs = referenciasMicros(cfg, metas.kcal)
  const restante = metas.kcal - tot.kcal
  const ml = agua?.ml ?? 0

  const adicionar = (refeicao: string, itens: { alimentoId: string; nome: string; g: number; n: EntradaDiario['n'] }[]) =>
    db.diario.bulkAdd(itens.map(i => ({ ...i, id: uid(), data, refeicao })))


  const copiarTudoDeOntem = async () => {
    const ontem = await db.diario.where('data').equals(addDias(data, -1)).toArray()
    const vazias = new Set(REFEICOES_DIA.filter(r => !entradas.some(e => e.refeicao === r)))
    const copiar = ontem.filter(e => vazias.has(e.refeicao))
    if (!copiar.length) return alert('Nada para copiar: ontem está vazio ou as refeições de hoje já têm itens.')
    await db.diario.bulkAdd(copiar.map(e => ({ ...e, id: uid(), data })))
    setMais(false)
  }

  return (
    <div>
      <Topo titulo="Dieta" direita={<button className="btn icone fantasma" aria-label="Mais opções" onClick={() => setMais(true)}><Icone nome="menu" tam={22} /></button>} />

      <div className="data-nav">
        <button className="btn icone fantasma" aria-label="Dia anterior" onClick={() => setData(addDias(data, -1))} style={{ transform: 'scaleX(-1)' }}><Icone nome="chevron" /></button>
        <b>{data === hoje() ? 'Hoje' : fmtData(data, { weekday: 'short', day: '2-digit', month: 'short' })}</b>
        <button className="btn icone fantasma" aria-label="Próximo dia" onClick={() => setData(addDias(data, 1))}><Icone nome="chevron" /></button>
      </div>

      {/* resumo: um número grande e o resto em uma linha */}
      <div className="card centro">
        <div className="grande num" style={{ fontSize: '2.6rem', color: restante < 0 ? 'var(--vermelho)' : undefined }}>{r0(Math.abs(restante))}</div>
        <div className="sub">{restante < 0 ? 'kcal acima da meta' : 'kcal restantes'} · meta {metas.kcal}</div>
        <div className="mt"><Barra valor={tot.kcal} max={metas.kcal} cor={restante < 0 ? 'var(--vermelho)' : undefined} /></div>
        <div className="sub peq num mt">
          Proteína <b style={{ color: 'var(--texto)' }}>{r0(tot.p)}</b>/{metas.p}g · Carbo <b style={{ color: 'var(--texto)' }}>{r0(tot.c)}</b>/{metas.c}g · Gordura <b style={{ color: 'var(--texto)' }}>{r0(tot.g)}</b>/{metas.g}g
        </div>
        {!metas.completo && <Link to="/perfil" className="peq" style={{ display: 'block', marginTop: 10 }}>Complete seus dados para metas reais</Link>}
      </div>

      {/* refeições + água numa lista só */}
      <div className="card lista" style={{ padding: '4px 16px' }}>
        {REFEICOES_DIA.map(r => {
          const itens = entradas.filter(e => e.refeicao === r)
          const t = somar(itens)
          return (
            <div key={r} className="refeicao">
              <div className="entre">
                <div className="cresce">
                  <div style={{ fontWeight: 600 }}>{r}</div>
                  {itens.length > 0 && <div className="sub peq num">{r0(t.kcal)} kcal</div>}
                </div>
                <button className="btn icone" aria-label={'Adicionar em ' + r} onClick={() => setSlot(r)}><Icone nome="mais" tam={18} /></button>
              </div>
              {itens.map(e => (
                <button key={e.id} className="item-btn entre sub peq" style={{ padding: '6px 0', width: '100%' }} onClick={() => setEditar(e)}>
                  <span className="trunc cresce" style={{ textAlign: 'left' }}>{e.nome} · {e.g} g</span>
                  <span className="num">{r0((e.n.kcal * e.g) / 100)} kcal</span>
                </button>
              ))}
            </div>
          )
        })}
        <div className="refeicao entre">
          <div className="cresce">
            <div style={{ fontWeight: 600 }}>Água</div>
            <div className="sub peq num">{(ml / 1000).toFixed(2).replace('.', ',')} de {(cfg.aguaMeta / 1000).toFixed(1).replace('.', ',')} L</div>
          </div>
          <button className="btn icone" aria-label="Tirar 250 ml" onClick={() => db.agua.put({ data, ml: Math.max(0, ml - 250) })}>−</button>
          <button className="btn mini" onClick={() => db.agua.put({ data, ml: ml + 250 })}>+250 ml</button>
        </div>
      </div>

      <Modal aberto={mais} fechar={() => setMais(false)} titulo="Dieta">
        <div className="lista">
          <button className="item item-btn" onClick={copiarTudoDeOntem}><span className="cresce">Copiar refeições de ontem</span><Icone nome="chevron" /></button>
          <button className="item item-btn" onClick={() => { setMais(false); setVerMicros(true) }}><span className="cresce">Micronutrientes do dia</span><Icone nome="chevron" /></button>
          <Link className="item" to="/dieta/refeicoes"><span className="cresce">Minhas refeições prontas</span><Icone nome="chevron" /></Link>
          <Link className="item" to="/dieta/alimentos"><span className="cresce">Tabela nutricional</span><Icone nome="chevron" /></Link>
          <Link className="item" to="/perfil"><span className="cresce">Metas</span><Icone nome="chevron" /></Link>
        </div>
      </Modal>

      <SeletorAlimento
        aberto={!!slot}
        fechar={() => setSlot(undefined)}
        escolher={(a, g) => slot && adicionar(slot, [{ alimentoId: a.id, nome: a.nome, g, n: nutrientesDe(a) }])}
        escolherRefeicao={ref => slot && adicionar(slot, ref.itens)}
      />

      <Modal aberto={!!editar} fechar={() => setEditar(undefined)} titulo={editar?.nome}>
        {editar && (
          <EditarEntrada e={editar} fechar={() => setEditar(undefined)} />
        )}
      </Modal>

      <Modal aberto={verMicros} fechar={() => setVerMicros(false)} titulo="Micronutrientes do dia">
        <p className="sub peq">Referências diárias aproximadas para adultos (DRI). Sódio, gordura saturada e colesterol são <b>limites</b>: o ideal é ficar abaixo.</p>
        {MICROS.map(k => {
          const ref = refs[k] ?? 0
          const limite = LIMITES.includes(k)
          const pct = ref ? (tot[k] / ref) * 100 : 0
          const cor = limite ? (pct > 100 ? 'var(--vermelho)' : 'var(--amarelo)') : pct >= 100 ? 'var(--verde)' : 'var(--azul)'
          return (
            <div key={k} style={{ margin: '10px 0' }}>
              <div className="entre peq">
                <span>{NUTRI_INFO[k].nome}{limite ? ' (limite)' : ''}</span>
                <span className="num sub">{r1(tot[k])} / {ref} {NUTRI_INFO[k].un} · {r0(pct)}%</span>
              </div>
              <Barra valor={tot[k]} max={ref} cor={cor} />
            </div>
          )
        })}
      </Modal>
    </div>
  )
}

function EditarEntrada({ e, fechar }: { e: EntradaDiario; fechar: () => void }) {
  const [g, setG] = useState(e.g)
  const [refeicao, setRefeicao] = useState(e.refeicao)
  const t = somar([{ g, n: e.n }])
  return (
    <div className="col">
      <label className="campo">Quantidade (g)<input type="number" inputMode="decimal" value={g} onChange={ev => setG(Number(ev.target.value) || 0)} /></label>
      <label className="campo">Refeição
        <select value={refeicao} onChange={ev => setRefeicao(ev.target.value)}>{REFEICOES_DIA.map(r => <option key={r}>{r}</option>)}</select>
      </label>
      <MacrosLinha kcal={t.kcal} p={t.p} c={t.c} g={t.g} />
      <div className="grade2">
        <button className="btn perigo" onClick={async () => { await db.diario.delete(e.id); fechar() }}>Remover</button>
        <button className="btn pri" onClick={async () => { await db.diario.update(e.id, { g, refeicao }); fechar() }}>Salvar</button>
      </div>
    </div>
  )
}
