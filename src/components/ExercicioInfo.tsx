import { Link } from 'react-router-dom'
import { EQUIPAMENTOS, NIVEIS, TRILHAS, linkVideo, metaDe } from '../data/exercicios'
import { FOTOS_EX } from '../data/fotosExercicios'
import { preRequisitos, useExercicios } from '../lib/exercicios'
import type { Exercicio } from '../types'
import { Icone } from './Icone'
import { FotoMovimento, VideoExercicio, videoId } from './Midia'
import { TagNivel } from './ui'

/** como executar + o que ele prepara (usado na biblioteca e durante o treino) */
export function ExercicioInfo({ ex, compacto }: { ex: Exercicio; compacto?: boolean }) {
  const todos = useExercicios()
  const proximos = ex.prepara.map(id => todos.find(e => e.id === id)).filter(Boolean) as Exercicio[]
  const anteriores = preRequisitos(ex.id, todos)
  const meta = metaDe(ex)
  const un = ex.tipo === 'tempo' ? 's' : ' reps'
  const foto = FOTOS_EX[ex.id]

  return (
    <div>
      {foto && <FotoMovimento nome={foto} alt={ex.nome} />}
      {videoId(ex) ? (
        <VideoExercicio ex={ex} />
      ) : !foto && (
        <a className="foto-vazia-ex" href={linkVideo(ex)} target="_blank" rel="noreferrer">
          <span className="play-redondo"><Icone nome="play" tam={22} /></span>
          <span>Procurar vídeo no YouTube</span>
        </a>
      )}

      <div className="ficha">
        <div><span>Nível</span><b>{NIVEIS[ex.nivel]}</b></div>
        <div><span>Grupo</span><b>{TRILHAS[ex.trilha].nome.split(' /')[0]}</b></div>
        <div><span>Meta</span><b className="num">{meta.series}×{meta.valor}{ex.tipo === 'tempo' ? 's' : ''}</b></div>
      </div>
      <p className="sub peq" style={{ margin: '0 0 4px' }}><b style={{ color: 'var(--texto)' }}>Trabalha:</b> {ex.musculos}</p>
      <p className="sub peq" style={{ margin: 0 }}><b style={{ color: 'var(--texto)' }}>Precisa de:</b> {ex.equip.map(e => EQUIPAMENTOS[e] ?? e).join(', ')}</p>

      <div className="secao">Como fazer</div>
      {ex.passos.map((p, i) => (
        <div className="passo" key={i}><b>{i + 1}</b><span>{p}</span></div>
      ))}

      {ex.erros.length > 0 && (
        <div className="atencao mt">
          <b>Evite</b>
          {ex.erros.map((e, i) => <div key={i}>{e}</div>)}
        </div>
      )}
      {ex.dica && <p className="sub mt">{ex.dica}</p>}

      <p className="sub peq mt">Para dominar: {meta.series} séries de {meta.valor}{un} com boa forma.</p>


      {proximos.length > 0 && (
        <>
          <div className="secao">Próximo passo</div>
          <div className="lista">
            {proximos.map(p => (
              <Link key={p.id} to={'/exercicios/' + p.id} className="item">
                <span className="cresce">{p.nome}</span>
                <TagNivel n={p.nivel} />
              </Link>
            ))}
          </div>
        </>
      )}
      {!compacto && anteriores.length > 0 && (
        <>
          <div className="secao">Antes deste</div>
          <div className="lista">
            {anteriores.map(p => (
              <Link key={p.id} to={'/exercicios/' + p.id} className="item">
                <span className="cresce">{p.nome}</span>
                <TagNivel n={p.nivel} />
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
