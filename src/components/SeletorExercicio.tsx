import { useState } from 'react'
import { TRILHAS, disponivel } from '../data/exercicios'
import { useConfig } from '../db'
import { useExercicios } from '../lib/exercicios'
import { norm } from '../lib/util'
import type { Exercicio, Trilha } from '../types'
import { ThumbExercicio } from './Midia'
import { Modal, TagNivel } from './ui'

export function SeletorExercicio({ aberto, fechar, escolher }: { aberto: boolean; fechar: () => void; escolher: (ex: Exercicio) => void }) {
  const todos = useExercicios()
  const cfg = useConfig()
  const [busca, setBusca] = useState('')
  const [trilha, setTrilha] = useState<Trilha | ''>('')
  const [soCasa, setSoCasa] = useState(true)
  const lista = todos
    .filter(e => (!trilha || e.trilha === trilha) && (!soCasa || disponivel(e, cfg.equip)) && (!busca || norm(e.nome).includes(norm(busca))))
    .sort((a, b) => a.nivel - b.nivel || a.nome.localeCompare(b.nome))
  return (
    <Modal aberto={aberto} fechar={fechar} titulo="Escolher exercício">
      <input placeholder="Buscar…" value={busca} onChange={e => setBusca(e.target.value)} />
      <div className="chips mt">
        <button className={'chip' + (trilha === '' ? ' on' : '')} onClick={() => setTrilha('')}>Todos</button>
        {(Object.keys(TRILHAS) as Trilha[]).map(t => (
          <button key={t} className={'chip' + (trilha === t ? ' on' : '')} onClick={() => setTrilha(t)}>{TRILHAS[t].nome}</button>
        ))}
      </div>
      <label className="check sub"><input type="checkbox" checked={soCasa} onChange={e => setSoCasa(e.target.checked)} /> Só o que dá para fazer com meus equipamentos</label>
      <div className="lista">
        {lista.map(e => (
          <button key={e.id} className="item btn fantasma" style={{ border: 0, borderBottom: '1px solid var(--borda)', borderRadius: 0, justifyContent: 'flex-start', textAlign: 'left', fontWeight: 400 }} onClick={() => { escolher(e); fechar() }}>
            <ThumbExercicio ex={e} />
            <span className="cresce">
              <span style={{ display: 'block' }}>{e.nome}{e.custom ? ' · próprio' : ''}</span>
              <span className="sub peq trunc" style={{ display: 'block' }}>{e.musculos}</span>
            </span>
            <TagNivel n={e.nivel} />
          </button>
        ))}
        {!lista.length && <p className="sub centro">Nenhum exercício encontrado.</p>}
      </div>
    </Modal>
  )
}
