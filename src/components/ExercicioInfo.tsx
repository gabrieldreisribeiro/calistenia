import { Link } from 'react-router-dom'
import { EQUIPAMENTOS, TRILHAS, linkVideo, metaDe } from '../data/exercicios'
import { preRequisitos, useExercicios } from '../lib/exercicios'
import type { Exercicio } from '../types'
import { TagNivel } from './ui'

/** como executar + o que ele prepara (usado na biblioteca e durante o treino) */
export function ExercicioInfo({ ex, compacto }: { ex: Exercicio; compacto?: boolean }) {
  const todos = useExercicios()
  const proximos = ex.prepara.map(id => todos.find(e => e.id === id)).filter(Boolean) as Exercicio[]
  const anteriores = preRequisitos(ex.id, todos)
  const meta = metaDe(ex)
  const un = ex.tipo === 'tempo' ? 's' : ' reps'
  return (
    <div>
      <div className="linha wrap" style={{ gap: 6, marginBottom: 8 }}>
        <TagNivel n={ex.nivel} />
        <span className="tag">{TRILHAS[ex.trilha].icone} {TRILHAS[ex.trilha].nome}</span>
        <span className="tag">{ex.tipo === 'tempo' ? '⏱ por tempo' : '🔁 por repetição'}</span>
      </div>
      <p className="sub">🎯 {ex.musculos}</p>
      <p className="sub">🧰 {ex.equip.map(e => EQUIPAMENTOS[e] ?? e).join(', ')}</p>

      <h3 className="mt">Como executar</h3>
      {ex.passos.map((p, i) => (
        <div className="passo" key={i}><b>{i + 1}</b><span>{p}</span></div>
      ))}
      {ex.erros.length > 0 && (
        <>
          <h3 className="mt">⚠️ Erros comuns</h3>
          <ul style={{ margin: 0, paddingLeft: 20 }}>{ex.erros.map((e, i) => <li key={i} className="sub">{e}</li>)}</ul>
        </>
      )}
      {ex.dica && <p className="card mt mb0" style={{ background: 'var(--card2)' }}>💡 {ex.dica}</p>}
      <a className="btn bloco mt" href={linkVideo(ex)} target="_blank" rel="noreferrer">▶️ Ver vídeos de execução</a>

      <div className="card mt mb0" style={{ background: 'var(--card2)' }}>
        <b>🏁 Meta para dominar:</b> {meta.series} séries de {meta.valor}{un} com boa forma
      </div>

      {proximos.length > 0 && (
        <div className="mt">
          <h3>🚀 Este exercício te prepara para:</h3>
          {proximos.map(p => (
            <Link key={p.id} to={'/exercicios/' + p.id} className="item">
              <span className="cresce">{p.nome}</span>
              <TagNivel n={p.nivel} />
            </Link>
          ))}
        </div>
      )}
      {!compacto && anteriores.length > 0 && (
        <div className="mt">
          <h3>⬅️ Vem antes (pré-requisitos):</h3>
          {anteriores.map(p => (
            <Link key={p.id} to={'/exercicios/' + p.id} className="item">
              <span className="cresce">{p.nome}</span>
              <TagNivel n={p.nivel} />
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
