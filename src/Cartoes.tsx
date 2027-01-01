import { useEffect, useRef, useState } from 'react'
import { cartoes, legenda, tamanho, type Cartao } from './cartoes.ts'
import type { Dados } from './dados.ts'
import { baixarArquivo, quebrar } from './imagem.ts'

const LADO = 720

/** Cores chapadas e poucas letras: a imagem fica com poucos kB e abre em internet ruim. */
function desenhar(tela: HTMLCanvasElement, c: Cartao) {
  const ctx = tela.getContext('2d')!
  const util = LADO - 96
  const fonte = (px: number, peso: number) => { ctx.font = `${peso} ${px}px system-ui, sans-serif` }
  const escrever = (texto: string, px: number, peso: number, cor: string, y: number) => {
    fonte(px, peso)
    ctx.fillStyle = cor
    const linhas = quebrar(ctx, texto, util)
    linhas.forEach((l, i) => ctx.fillText(l, 48, y + i * px * 1.3, util))
    return y + linhas.length * px * 1.3
  }
  ctx.fillStyle = '#12352d'
  ctx.fillRect(0, 0, LADO, LADO)
  ctx.fillStyle = '#f0705c'
  ctx.fillRect(48, 56, 72, 8)
  const y = escrever(c.assunto, 44, 700, '#fff', 124)
  let px = 120
  for (fonte(px, 800); ctx.measureText(c.valor).width > util; fonte(px, 800)) px -= 4
  const fim = escrever(c.valor, px, 800, '#fff', y + px * 0.9)
  escrever(c.detalhe, 32, 400, '#d5e6df', fim - px * 0.25)
  escrever(`Fonte: ${c.fonte}`, 20, 400, '#a9c4ba', LADO - 104)
  escrever('Maués em Dados', 24, 700, '#fff', LADO - 40)
}

export default function Cartoes(dados: Dados) {
  const lista = cartoes(dados)
  const [id, setId] = useState(lista[0].id)
  const c = lista.find((x) => x.id === id)!
  const tela = useRef<HTMLCanvasElement>(null)
  const [arquivo, setArquivo] = useState<File>()
  useEffect(() => {
    desenhar(tela.current!, c)
    let atual = true
    tela.current!.toBlob((b) => { if (b && atual) setArquivo(new File([b], `maues-${c.id}.png`, { type: 'image/png' })) })
    return () => { atual = false }
  }, [id])
  const podeEnviar = arquivo && navigator.canShare?.({ files: [arquivo] })
  return (
    <>
      <h1>Cartões</h1>
      <p className="abertura">Um número de Maués por imagem, leve para mandar mesmo com internet fraca.</p>
      <p>
        <label>Assunto <select className="solto" value={id} onChange={(e) => setId(e.target.value)}>
          {lista.map((x) => <option key={x.id} value={x.id}>{x.assunto}</option>)}
        </select></label>
      </p>
      <canvas ref={tela} width={LADO} height={LADO} className="cartao-imagem" role="img" aria-label={`${c.assunto}: ${c.valor}. ${c.detalhe}`} />
      <div className="botoes">
        {podeEnviar && <button type="button" onClick={() => navigator.share({ files: [arquivo], text: legenda(c) }).catch(() => {})}>Enviar imagem</button>}
        <button type="button" disabled={!arquivo} onClick={() => baixarArquivo(arquivo!, arquivo!.name)}>Baixar imagem{arquivo && ` (${tamanho(arquivo.size)})`}</button>
        <a className="chamada" style={{ marginTop: 0 }} href={`https://wa.me/?text=${encodeURIComponent(legenda(c))}`}>Mandar só o texto no WhatsApp</a>
      </div>
      <p className="nota">Só o texto gasta ainda menos internet. Os dois levam a fonte do número.</p>
    </>
  )
}
