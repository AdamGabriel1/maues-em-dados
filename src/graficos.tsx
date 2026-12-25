/** Aparência comum dos gráficos com eixos. */
export const CORES = ['#0b6e58', '#b52c1b', '#5a5fb0']
export const eixo = { stroke: '#8a968f', tick: { fill: '#46544d', fontSize: 13 }, tickLine: false }
export const margem = { top: 12, right: 12, bottom: 0, left: 0 }

export function Legenda({ itens }: { itens: [string, string][] }) {
  return <ul className="legenda">{itens.map(([nome, cor]) => <li key={nome} style={{ '--cor': cor } as React.CSSProperties}>{nome}</li>)}</ul>
}
