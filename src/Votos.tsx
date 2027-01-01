import { useMemo, useState } from 'react'
import { decimal, numero, type Dados } from './dados.ts'
import { BaixarCsv, Fonte } from './Grafico.tsx'
import { projetar, type Ponto } from './locais.ts'
import { ComJson } from './usarJson.tsx'
import { resumo, type Secoes } from './votos.ts'

export default function Votos({ locais }: Dados) {
  return (
    <>
      <h1>Votos por lugar</h1>
      <p className="abertura">Em que locais de votação de Maués cada candidatura foi mais votada, seção por seção.</p>
      <ComJson<Secoes> nome="secoes">{(doc) => <Conteudo doc={doc} contorno={locais.contorno} />}</ComJson>
    </>
  )
}

function Conteudo({ doc, contorno }: { doc: Secoes; contorno: Ponto[] }) {
  const turnos = useMemo(() => doc.eleicoes.flatMap((e) => e.turnos.map((t) => ({ ...t, chave: `${e.ano}-${t.turno}`, ano: e.ano, rotulo: `${e.cargo}, ${e.ano}${e.turnos.length > 1 ? `, ${t.turno}º turno` : ''}` }))).reverse(), [doc])
  const [chave, setChave] = useState(turnos[0].chave)
  const [escolhida, setEscolhida] = useState(0)
  const [perto, setPerto] = useState(false)
  const t = turnos.find((x) => x.chave === chave)!
  const r = useMemo(() => resumo(t, escolhida), [t, escolhida])
  const nome = t.candidaturas[escolhida].nome
  const { xy, porKm } = useMemo(() => projetar(contorno, 600), [contorno])
  const pontos = r.locais.flatMap((l) => (l.ponto ? [{ ...l, em: xy(l.ponto) }] : []))
  const semLugar = r.locais.length - pontos.length

  // A cidade é onde os locais se concentram: a mediana não se deixa levar pelos distantes.
  const meio = (i: 0 | 1) => pontos.map((p) => p.em[i]).sort((a, b) => a - b)[Math.floor(pontos.length / 2)]
  const raio = 3 * porKm
  const [xs, ys] = [pontos.map((p) => p.em[0]), pontos.map((p) => p.em[1])]
  const quadro = perto ? [meio(0) - raio, meio(1) - raio, 2 * raio, 2 * raio]
    : [Math.min(...xs) - 20, Math.min(...ys) - 20, Math.max(...xs) - Math.min(...xs) + 40, Math.max(...ys) - Math.min(...ys) + 40]
  const escala = quadro[2] / 620

  return (
    <>
      <div className="filtros dois">
        <label>Eleição<select value={chave} onChange={(e) => { setChave(e.target.value); setEscolhida(0) }}>{turnos.map((x) => <option key={x.chave} value={x.chave}>{x.rotulo}</option>)}</select></label>
        <label>Candidatura<select value={escolhida} onChange={(e) => setEscolhida(Number(e.target.value))}>{t.candidaturas.map((c, i) => <option key={c.numero} value={i}>{c.nome}</option>)}</select></label>
      </div>
      <p role="status">
        <strong>{nome}</strong> teve {numero(r.votos)} votos, {decimal(r.parte)}% dos válidos, e ficou em primeiro lugar em {r.venceu} de {r.locais.length} locais.
      </p>
      {pontos.length > 0 && <>
        <div className="botoes"><button type="button" aria-pressed={perto} onClick={() => setPerto(!perto)}>{perto ? 'Ver todos os locais' : 'Aproximar da cidade'}</button></div>
        <svg className="mapa" viewBox={quadro.map((n) => n.toFixed(2)).join(' ')} role="img" aria-label={`Mapa da votação de ${nome}. Os números estão na tabela abaixo.`}>
          <path className="chao" d={`M${contorno.map((p) => xy(p).map((n) => n.toFixed(1)).join(' ')).join('L')}Z`} />
          {pontos.toSorted((a, b) => b.parte - a.parte).map((p) => (
            // Área proporcional à porcentagem: 100% ocupa raio 26.
            <circle key={p.secoes[0].numero} cx={p.em[0]} cy={p.em[1]} r={Math.max(2.5, 2.6 * Math.sqrt(p.parte)) * escala} className={p.primeiro === nome ? 'voto primeiro' : 'voto'}>
              <title>{`${p.nome}: ${decimal(p.parte)}%`}</title>
            </circle>
          ))}
        </svg>
        <ul className="legenda"><li className="l-primeiro">Ficou em primeiro lugar</li><li className="l-outro">Não ficou em primeiro</li></ul>
        <p className="nota">Quanto maior o círculo, maior a parte dos votos. Mostra porcentagem, não quantidade: um local pequeno pode ter círculo grande.</p>
      </>}
      {semLugar > 0 && <p className="nota">{semLugar === r.locais.length ? 'O TSE não publicou a localização dos locais desta eleição, por isso não há mapa.' : `${semLugar === 1 ? '1 local não tem localização na fonte e só aparece' : `${semLugar} locais não têm localização na fonte e só aparecem`} na lista.`}</p>}

      <h2>Por local de votação</h2>
      <ul className="escolas">
        {r.locais.map((l) => (
          <li key={l.secoes[0].numero}><details>
            <summary><span className="nome">{l.nome}</span><span className="quantas">{decimal(l.parte)}%</span><span className="onde">{numero(l.votos)} de {numero(l.validos)} votos válidos. Primeiro lugar: {l.primeiro}</span></summary>
            <dl>{l.secoes.map((s) => <div key={s.numero}><dt>Seção {s.numero}</dt><dd>{numero(s.votos)} de {numero(s.validos)} ({decimal(s.parte)}%)</dd></div>)}</dl>
          </details></li>
        ))}
      </ul>
      <p className="botoes"><BaixarCsv meta={doc.meta} arquivo={`maues-votos-${t.chave}`} tabela={{
        colunas: ['Local', 'Seção', ...t.candidaturas.map((c) => c.nome), 'Brancos', 'Nulos'],
        linhas: t.locais.flatMap((l) => l.secoes.map((s) => [l.nome, ...s])),
      }} /></p>
      <p className="nota">
        Maués tem uma só zona eleitoral. O resultado é o da urna: decisões posteriores da Justiça Eleitoral podem não aparecer. A pessoa vota perto de onde
        se cadastrou, que pode não ser onde mora hoje. Quando o TSE não publica a posição de um local, usamos a da eleição mais próxima. O voto é secreto, e estes totais não dizem como ninguém votou.
      </p>
      <Fonte meta={doc.meta} />
    </>
  )
}
