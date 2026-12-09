import { type ReactNode, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Topo } from '../components/ui'
import { EQUIPAMENTOS } from '../data/exercicios'
import { salvarConfig, useConfig, usePesoAtual } from '../db'
import { ATIVIDADES, calcularMetas } from '../lib/alimentos'
import { exportarBackup, importarBackup } from '../lib/backup'
import { hoje, idade } from '../lib/util'
import { vozSuportada } from '../lib/voz'
import type { Config } from '../types'

export default function Perfil() {
  const cfg = useConfig()
  const peso = usePesoAtual()
  const metas = calcularMetas(cfg, peso)
  const arq = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const set = (p: Partial<Config>) => salvarConfig(p)
  const num = (v: string) => (v === '' ? undefined : Number(v.replace(',', '.')))

  return (
    <div>
      <Topo titulo="Perfil e configurações" voltar />

      <div className="card col">
        <h3>Sobre você</h3>
        <label className="campo">Nome<input value={cfg.nome ?? ''} onChange={e => set({ nome: e.target.value })} /></label>
        <div className="grade2">
          <label className="campo">Sexo
            <select value={cfg.sexo} onChange={e => set({ sexo: e.target.value as 'm' | 'f' })}>
              <option value="m">Masculino</option><option value="f">Feminino</option>
            </select>
          </label>
          <label className="campo">Altura (cm)<input type="number" inputMode="decimal" value={cfg.altura ?? ''} onChange={e => set({ altura: num(e.target.value) })} /></label>
        </div>
        {/* key: remonta quando a data salva chega do banco */}
        <SeletorData key={'n' + (cfg.nascimento ?? '')} rotulo="Data de nascimento" anos={anosAte(new Date().getFullYear() - 10, 1930)} valor={cfg.nascimento} mudar={v => set({ nascimento: v })} />
        <div className="campo">
          <span className="sub" style={{ fontSize: '0.82rem' }}>Peso atual</span>
          <div className="entre">
            <span>{peso ? <><b>{peso} kg</b> <span className="sub peq">do último check-in</span></> : <span className="sub">Ainda não registrado</span>}</span>
            <Link className="btn mini" to="/evolucao/checkin">{peso ? 'Atualizar' : 'Registrar peso'}</Link>
          </div>
        </div>
        <SeletorData key={'i' + (cfg.inicio ?? '')} rotulo="Dia em que comecei a treinar" dica="O app pede foto, peso e medidas a cada 7 dias a partir dele."
          anos={anosAte(new Date().getFullYear(), new Date().getFullYear() - 3)} valor={cfg.inicio} mudar={v => set({ inicio: v })}
          extra={!cfg.inicio && <button className="btn mini" onClick={() => set({ inicio: hoje() })}>Hoje</button>} />
      </div>

      <div className="card col">
        <h3>Metas de dieta</h3>
        <label className="campo">Nível de atividade
          <select value={cfg.atividade} onChange={e => set({ atividade: Number(e.target.value) })}>
            {ATIVIDADES.map(a => <option key={a.v} value={a.v}>{a.nome}</option>)}
          </select>
        </label>
        <label className="campo">Objetivo
          <select value={cfg.objetivo} onChange={e => set({ objetivo: e.target.value as Config['objetivo'] })}>
            <option value="perder">Perder gordura (−450 kcal)</option>
            <option value="manter">Manter peso / recomposição</option>
            <option value="ganhar">Ganhar massa (+300 kcal)</option>
          </select>
        </label>
        <div className="grade2">
          <label className="campo">Proteína (g por kg)<input type="number" inputMode="decimal" step="0.1" value={cfg.protKg} onChange={e => set({ protKg: num(e.target.value) ?? 1.8 })} /></label>
          <label className="campo">Gordura (g por kg)<input type="number" inputMode="decimal" step="0.1" value={cfg.gordKg} onChange={e => set({ gordKg: num(e.target.value) ?? 0.9 })} /></label>
        </div>
        <label className="campo">Meta de calorias manual (deixe vazio para calcular)
          <input type="number" inputMode="numeric" value={cfg.metaKcal ?? ''} onChange={e => set({ metaKcal: num(e.target.value) })} />
        </label>
        <label className="campo">Meta de água (ml)<input type="number" inputMode="numeric" value={cfg.aguaMeta} onChange={e => set({ aguaMeta: num(e.target.value) ?? 3000 })} /></label>
        <div className="stat">
          {metas.completo ? (
            <>
              <span>Idade {idade(cfg.nascimento)} · TMB {metas.tmb} kcal · gasto diário ≈ {metas.tdee} kcal</span>
              <b>{metas.kcal} kcal · P {metas.p} g · C {metas.c} g · G {metas.g} g</b>
            </>
          ) : (
            <span>Preencha sexo, nascimento, altura e faça um check-in de peso para calcular.</span>
          )}
        </div>
        <p className="sub peq">Fórmula Mifflin-St Jeor. É uma estimativa: ajuste conforme seu peso evoluir nas semanas.</p>
      </div>

      <div className="card col">
        <h3>Treino</h3>
        <div className="sub peq">Equipamentos que eu tenho:</div>
        <div className="linha wrap" style={{ gap: 6 }}>
          {Object.entries(EQUIPAMENTOS).filter(([k]) => k !== 'nenhum').map(([k, v]) => (
            <button key={k} className={'chip' + (cfg.equip.includes(k) ? ' on' : '')} onClick={() => set({ equip: cfg.equip.includes(k) ? cfg.equip.filter(x => x !== k) : [...cfg.equip, k] })}>{v}</button>
          ))}
        </div>
        <label className="campo">Descanso padrão (segundos)<input type="number" inputMode="numeric" value={cfg.descansoPadrao} onChange={e => set({ descansoPadrao: num(e.target.value) ?? 90 })} /></label>
        <label className="check"><input type="checkbox" checked={cfg.falar} onChange={e => set({ falar: e.target.checked })} /> App fala comigo (“Valendo!”, “Descansa”, “Descanso acabou, série 2”)</label>
        <label className="check"><input type="checkbox" checked={cfg.voz} disabled={!vozSuportada()} onChange={e => set({ voz: e.target.checked })} /> Comandos de voz durante o treino {vozSuportada() ? '' : '(não suportado neste navegador)'}</label>
        <p className="sub peq">Comandos: “começar”, “parar”/“terminei”, “pular”, “fiz 12”, “encerrar treino”. Funciona no Chrome (Android) e precisa de internet para reconhecer a fala.</p>
      </div>

      <div className="card col">
        <h3>Backup</h3>
        <p className="sub peq">Seus dados ficam <b>só neste celular</b>. Se você limpar os dados do navegador ou trocar de aparelho, perde tudo. Faça backup de vez em quando e guarde o arquivo (Drive, WhatsApp para você mesmo…).</p>
        {cfg.ultimoBackup && <p className="peq">Último backup: {new Date(cfg.ultimoBackup).toLocaleString('pt-BR')}</p>}
        <button className="btn pri" onClick={() => exportarBackup().then(() => setMsg('Backup baixado'))}>Exportar backup</button>
        <button className="btn" onClick={() => arq.current?.click()}>Restaurar backup</button>
        <input ref={arq} type="file" accept="application/json,.json" hidden onChange={async e => {
          const f = e.target.files?.[0]
          if (!f) return
          if (!confirm('Restaurar vai SUBSTITUIR todos os dados atuais. Continuar?')) return
          try { await importarBackup(f); setMsg('Backup restaurado') } catch (err) { setMsg('Erro: ' + (err as Error).message) }
          e.target.value = ''
        }} />
        {msg && <p className="peq">{msg}</p>}
      </div>
    </div>
  )
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const anosAte = (de: number, ate: number) => Array.from({ length: de - ate + 1 }, (_, i) => String(de - i))

/** dia / mês / ano em seletores: o campo de data do celular apagava tudo ao digitar o ano */
function SeletorData({ rotulo, dica, anos, valor, mudar, extra }: { rotulo: string; dica?: string; anos: string[]; valor?: string; mudar: (v: string) => void; extra?: ReactNode }) {
  const [ano0, mes0, dia0] = (valor ?? '').split('-')
  const [dia, setDia] = useState(dia0 ? String(Number(dia0)) : '')
  const [mes, setMes] = useState(mes0 ? String(Number(mes0)) : '')
  const [ano, setAno] = useState(ano0 ?? '')
  const diasNoMes = ano && mes ? new Date(Number(ano), Number(mes), 0).getDate() : 31

  const atualizar = (d: string, m: string, a: string) => {
    setDia(d); setMes(m); setAno(a)
    if (d && m && a) {
      const dd = Math.min(Number(d), new Date(Number(a), Number(m), 0).getDate())
      mudar(`${a}-${m.padStart(2, '0')}-${String(dd).padStart(2, '0')}`)
    }
  }

  return (
    <div className="campo">
      <div className="entre"><span className="sub" style={{ fontSize: '0.82rem' }}>{rotulo}</span>{extra}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr 1.4fr', gap: 8 }}>
        <select aria-label="Dia" value={dia} onChange={e => atualizar(e.target.value, mes, ano)}>
          <option value="">Dia</option>
          {Array.from({ length: diasNoMes }, (_, i) => <option key={i} value={String(i + 1)}>{i + 1}</option>)}
        </select>
        <select aria-label="Mês" value={mes} onChange={e => atualizar(dia, e.target.value, ano)}>
          <option value="">Mês</option>
          {MESES.map((n, i) => <option key={n} value={String(i + 1)}>{n}</option>)}
        </select>
        <select aria-label="Ano" value={ano} onChange={e => atualizar(dia, mes, e.target.value)}>
          <option value="">Ano</option>
          {anos.map(a => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>
      {dica && <span className="sub peq">{dica}</span>}
    </div>
  )
}
