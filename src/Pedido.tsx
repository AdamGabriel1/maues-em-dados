import { useState } from 'react'
import { useSearchParams } from 'react-router'
import type { Dados } from './dados.ts'
import { ASSUNTOS, FALABR, pedido, type Assunto } from './pedido.ts'

export default function Pedido(dados: Dados) {
  const [params, setParams] = useSearchParams()
  const assunto = (params.get('assunto') ?? 'compra') in ASSUNTOS ? ((params.get('assunto') ?? 'compra') as Assunto) : 'compra'
  const id = params.get('id') ?? ''
  return (
    <>
      <h1>Pergunte à prefeitura</h1>
      <p className="abertura">Toda pessoa pode pedir informação a um órgão público, de graça e sem explicar o motivo. Aqui o texto já vem pronto.</p>
      <p>
        <label>Assunto <select className="solto" value={assunto} onChange={(e) => setParams({ assunto: e.target.value }, { replace: true })}>
          {Object.entries(ASSUNTOS).map(([k, nome]) => <option key={k} value={k}>{nome}</option>)}
        </select></label>
      </p>
      {/* A chave recomeça o texto quando o assunto muda. */}
      <Texto key={assunto + id} inicial={pedido(assunto, dados, id)} />
      <h2>Como enviar</h2>
      <ol>
        <li>Leia o texto e mude o que quiser. Pergunte só o que você quer mesmo saber.</li>
        <li>Copie e abra o Fala.BR, o sistema que a prefeitura de Maués usa. O sistema pede que você se identifique.</li>
        <li>Cole o texto, envie e guarde o número do protocolo.</li>
      </ol>
      <p>
        A resposta deve vir em até 20 dias, que podem virar 30 com justificativa. Se negarem ou não responderem, dá para recorrer no próprio sistema.
        {' '}<a href="https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2011/lei/l12527.htm">Lei de Acesso à Informação</a>
      </p>
      <p className="nota">Este site não envia nada e não guarda o que você escreve. Não ponha no texto dados pessoais seus nem de outras pessoas.</p>
    </>
  )
}

function Texto({ inicial }: { inicial: string }) {
  const [texto, setTexto] = useState(inicial)
  const [aviso, setAviso] = useState('')
  const copiar = () => navigator.clipboard.writeText(texto).then(() => setAviso('Texto copiado.'), () => setAviso('O navegador não deixou copiar. Selecione o texto e copie.'))
  return (
    <>
      <label className="pedido">Texto do pedido<textarea rows={16} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
      <div className="botoes">
        <button type="button" onClick={copiar}>Copiar texto</button>
        <a className="chamada" style={{ marginTop: 0 }} href={FALABR}>Abrir o Fala.BR de Maués</a>
      </div>
      <p role="status">{aviso}</p>
    </>
  )
}
