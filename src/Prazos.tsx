import { useState } from 'react'
import { Link } from 'react-router'
import { data } from './dados.ts'
import { baixarArquivo } from './imagem.ts'
import { cadunico, diasAte, paraIcs, prazos, type Prazo } from './prazos.ts'

const agendar = (lista: Prazo[]) => baixarArquivo(new Blob([paraIcs(lista)], { type: 'text/calendar;charset=utf-8' }), 'prazos-maues.ics')

function quando({ inicio, fim }: Prazo, hoje: string) {
  if (inicio && inicio > hoje) return `Começa em ${data(inicio)} e termina em ${data(fim)}.`
  const faltam = diasAte(fim, hoje)
  return `${inicio ? 'Está aberto. Termina' : 'Termina'} em ${data(fim)}, ${faltam === 0 ? 'hoje' : faltam === 1 ? 'amanhã' : `daqui a ${faltam} dias`}.`
}

function Item({ prazo, hoje }: { prazo: Prazo; hoje: string }) {
  return (
    <li>
      <strong>{prazo.titulo}</strong>
      <span>{quando(prazo, hoje)}</span>
      <span>{prazo.texto}</span>
      <span className="nota">Fonte: <a href={prazo.url}>{prazo.fonte}</a></span>
      <span><button type="button" onClick={() => agendar([prazo])} aria-label={`Pôr na agenda: ${prazo.titulo}`}>Pôr na agenda</button></span>
    </li>
  )
}

export default function Prazos() {
  const hoje = new Date().toLocaleDateString('sv') // sv: ano-mês-dia, no fuso do aparelho
  const [ultima, setUltima] = useState('')
  const lista = prazos(hoje)
  const familia = ultima && ultima <= hoje ? cadunico(ultima) : null
  return (
    <>
      <h1>Prazos</h1>
      <p className="abertura">Datas que não dá para perder. O lembrete entra na agenda do seu celular e avisa 7 dias e 1 dia antes.</p>
      <ul className="compras">{lista.map((p) => <Item key={p.titulo} prazo={p} hoje={hoje} />)}</ul>
      <p><button type="button" onClick={() => agendar(lista)}>Pôr todos na agenda</button></p>

      <h2>Cadastro Único da sua família</h2>
      <p>Diga quando a família atualizou o cadastro pela última vez. A data fica só no seu aparelho.</p>
      <p><label>Última atualização <input className="solto" type="date" max={hoje} value={ultima} onChange={(e) => setUltima(e.target.value)} /></label></p>
      {familia && (familia.fim >= hoje
        ? <ul className="compras"><Item prazo={familia} hoje={hoje} /></ul>
        : <p role="status"><strong className="antigo">O prazo venceu em {data(familia.fim)}.</strong> Procure o CRAS para atualizar.</p>)}

      <h2>Sem data certa</h2>
      <p>
        <strong>Vacinas:</strong> a caderneta pode ser atualizada o ano todo, no posto. A campanha contra a gripe no Norte tem época própria, diferente do resto
        do país, e não encontramos a data oficial da próxima. Pergunte na unidade de saúde. <Link to="/servicos">Ver telefones</Link>
      </p>
      <p className="nota">Prazos mudam. Antes de viajar para a cidade por causa de um deles, confirme com o órgão.</p>
    </>
  )
}
