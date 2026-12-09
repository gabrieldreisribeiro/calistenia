import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router-dom'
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

  const metas = calcularMetas(cfg, peso)
  const tot = somar(entradas)
  const refs = referenciasMicros(cfg, metas.kcal)
  const restante = metas.kcal - tot.kcal
  const ml = agua?.ml ?? 0

  const adicionar = (refeicao: string, itens: { alimentoId: string; nome: string; g: number; n: EntradaDiario['n'] }[]) =>
    db.diario.bulkAdd(itens.map(i => ({ ...i, id: uid(), data, refeicao })))

  const copiarOntem = async (refeicao: string) => {
    const ontem = await db.diario.where('data').equals(addDias(data, -1)).filter(e => e.refeicao === refeicao).toArray()
    if (!ontem.length) return alert('Nada registrado nessa refeição ontem.')
    await adicionar(refeicao, ontem)
  }

  return (
    <div>
      <Topo titulo="Dieta" direita={<Link to="/perfil" className="btn mini">🎯 Metas</Link>} />
      <div className="entre" style={{ marginBottom: 10 }}>
        <button className="btn mini" onClick={() => setData(addDias(data, -1))}>‹</button>
        <b>{data === hoje() ? 'Hoje' : fmtData(data, { weekday: 'short', day: '2-digit', month: 'short' })}</b>
        <button className="btn mini" onClick={() => setData(addDias(data, 1))}>›</button>
      </div>

      <div className="card">
        <div className="entre">
          <div><div className="grande num">{r0(tot.kcal)}</div><div className="sub peq">de {metas.kcal} kcal</div></div>
          <div className="centro">
            <div className="grande num" style={{ color: restante < 0 ? 'var(--vermelho)' : 'var(--pri)' }}>{r0(Math.abs(restante))}</div>
            <div className="sub peq">{restante < 0 ? 'kcal acima' : 'kcal restantes'}</div>
          </div>
        </div>
        <div className="mt"><Barra valor={tot.kcal} max={metas.kcal} cor={restante < 0 ? 'var(--vermelho)' : undefined} /></div>
        <div className="grade3 mt">
          {([['p', 'Proteína', metas.p, '#3ddc84'], ['c', 'Carbo', metas.c, '#4da3ff'], ['g', 'Gordura', metas.g, '#f5c542']] as const).map(([k, nome, meta, cor]) => (
            <div key={k}>
              <div className="peq">{nome}</div>
              <div className="num"><b>{r0(tot[k])}</b><span className="sub peq">/{meta} g</span></div>
              <Barra valor={tot[k]} max={meta} cor={cor} />
            </div>
          ))}
        </div>
        {!metas.completo && <p className="peq sub mt">⚠️ Preencha sexo, nascimento e altura em <Link to="/perfil">Metas</Link> e faça um check-in de peso para calcular suas metas reais.</p>}
        <button className="btn mini fantasma mt" onClick={() => setVerMicros(true)}>🔬 Ver micronutrientes</button>
      </div>

      <div className="card entre">
        <div>
          <b>💧 Água</b>
          <div className="sub peq num">{(ml / 1000).toFixed(2).replace('.', ',')} L de {(cfg.aguaMeta / 1000).toFixed(1).replace('.', ',')} L</div>
        </div>
        <div className="linha">
          <button className="btn mini" onClick={() => db.agua.put({ data, ml: Math.max(0, ml - 250) })}>−</button>
          <button className="btn mini azul" onClick={() => db.agua.put({ data, ml: ml + 250 })}>+250 ml</button>
        </div>
      </div>

      {REFEICOES_DIA.map(r => {
        const itens = entradas.filter(e => e.refeicao === r)
        const t = somar(itens)
        return (
          <div className="card" key={r}>
            <div className="entre">
              <div>
                <b>{r}</b>
                <div>{itens.length > 0 && <MacrosLinha kcal={t.kcal} p={t.p} c={t.c} g={t.g} />}</div>
              </div>
              <button className="btn mini pri" onClick={() => setSlot(r)}>+</button>
            </div>
            {itens.map(e => (
              <div key={e.id} className="item peq" onClick={() => setEditar(e)} style={{ cursor: 'pointer' }}>
                <div className="cresce">
                  <div className="trunc">{e.nome}</div>
                  <div className="sub">{e.g} g</div>
                </div>
                <span className="num">{r0((e.n.kcal * e.g) / 100)} kcal</span>
              </div>
            ))}
            {!itens.length && <button className="btn mini fantasma" onClick={() => copiarOntem(r)}>↺ copiar de ontem</button>}
          </div>
        )
      })}

      <div className="grade2">
        <Link to="/dieta/alimentos" className="btn">📊 Tabela nutricional</Link>
        <Link to="/dieta/refeicoes" className="btn">🍱 Minhas refeições</Link>
      </div>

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
