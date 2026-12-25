import { data, discar, type Dados } from './dados.ts'

const SEIS_MESES = 182 * 864e5

export default function Servicos({ servicos }: Dados) {
  const antigo = Date.now() - Date.parse(servicos.conferido_em) > SEIS_MESES
  return (
    <>
      <h1>Telefones e serviços</h1>
      <p className="abertura">
        Consultados nas páginas oficiais em {data(servicos.conferido_em)}. Depois da primeira visita, esta lista abre sem internet.
      </p>
      {antigo && <p role="note"><strong>Esta lista tem mais de seis meses. Confirme o número antes de precisar dele.</strong></p>}
      {servicos.grupos.map((g) => (
        <section key={g.nome}>
          <h2>{g.nome}</h2>
          {g.nota && <p>{g.nota}</p>}
          <ul className="servicos">
            {g.itens.map((s) => (
              <li key={s.nome}>
                <h3>{s.nome}</h3>
                {s.telefones?.map((t) => <a key={t} className="telefone" href={`tel:${discar(t)}`} aria-label={`Ligar para ${s.nome}: ${t}`}>{t}</a>)}
                {s.whatsapp && <a className="telefone" href={`https://wa.me/${discar(s.whatsapp).slice(1)}`}>{s.whatsapp} (WhatsApp)</a>}
                {s.endereco && <p>{s.endereco}</p>}
                {s.horario && <p>{s.horario}</p>}
                {s.nota && <p className="nota">{s.nota}</p>}
                <p className="fonte">Fonte: <a href={s.url}>{s.fonte}</a></p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
