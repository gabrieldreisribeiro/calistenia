import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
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
import Treinos from './pages/Treinos'

const ABAS = [
  { to: '/', icone: '🏠', nome: 'Início', fim: true },
  { to: '/treino', icone: '⏱️', nome: 'Treino' },
  { to: '/exercicios', icone: '🤸', nome: 'Exercícios' },
  { to: '/evolucao', icone: '📈', nome: 'Evolução' },
  { to: '/dieta', icone: '🍽️', nome: 'Dieta' },
]

export default function App() {
  const loc = useLocation()
  const emSessao = loc.pathname === '/treino/sessao'
  return (
    <>
      <main className="app">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/perfil" element={<Perfil />} />
          <Route path="/treino" element={<Treinos />} />
          <Route path="/treino/novo" element={<TreinoEditor />} />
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
            <NavLink key={a.to} to={a.to} end={a.fim}>
              <span>{a.icone}</span>
              <span>{a.nome}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </>
  )
}
