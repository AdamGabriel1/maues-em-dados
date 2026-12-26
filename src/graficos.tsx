/** Aparência comum dos gráficos com eixos. As cores vêm do CSS e acompanham o tema claro ou escuro. */
export const CORES = ['var(--c1)', 'var(--c2)', 'var(--c3)']
export const GRADE = 'var(--grade)'
export const FAIXA = 'var(--faixa-rio)'
export const cursor = { fill: 'var(--suave)' }
export const eixo = { stroke: 'var(--eixo)', tick: { fill: 'var(--tinta-2)', fontSize: 13 }, tickLine: false }
export const margem = { top: 12, right: 12, bottom: 0, left: 0 }

export function Legenda({ itens }: { itens: [string, string][] }) {
  return <ul className="legenda">{itens.map(([nome, cor]) => <li key={nome} style={{ '--cor': cor } as React.CSSProperties}>{nome}</li>)}</ul>
}
