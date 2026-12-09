import { useState } from 'react'
import { Link } from 'react-router-dom'
import { TagNivel, Topo } from '../components/ui'
import { NIVEIS, TRILHAS, disponivel } from '../data/exercicios'
import { useConfig } from '../db'
import { useExercicios, useProgresso } from '../lib/exercicios'
import { faseGeral, faseTrilha, proximosObjetivos } from '../lib/fases'
import { norm } from '../lib/util'
import type { Nivel, Trilha } from '../types'

export default function Exercicios() {
  const [aba, setAba] = useState<'lista' | 'arvore'>('lista')
  return (
    <div>
      <Topo titulo="Exercícios" direita={<Link className="btn mini" to="/exercicios/novo">+ Cadastrar</Link>} />
      <div className="grade2" style={{ marginBottom: 12 }}>
        <button className={'btn' + (aba === 'lista' ? ' pri' : '')} onClick={() => setAba('lista')}>📚 Biblioteca</button>
        <button className={'btn' + (aba === 'arvore' ? ' pri' : '')} onClick={() => setAba('arvore')}>🌳 Fases e progressões</button>
      </div>
      {aba === 'lista' ? <Biblioteca /> : <Arvore />}
    </div>
  )
}

function Biblioteca() {
  const todos = useExercicios()
  const cfg = useConfig()
  const { progresso } = useProgresso()
  const [busca, setBusca] = useState('')
  const [trilha, setTrilha] = useState<Trilha | ''>('')
  const [nivel, setNivel] = useState<Nivel | 0>(0)
  const [soCasa, setSoCasa] = useState(false)
  const lista = todos
    .filter(e => (!trilha || e.trilha === trilha) && (!nivel || e.nivel === nivel) && (!soCasa || disponivel(e, cfg.equip)) && (!busca || norm(e.nome + ' ' + e.musculos).includes(norm(busca))))
    .sort((a, b) => a.trilha.localeCompare(b.trilha) || a.nivel - b.nivel || a.nome.localeCompare(b.nome))
  return (
    <>
      <input placeholder={`Buscar entre ${todos.length} exercícios…`} value={busca} onChange={e => setBusca(e.target.value)} />
      <div className="chips mt">
        <button className={'chip' + (!trilha ? ' on' : '')} onClick={() => setTrilha('')}>Todos</button>
        {(Object.keys(TRILHAS) as Trilha[]).map(t => (
          <button key={t} className={'chip' + (trilha === t ? ' on' : '')} onClick={() => setTrilha(t)}>{TRILHAS[t].icone} {TRILHAS[t].nome}</button>
        ))}
      </div>
      <div className="chips mt">
        <button className={'chip' + (!nivel ? ' on' : '')} onClick={() => setNivel(0)}>Todos os níveis</button>
        {([1, 2, 3] as Nivel[]).map(n => <button key={n} className={'chip' + (nivel === n ? ' on' : '')} onClick={() => setNivel(n)}>{NIVEIS[n]}</button>)}
      </div>
      <label className="check sub"><input type="checkbox" checked={soCasa} onChange={e => setSoCasa(e.target.checked)} /> Só o que posso fazer em casa (meus equipamentos)</label>
      <div className="card">
        {lista.map(e => {
          const p = progresso.get(e.id)
          return (
            <Link key={e.id} to={'/exercicios/' + e.id} className="item">
              <span style={{ fontSize: '1.2rem' }}>{TRILHAS[e.trilha].icone}</span>
              <div className="cresce">
                <div>{e.nome}{e.custom ? ' ✏️' : ''}</div>
                <div className="sub peq trunc">{e.musculos}{!disponivel(e, cfg.equip) ? ' · 🔒 precisa de ' + e.equip.join(', ') : ''}</div>
              </div>
              {p?.dominado ? <span className="tag ok">✓ dominado</span> : <TagNivel n={e.nivel} />}
            </Link>
          )
        })}
        {!lista.length && <p className="sub centro">Nada encontrado.</p>}
      </div>
    </>
  )
}

function Arvore() {
  const todos = useExercicios()
  const cfg = useConfig()
  const { progresso } = useProgresso()
  const objetivos = new Set(proximosObjetivos(todos, progresso, cfg.equip).map(e => e.id))
  const faseNome = (n: number) => (n === 0 ? 'Começando' : NIVEIS[n as Nivel])

  return (
    <>
      <div className="card destaque">
        <div className="sub">Sua fase geral</div>
        <div className="grande">{faseGeral(todos, progresso)}</div>
        <p className="sub peq">
          Um exercício fica <b>dominado</b> automaticamente quando você bate a meta dele (ex.: 3×20 flexões) em um treino. Dominou? O app libera os próximos da trilha.
        </p>
      </div>
      {(Object.keys(TRILHAS) as Trilha[]).map(t => {
        const fase = faseTrilha(t, todos, progresso)
        return (
          <div className="card" key={t}>
            <div className="entre">
              <h3>{TRILHAS[t].icone} {TRILHAS[t].nome}</h3>
              <span className="tag">{faseNome(fase)}</span>
            </div>
            {([1, 2, 3] as Nivel[]).map(n => {
              const exs = todos.filter(e => e.trilha === t && e.nivel === n)
              if (!exs.length) return null
              return (
                <div key={n} className="mt">
                  <TagNivel n={n} />
                  <div className="arvore-nivel mt">
                    {exs.map(e => {
                      const p = progresso.get(e.id)
                      const pode = disponivel(e, cfg.equip)
                      return (
                        <Link key={e.id} to={'/exercicios/' + e.id} className="item peq" style={{ padding: '7px 0', opacity: pode ? 1 : 0.5 }}>
                          <span>{p?.dominado ? '✅' : objetivos.has(e.id) ? '🎯' : pode ? '⚪' : '🔒'}</span>
                          <span className="cresce">{e.nome}</span>
                          {p && p.totalSeries > 0 && <span className="sub">recorde {p.melhor}{e.tipo === 'tempo' ? 's' : ''}</span>}
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )
      })}
      <p className="sub peq centro">✅ dominado · 🎯 próximo objetivo · ⚪ disponível · 🔒 precisa de equipamento que você não tem</p>
    </>
  )
}
