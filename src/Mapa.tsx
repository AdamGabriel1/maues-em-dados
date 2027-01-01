import { useMemo, useState } from 'react'
import { decimal, numero, soma, type Dados } from './dados.ts'
import { BaixarCsv, Fonte } from './Grafico.tsx'
import { escolasNoMapa, projetar, type Ponto } from './locais.ts'

const LARGURA = 600

export default function Mapa(dados: Dados) {
  const { locais, escolas } = dados
  const [limite, setLimite] = useState(10)
  const [perto, setPerto] = useState(false)
  const [codigo, setCodigo] = useState('')
  const lista = useMemo(() => escolasNoMapa(dados), [dados])
  const { porKm, xy } = useMemo(() => projetar(locais.contorno, LARGURA), [locais])
  const longe = lista.filter((e) => e.km > limite)
  const escolhida = lista.find((e) => e.codigo === codigo)

  // O hospital marca o centro da cidade; 5 km para cada lado cobrem a área urbana.
  const hospital = locais.atendimento.find((u) => u.tipo === 'Hospital') ?? locais.atendimento[0]
  const [cx, cy] = xy([hospital.lon, hospital.lat])
  const raio = 5 * porKm
  // O sul do município é quase todo floresta: o quadro inicial vai só até onde há escolas ou saúde.
  const todos = [...lista.map((e) => e.ponto), ...locais.atendimento.map((u): Ponto => [u.lon, u.lat])].map(xy)
  const [xs, ys] = [todos.map((p) => p[0]), todos.map((p) => p[1])]
  const [x0, y0] = [Math.min(...xs) - 20, Math.min(...ys) - 20]
  const quadro = perto ? [cx - raio, cy - raio, 2 * raio, 2 * raio] : [x0, y0, Math.max(...xs) + 20 - x0, Math.max(...ys) + 20 - y0]
  const t = quadro[2] / 620 // mantém o tamanho dos sinais ao aproximar
  const em = (p: Ponto) => { const [x, y] = xy(p); return `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${t.toFixed(4)})` }
  const semLugar = escolas.dados.length - lista.length

  return (
    <>
      <h1>Mapa das escolas e da saúde</h1>
      <p className="abertura">
        {numero(longe.length)} de {numero(lista.length)} escolas ficam a mais de {limite} km, em linha reta, da unidade pública de saúde mais próxima.
        Nelas estudam {numero(soma(longe.map((e) => e.matriculas)))} alunos.
      </p>
      <p>A escola mostra onde há comunidade. <strong>Pelo rio ou pelo ramal o caminho é mais longo</strong>, e na seca pode levar muito mais tempo.</p>
      <div className="botoes">
        <label>Mostrar como longe <select className="solto" value={limite} onChange={(e) => setLimite(Number(e.target.value))}>
          {[5, 10, 20, 30].map((v) => <option key={v} value={v}>mais de {v} km</option>)}
        </select></label>
        <button type="button" aria-pressed={perto} onClick={() => setPerto(!perto)}>{perto ? 'Ver todas as comunidades' : 'Aproximar da cidade'}</button>
      </div>
      <ul className="legenda sinais">
        <li><svg viewBox="-8 -8 16 16"><circle r="5" className="escola" /></svg>Escola</li>
        <li><svg viewBox="-8 -8 16 16"><path d="M0-7 7 6H-7Z" className="escola-longe" /></svg>Escola longe da saúde</li>
        <li><svg viewBox="-9 -9 18 18"><path d="M-3-8H3V-3H8V3H3V8H-3V3H-8V-3H-3Z" className="saude" /></svg>Unidade de saúde</li>
      </ul>
      <svg className="mapa" viewBox={quadro.map((n) => n.toFixed(2)).join(' ')} role="img" aria-label="Mapa do norte de Maués com as escolas e as unidades de saúde. A lista está abaixo.">
        <path className="chao" d={`M${locais.contorno.map((p) => xy(p).map((n) => n.toFixed(1)).join(' ')).join('L')}Z`} />
        {lista.toReversed().map((e) => (
          <g key={e.codigo} transform={em(e.ponto)} onClick={() => setCodigo(e.codigo)}>
            {e.km > limite ? <path d="M0-7 7 6H-7Z" className="escola-longe" /> : <circle r="4.5" className="escola" />}
            {e.codigo === codigo && <circle r="12" className="anel" />}
            <title>{`${e.nome}: ${decimal(e.km)} km`}</title>
          </g>
        ))}
        {locais.atendimento.map((u) => (
          <g key={u.cnes} transform={em([u.lon, u.lat])}><path d="M-3-8H3V-3H8V3H3V8H-3V3H-8V-3H-3Z" className="saude" /><title>{`${u.tipo}: ${u.nome}`}</title></g>
        ))}
      </svg>
      <p role="status">
        {escolhida ? <><strong>{escolhida.nome}</strong>: {numero(escolhida.matriculas)} alunos, a {decimal(escolhida.km)} km de {escolhida.unidade.nome}.</> : 'Toque numa escola para ver o nome e a distância.'}
      </p>

      <h2>Escolas mais longe da saúde</h2>
      <div className="rolagem" tabIndex={0} role="region" aria-label="Tabela: escolas por distância">
        <table>
          <thead><tr><th scope="col">Escola</th><th scope="col">Alunos</th><th scope="col">Distância (km)</th><th scope="col">Unidade mais próxima</th></tr></thead>
          <tbody>{lista.map((e) => <tr key={e.codigo}><th scope="row">{e.nome}</th><td>{numero(e.matriculas)}</td><td>{decimal(e.km)}</td><td>{e.unidade.nome}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="botoes">
        <BaixarCsv meta={locais.meta} arquivo="maues-escolas-distancia-saude" tabela={{
          colunas: ['Código INEP', 'Escola', 'Zona', 'Alunos', 'Distância em linha reta (km)', 'Unidade mais próxima', 'Longitude', 'Latitude'],
          linhas: lista.map((e) => [e.codigo, e.nome, e.zona, e.matriculas, decimal(e.km), e.unidade.nome, ...e.ponto]),
        }} />
      </p>
      <p className="nota">
        O mapa mostra só a parte do município onde há escolas ou unidades de saúde.{' '}
        {semLugar > 0 && `${semLugar} escolas do último Censo não têm localização na fonte e ficaram fora. `}
        As posições das escolas são de 2023, as da saúde são as que cada unidade informou, e algumas podem estar erradas. Uma unidade no mapa não quer dizer
        que haja atendimento todo dia, e os polos de saúde indígena atendem principalmente as aldeias. As unidades móveis, como a fluvial, não aparecem.
      </p>
      <Fonte meta={locais.meta} />
    </>
  )
}
