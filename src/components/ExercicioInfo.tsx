import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { EQUIPAMENTOS, NIVEIS, TRILHAS, linkVideo, metaDe } from '../data/exercicios'
import { FOTOS_EX } from '../data/fotosExercicios'
import { preRequisitos, useExercicios } from '../lib/exercicios'
import type { Exercicio } from '../types'
import { Icone } from './Icone'
import { TagNivel } from './ui'

/** alterna a foto do início e do fim do movimento, como um GIF; toque pausa */
function FotoMovimento({ nome, alt }: { nome: string; alt: string }) {
  const [quadro, setQuadro] = useState(0)
  const [pausado, setPausado] = useState(false)
  useEffect(() => {
    if (pausado) return
    const t = setInterval(() => setQuadro(q => 1 - q), 1100)
    return () => clearInterval(t)
  }, [pausado])
  const src = (i: number) => `${import.meta.env.BASE_URL}ex/${nome}-${i}.jpg`
  return (
    <button className="foto-mov" onClick={() => setPausado(p => !p)} aria-label={pausado ? 'Animar' : 'Pausar'}>
      {/* as duas ficam carregadas; só a opacidade troca, sem piscar */}
      <img src={src(0)} alt={alt + ' (início)'} style={{ opacity: quadro === 0 ? 1 : 0 }} />
      <img src={src(1)} alt={alt + ' (fim)'} style={{ opacity: quadro === 1 ? 1 : 0 }} />
      <span className="foto-mov-rotulo">{quadro === 0 ? 'Início' : 'Fim'}{pausado ? ' · pausado' : ''}</span>
    </button>
  )
}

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
      {foto ? (
        <FotoMovimento nome={foto} alt={ex.nome} />
      ) : (
        <a className="foto-vazia-ex" href={linkVideo(ex)} target="_blank" rel="noreferrer">
          <span className="play-redondo"><Icone nome="play" tam={22} /></span>
          <span>Ver vídeo de execução</span>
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
      {foto && <a className="btn bloco mt" href={linkVideo(ex)} target="_blank" rel="noreferrer"><Icone nome="play" tam={16} /> Ver vídeo de execução</a>}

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
