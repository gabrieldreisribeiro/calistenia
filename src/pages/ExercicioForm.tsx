import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { SeletorExercicio } from '../components/SeletorExercicio'
import { Topo } from '../components/ui'
import { EQUIPAMENTOS, NIVEIS, TRILHAS } from '../data/exercicios'
import { db } from '../db'
import { useMapaExercicios } from '../lib/exercicios'
import { uid } from '../lib/util'
import type { Exercicio, Nivel, TipoEx, Trilha } from '../types'

const linhas = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean)

export default function ExercicioForm() {
  const { id } = useParams()
  const nav = useNavigate()
  const mapa = useMapaExercicios()
  const original = id ? mapa.get(id) : undefined
  const [carregado, setCarregado] = useState(!id)
  const [f, setF] = useState({
    nome: '', trilha: 'empurrar' as Trilha, nivel: 1 as Nivel, tipo: 'reps' as TipoEx, equip: ['nenhum'] as string[],
    musculos: '', passos: '', erros: '', prepara: [] as string[], metaSeries: 3, metaValor: 12, video: '', dica: '',
  })
  const [sel, setSel] = useState(false)

  useEffect(() => {
    if (carregado || !original) return
    setF({
      nome: original.nome, trilha: original.trilha, nivel: original.nivel, tipo: original.tipo, equip: original.equip,
      musculos: original.musculos, passos: original.passos.join('\n'), erros: original.erros.join('\n'), prepara: original.prepara,
      metaSeries: original.meta?.series ?? 3, metaValor: original.meta?.valor ?? 12, video: original.video ?? '', dica: original.dica ?? '',
    })
    setCarregado(true)
  }, [original, carregado])

  const set = (p: Partial<typeof f>) => setF(x => ({ ...x, ...p }))
  const toggleEquip = (e: string) => set({ equip: f.equip.includes(e) ? f.equip.filter(x => x !== e) : [...f.equip.filter(x => x !== 'nenhum'), e] })

  const salvar = async () => {
    if (!f.nome.trim()) return alert('Dê um nome ao exercício.')
    const ex: Exercicio = {
      id: id ?? 'meu-' + uid(),
      nome: f.nome.trim(), trilha: f.trilha, nivel: f.nivel, tipo: f.tipo,
      equip: f.equip.length ? f.equip : ['nenhum'],
      musculos: f.musculos.trim(), passos: linhas(f.passos), erros: linhas(f.erros), prepara: f.prepara,
      meta: { series: f.metaSeries, valor: f.metaValor },
      video: f.video.trim() || undefined, dica: f.dica.trim() || undefined, custom: true,
    }
    await db.exercicios.put(ex)
    nav('/exercicios/' + ex.id, { replace: true })
  }

  return (
    <div>
      <Topo titulo={id ? 'Editar exercício' : 'Novo exercício'} voltar />
      <div className="col">
        <label className="campo">Nome<input value={f.nome} onChange={e => set({ nome: e.target.value })} /></label>
        <div className="grade2">
          <label className="campo">Trilha
            <select value={f.trilha} onChange={e => set({ trilha: e.target.value as Trilha })}>
              {(Object.keys(TRILHAS) as Trilha[]).map(t => <option key={t} value={t}>{TRILHAS[t].nome}</option>)}
            </select>
          </label>
          <label className="campo">Nível
            <select value={f.nivel} onChange={e => set({ nivel: Number(e.target.value) as Nivel })}>
              {([1, 2, 3] as Nivel[]).map(n => <option key={n} value={n}>{NIVEIS[n]}</option>)}
            </select>
          </label>
        </div>
        <label className="campo">Contagem
          <select value={f.tipo} onChange={e => set({ tipo: e.target.value as TipoEx })}>
            <option value="reps">Por repetições</option>
            <option value="tempo">Por tempo (isometria)</option>
          </select>
        </label>
        <div>
          <div className="sub peq">Equipamentos necessários</div>
          <div className="linha wrap" style={{ gap: 6, marginTop: 6 }}>
            {Object.entries(EQUIPAMENTOS).map(([k, v]) => (
              <button key={k} className={'chip' + (f.equip.includes(k) ? ' on' : '')} onClick={() => (k === 'nenhum' ? set({ equip: ['nenhum'] }) : toggleEquip(k))}>{v}</button>
            ))}
          </div>
        </div>
        <label className="campo">Músculos trabalhados<input value={f.musculos} onChange={e => set({ musculos: e.target.value })} /></label>
        <label className="campo">Como executar (um passo por linha)<textarea rows={4} value={f.passos} onChange={e => set({ passos: e.target.value })} /></label>
        <label className="campo">Erros comuns (um por linha)<textarea rows={3} value={f.erros} onChange={e => set({ erros: e.target.value })} /></label>
        <div className="grade2">
          <label className="campo">Meta: séries<input type="number" inputMode="numeric" value={f.metaSeries} onChange={e => set({ metaSeries: Number(e.target.value) || 1 })} /></label>
          <label className="campo">Meta: {f.tipo === 'tempo' ? 'segundos' : 'reps'}<input type="number" inputMode="numeric" value={f.metaValor} onChange={e => set({ metaValor: Number(e.target.value) || 1 })} /></label>
        </div>
        <div>
          <div className="sub peq">Este exercício prepara para:</div>
          <div className="linha wrap" style={{ gap: 6, marginTop: 6 }}>
            {f.prepara.map(p => (
              <button key={p} className="chip on" onClick={() => set({ prepara: f.prepara.filter(x => x !== p) })}>{mapa.get(p)?.nome ?? p} ✕</button>
            ))}
            <button className="chip" onClick={() => setSel(true)}>+ adicionar</button>
          </div>
        </div>
        <label className="campo">Vídeo do YouTube (opcional: cole um link para trocar o vídeo que aparece no app)<input value={f.video} onChange={e => set({ video: e.target.value })} placeholder="https://youtube.com/watch?v=… ou youtu.be/…" /></label>
        <label className="campo">Dica (opcional)<input value={f.dica} onChange={e => set({ dica: e.target.value })} /></label>
        <button className="btn pri gg bloco" onClick={salvar}>Salvar</button>
      </div>
      <SeletorExercicio aberto={sel} fechar={() => setSel(false)} escolher={e => !f.prepara.includes(e.id) && set({ prepara: [...f.prepara, e.id] })} />
    </div>
  )
}
