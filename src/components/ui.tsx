import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { NIVEIS } from '../data/exercicios'
import { aoVoltar } from '../lib/voltar'
import { Icone } from './Icone'
import type { Nivel } from '../types'

export function Modal({ aberto, fechar, titulo, children }: { aberto: boolean; fechar: () => void; titulo?: string; children: ReactNode }) {
  // o "voltar" do Android fecha a janela em vez de sair da tela
  const ref = useRef(fechar)
  useEffect(() => { ref.current = fechar })
  useEffect(() => (aberto ? aoVoltar(() => ref.current()) : undefined), [aberto])
  if (!aberto) return null
  return (
    <div className="modal-fundo" onClick={fechar}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="entre" style={{ marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>{titulo}</h2>
          <button className="btn icone fantasma" onClick={fechar} aria-label="Fechar" style={{ fontSize: '1.1rem', lineHeight: 1 }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Barra({ valor, max, cor }: { valor: number; max: number; cor?: string }) {
  const pct = max > 0 ? Math.min(100, (valor / max) * 100) : 0
  return (
    <div className="barra">
      <div style={{ width: pct + '%', background: cor }} />
    </div>
  )
}

export function TagNivel({ n }: { n: Nivel }) {
  return <span className={'tag n' + n}>{NIVEIS[n]}</span>
}

export function Topo({ titulo, voltar, direita }: { titulo: string; voltar?: boolean; direita?: ReactNode }) {
  const nav = useNavigate()
  return (
    <div className="entre" style={{ marginBottom: 6 }}>
      <div className="linha cresce">
        {voltar && <button className="btn icone fantasma" onClick={() => nav(-1)} aria-label="Voltar" style={{ marginLeft: -8, transform: 'scaleX(-1)' }}><Icone nome="chevron" tam={22} /></button>}
        <h1 className="trunc" style={{ margin: '0.2rem 0' }}>{titulo}</h1>
      </div>
      {direita}
    </div>
  )
}

export function Stepper({ valor, mudar, passo = 1, min = 0, sufixo }: { valor: number; mudar: (v: number) => void; passo?: number; min?: number; sufixo?: string }) {
  // texto livre enquanto digita (dá pra apagar tudo); só ajusta ao mínimo quando sai do campo
  const [txt, setTxt] = useState<string>()
  return (
    <div className="linha" style={{ gap: 6 }}>
      <button className="btn mini" onClick={() => mudar(Math.max(min, valor - passo))}>−</button>
      <input
        type="text" inputMode="numeric" pattern="[0-9]*"
        value={txt ?? String(valor)}
        onFocus={e => { setTxt(String(valor)); e.target.select() }}
        onChange={e => {
          const t = e.target.value.replace(/\D/g, '').slice(0, 4)
          setTxt(t)
          if (t !== '' && Number(t) >= min) mudar(Number(t))
        }}
        onBlur={() => { if (txt !== undefined) mudar(Math.max(min, Number(txt) || 0)); setTxt(undefined) }}
        style={{ width: 70, textAlign: 'center', padding: 6 }}
      />
      <button className="btn mini" onClick={() => mudar(valor + passo)}>+</button>
      {sufixo && <span className="sub">{sufixo}</span>}
    </div>
  )
}

/** número livre: dá pra apagar e digitar; se sair do campo vazio, volta para o `padrao` */
export function CampoNumero({ rotulo, valor, mudar, padrao, decimal }: { rotulo: string; valor: number; mudar: (v: number) => void; padrao: number; decimal?: boolean }) {
  const [txt, setTxt] = useState<string>()
  const ler = (t: string) => Number(t.replace(',', '.'))
  return (
    <label className="campo">{rotulo}
      <input
        type="text" inputMode={decimal ? 'decimal' : 'numeric'}
        value={txt ?? String(valor).replace('.', decimal ? ',' : '.')}
        onFocus={e => { setTxt(String(valor).replace('.', ',')); e.target.select() }}
        onChange={e => {
          const t = e.target.value.replace(decimal ? /[^\d.,]/g : /\D/g, '')
          setTxt(t)
          if (t !== '' && Number.isFinite(ler(t))) mudar(ler(t))
        }}
        onBlur={() => { if (txt !== undefined && (txt === '' || !Number.isFinite(ler(txt)))) mudar(padrao); setTxt(undefined) }}
      />
    </label>
  )
}
