import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icone } from '../components/Icone'
import { ThumbExercicio } from '../components/Midia'
import { Modal, Topo } from '../components/ui'
import { PROGRAMAS, type Programa } from '../data/programas'
import { useConfig } from '../db'
import { useMapaExercicios } from '../lib/exercicios'
import { DIAS_LETRA, semanaDoPlano } from '../lib/plano'
import { usarPrograma } from '../lib/programa'

/** faixa da semana: S T Q Q S S D com a letra do treino de cada dia */
function SemanaPrograma({ p }: { p: Programa }) {
  return (
    <div className="prog-semana">
      {DIAS_LETRA.map((l, d) => {
        const t = p.treinos.find(x => x.dias.includes(d))
        return (
          <div key={d} className={t ? 'on' : ''}>
            <span>{l}</span>
            <b>{t ? t.letra : '–'}</b>
          </div>
        )
      })}
    </div>
  )
}

export default function Sugestoes() {
  const nav = useNavigate()
  const cfg = useConfig()
  const mapa = useMapaExercicios()
  const [aberto, setAberto] = useState<string>()
  const [confirmar, setConfirmar] = useState<Programa>()
  const emUso = cfg.programa?.id
  const semana = semanaDoPlano(cfg.planoInicio)
  const recomendado = emUso ? undefined : 'ini-abc-1'

  return (
    <div className="tela">
      <Topo titulo="Sugestões de treino" voltar />
      <p className="sub">
        Como na academia: você repete os mesmos treinos <b style={{ color: 'var(--texto)' }}>A, B e C</b> por algumas semanas, até o corpo se acostumar, e aí troca.
        Escolha um programa e ele vira os seus treinos, já com os dias da semana.
      </p>

      <div className="secao">Sequência sugerida</div>
      <p className="sub peq" style={{ marginTop: 0 }}>Mês 1 (adaptação) → Mês 2 (força) → Mês 3 (ABCABC, 6x por semana)</p>

      {PROGRAMAS.map(p => {
        const ab = aberto === p.id
        const usando = emUso === p.id
        return (
          <div key={p.id} className={'card' + (usando || recomendado === p.id ? ' destaque' : '')}>
            <button className="item-btn" style={{ width: '100%', textAlign: 'left' }} onClick={() => setAberto(ab ? undefined : p.id)}>
              <div className="entre">
                <b style={{ fontSize: '1.05rem' }}>{p.nome}</b>
                <span className="sub"><Icone nome={ab ? 'cima' : 'baixo'} tam={18} /></span>
              </div>
              <div className="linha wrap" style={{ gap: 6, margin: '6px 0' }}>
                <span className={'tag ' + (p.nivel === 'Iniciante' ? 'n1' : 'n2')}>{p.nivel}</span>
                <span className="tag">{p.vezes}x por semana</span>
                <span className="tag">{p.semanas} semanas</span>
                {usando && <span className="tag ok">em uso · semana {semana} de {p.semanas}</span>}
                {recomendado === p.id && <span className="tag ok">recomendado para começar</span>}
              </div>
              <SemanaPrograma p={p} />
              <p className="sub peq" style={{ margin: '8px 0 0' }}>{p.resumo}</p>
            </button>

            {ab && (
              <div className="mt">
                <p className="peq">{p.porque}</p>
                {p.treinos.map(t => (
                  <div key={t.letra} className="mt">
                    <b>{t.letra} · {t.nome}</b>
                    <div className="lista">
                      {t.itens.map((it, i) => {
                        const ex = mapa.get(it.exId)
                        if (!ex) return null
                        return (
                          <div key={i} className="item peq">
                            <ThumbExercicio ex={ex} />
                            <span className="cresce">{ex.nome}</span>
                            <span className="sub num">{it.series}×{it.alvo}{ex.tipo === 'tempo' ? 's' : ''}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
                <button className="btn pri gg bloco mt" disabled={usando} onClick={() => setConfirmar(p)}>
                  {usando ? 'Você já está neste programa' : 'Usar este programa'}
                </button>
              </div>
            )}
          </div>
        )
      })}

      <p className="sub peq centro">Depois de escolher, você pode editar qualquer treino: trocar exercícios, séries e dias.</p>

      <Modal aberto={!!confirmar} fechar={() => setConfirmar(undefined)} titulo={confirmar?.nome}>
        {confirmar && (
          <div className="col">
            <p>Vão ser criados os treinos {confirmar.treinos.map(t => t.letra).join(', ')} com os dias da semana, e a contagem de semanas começa hoje.</p>
            <p className="sub peq">Seus treinos atuais continuam salvos na lista (e o histórico também). Eles só saem do plano da semana.</p>
            <button className="btn pri gg bloco" onClick={async () => { await usarPrograma(confirmar); setConfirmar(undefined); nav('/treino') }}>
              Começar programa
            </button>
          </div>
        )}
      </Modal>
    </div>
  )
}
