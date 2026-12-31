import type { Meses } from './calendario.ts'
import { MESES } from './dados.ts'

/** Uma linha por atividade, com os meses marcados e o mês atual em destaque. */
export function TabelaMeses({ titulo, coluna = 'Etapa', linhas }: { titulo: string; coluna?: string; linhas: Meses }) {
  const agora = new Date().getMonth()
  return (
    <div className="rolagem calendario" tabIndex={0} role="region" aria-label={`Tabela: ${titulo}`}>
      <table>
        <thead>
          <tr><th scope="col">{coluna}</th>{MESES.map((m, i) => <th key={m} scope="col" className={i === agora ? 'agora' : undefined}>{m}</th>)}</tr>
        </thead>
        <tbody>
          {linhas.map(([nome, meses]) => (
            <tr key={nome}>
              <th scope="row">{nome}</th>
              {MESES.map((m, i) => <td key={m}>{meses.includes(i + 1) && <span className="marcado"><span className="so-leitor">sim</span></span>}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
