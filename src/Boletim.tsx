import { useState } from 'react'
import { boletim, paraWhatsApp } from './boletim.ts'
import type { Dados } from './dados.ts'
import { baixarImagem } from './imagem.ts'

export default function Boletim(dados: Dados) {
  const [aviso, setAviso] = useState('')
  const b = boletim(dados)
  const texto = paraWhatsApp(b)
  const meta = { ...dados.rio.meta, fonte: 'ANA, INPE, Ministério do Trabalho, IBGE, Embrapa e outras, no site', ano_referencia: new Date().getFullYear() }
  const copiar = () => navigator.clipboard.writeText(texto).then(() => setAviso('Texto copiado.'), () => setAviso('O navegador não deixou copiar. Selecione o texto abaixo.'))
  return (
    <>
      <h1>Boletim do mês</h1>
      <p className="abertura">Os números mais novos de Maués em frases prontas para mandar no grupo ou ler no rádio.</p>
      <figure className="grafico texto" aria-labelledby="boletim">
        <h3 id="boletim">{b.titulo}</h3>
        {b.blocos.map((bloco) => (
          <section key={bloco.titulo}>
            <h4 data-imagem="titulo">{bloco.titulo}</h4>
            {bloco.linhas.map((l) => <p key={l} data-imagem="linha">{l}</p>)}
          </section>
        ))}
        <div className="botoes">
          <button type="button" onClick={copiar}>Copiar texto</button>
          <a className="chamada" style={{ marginTop: 0 }} href={`https://wa.me/?text=${encodeURIComponent(texto)}`}>Mandar no WhatsApp</a>
          <button type="button" onClick={(e) => baixarImagem(e.currentTarget.closest('figure')!, meta, 'maues-boletim')}>Baixar PNG</button>
        </div>
        <p role="status">{aviso}</p>
      </figure>
      <p className="nota">
        O texto é montado sozinho com os dados do site. Cada fonte publica no seu ritmo, por isso as datas são diferentes. O nível do rio não é
        aviso de cheia ou seca: em caso de perigo, siga a Defesa Civil.
      </p>
    </>
  )
}
