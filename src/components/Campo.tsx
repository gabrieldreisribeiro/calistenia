import type { InputHTMLAttributes, ReactNode } from 'react'

/**
 * Campo com rótulo flutuante: o nome fica dentro do campo e sobe quando
 * você toca ou preenche. A unidade (kg, cm…) fica do lado direito.
 */
export function Campo({ rotulo, unidade, icone, sempreEmCima, ...input }: InputHTMLAttributes<HTMLInputElement> & {
  rotulo: string
  unidade?: string
  icone?: ReactNode
  /** para campos que sempre mostram algo (data) */
  sempreEmCima?: boolean
}) {
  return (
    <label className={'flut' + (sempreEmCima ? ' cheio' : '') + (icone ? ' com-icone' : '')}>
      {icone && <span className="flut-icone">{icone}</span>}
      <input {...input} placeholder=" " />
      <span className="flut-rotulo">{rotulo}</span>
      {unidade && <span className="flut-un">{unidade}</span>}
    </label>
  )
}
