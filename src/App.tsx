import { useEffect } from 'react'
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { ligarBotaoVoltar } from './lib/voltar'
import { Icone, type NomeIcone } from './components/Icone'
import Alimentos from './pages/Alimentos'
import AlimentoForm from './pages/AlimentoForm'
import CheckinForm from './pages/CheckinForm'
import Dieta from './pages/Dieta'
import ExercicioDetalhe from './pages/ExercicioDetalhe'
import ExercicioForm from './pages/ExercicioForm'
import Exercicios from './pages/Exercicios'
import Evolucao from './pages/Evolucao'
import Historico from './pages/Historico'
import Home from './pages/Home'
import Perfil from './pages/Perfil'
import RefeicaoEditor from './pages/RefeicaoEditor'
import Refeicoes from './pages/Refeicoes'
import Sessao from './pages/Sessao'
import SessaoDetalhe from './pages/SessaoDetalhe'
import TreinoEditor from './pages/TreinoEditor'
import Sugestoes from './pages/Sugestoes'
import Treinos from './pages/Treinos'

// 4 abas: a biblioteca de exercícios fica dentro de Treino
const ABAS: { to: string; icone: NomeIcone; nome: string; tambem?: string }[] = [
  { to: '/', icone: 'inicio', nome: 'Início' },
  { to: '/treino', icone: 'treino', nome: 'Treino', tambem: '/exercicios' },
  { to: '/evolucao', icone: 'evolucao', nome: 'Evolução' },
  { to: '/dieta', icone: 'dieta', nome: 'Dieta' },
]

function ativa(a: (typeof ABAS)[number], path: string) {
  if (a.to === '/') return path === '/' || path === '/perfil'
  return path.startsWith(a.to) || (!!a.tambem && path.startsWith(a.tambem))
}

export default function App() {
  const loc = useLocation()
  const nav = useNavigate()
  useEffect(() => ligarBotaoVoltar(r => nav(r, { replace: true }), () => window.location.hash.replace(/^#/, '') || '/'), []) // eslint-disable-line react-hooks/exhaustive-deps
  const emSessao = loc.pathname === '/treino/sessao'
  return (
    <>
      <main className="app">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/perfil" element={<Perfil />} />
          <Route path="/treino" element={<Treinos />} />
          <Route path="/treino/novo" element={<TreinoEditor />} />
          <Route path="/treino/sugestoes" element={<Sugestoes />} />
          <Route path="/treino/editar/:id" element={<TreinoEditor />} />
          <Route path="/treino/sessao" element={<Sessao />} />
          <Route path="/treino/historico" element={<Historico />} />
          <Route path="/treino/historico/:id" element={<SessaoDetalhe />} />
          <Route path="/exercicios" element={<Exercicios />} />
          <Route path="/exercicios/novo" element={<ExercicioForm />} />
          <Route path="/exercicios/editar/:id" element={<ExercicioForm />} />
          <Route path="/exercicios/:id" element={<ExercicioDetalhe />} />
          <Route path="/evolucao" element={<Evolucao />} />
          <Route path="/evolucao/checkin" element={<CheckinForm />} />
          <Route path="/evolucao/checkin/:id" element={<CheckinForm />} />
          <Route path="/dieta" element={<Dieta />} />
          <Route path="/dieta/alimentos" element={<Alimentos />} />
          <Route path="/dieta/alimentos/novo" element={<AlimentoForm />} />
          <Route path="/dieta/alimentos/editar/:id" element={<AlimentoForm />} />
          <Route path="/dieta/refeicoes" element={<Refeicoes />} />
          <Route path="/dieta/refeicoes/:id" element={<RefeicaoEditor />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      {!emSessao && (
        <nav className="nav">
          {ABAS.map(a => (
            <NavLink key={a.to} to={a.to} className={() => (ativa(a, loc.pathname) ? 'active' : '')}>
              <Icone nome={a.icone} />
              <span>{a.nome}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </>
  )
}
