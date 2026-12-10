/**
 * Botão/gesto "voltar" do Android.
 * Ordem: fecha a janela (modal) aberta → volta para a tela anterior → vai para o Início → minimiza o app.
 */
import { App } from '@capacitor/app'
import { ehApp } from './nativo'

const fechadores: (() => void)[] = []

/** modais se registram aqui enquanto estão abertos; devolve a função que tira o registro */
export function aoVoltar(fechar: () => void) {
  fechadores.push(fechar)
  return () => {
    const i = fechadores.lastIndexOf(fechar)
    if (i >= 0) fechadores.splice(i, 1)
  }
}

let ligado = false
export function ligarBotaoVoltar(irPara: (rota: string) => void, rotaAtual: () => string) {
  if (!ehApp() || ligado) return
  ligado = true
  App.addListener('backButton', ({ canGoBack }) => {
    const fechar = fechadores[fechadores.length - 1]
    if (fechar) return fechar()
    if (canGoBack && window.history.length > 1) return window.history.back()
    if (rotaAtual() !== '/') return irPara('/')
    App.minimizeApp()
  })
}
