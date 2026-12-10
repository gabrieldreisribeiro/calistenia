import { useEffect, useState } from 'react'
import { FOTOS_EX } from '../data/fotosExercicios'
import { VIDEOS_EX } from '../data/videosExercicios'
import type { Exercicio } from '../types'
import { Icone } from './Icone'

/** id do vídeo: o link que você colou no exercício, ou o vídeo pré-escolhido */
export function videoId(ex: Exercicio): string | undefined {
  if (ex.video) {
    const m = ex.video.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})/)
    if (m) return m[1]
  }
  return VIDEOS_EX[ex.id]?.id
}

const foto = (nome: string, i: number) => `${import.meta.env.BASE_URL}ex/${nome}-${i}.jpg`

/**
 * Player do YouTube dentro do app. Mostra a capa primeiro e só carrega o vídeo quando você toca,
 * para não gastar dados à toa.
 */
export function VideoExercicio({ ex }: { ex: Exercicio }) {
  const id = videoId(ex)
  const [tocando, setTocando] = useState(false)
  if (!id) return null
  if (tocando) {
    return (
      <div className="video-ex">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1`}
          title={'Vídeo: ' + ex.nome}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
    )
  }
  return (
    <button className="video-ex capa" onClick={() => setTocando(true)} aria-label={'Assistir vídeo: ' + ex.nome}>
      <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
      <span className="play-redondo"><Icone nome="play" tam={22} /></span>
      <span className="foto-mov-rotulo">Vídeo de execução</span>
    </button>
  )
}

/** miniatura animada (início ↔ fim do movimento, como um GIF) para listas */
export function ThumbExercicio({ ex }: { ex: Exercicio }) {
  const nome = FOTOS_EX[ex.id]
  if (nome) {
    return (
      <span className="thumb-ex">
        <img src={foto(nome, 0)} alt="" loading="lazy" />
        <img src={foto(nome, 1)} alt="" loading="lazy" className="thumb-fim" />
      </span>
    )
  }
  const id = videoId(ex)
  if (id) return <span className="thumb-ex"><img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" loading="lazy" /></span>
  return <span className="thumb-ex vazia"><Icone nome="play" tam={16} /></span>
}

/** alterna a foto do início e do fim do movimento, como um GIF; toque pausa */
export function FotoMovimento({ nome, alt }: { nome: string; alt: string }) {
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

/** durante o treino: o vídeo de como fazer (se tiver) ou as fotos animadas */
export function MidiaExercicio({ ex }: { ex: Exercicio }) {
  if (videoId(ex)) return <VideoExercicio key={ex.id} ex={ex} />
  const nome = FOTOS_EX[ex.id]
  return nome ? <FotoMovimento key={ex.id} nome={nome} alt={ex.nome} /> : null
}
