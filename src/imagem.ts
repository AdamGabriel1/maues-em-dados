import { data, type Meta } from './dados.ts'

const LARGURA = 900
const MARGEM = 24
const PINTURA = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'font-size', 'font-family', 'opacity'] as const

export function baixarArquivo(blob: Blob, nome: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nome
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** O SVG sozinho não enxerga o CSS da página: copia as cores já resolvidas para cada elemento. */
async function imagemDoSvg(svg: SVGSVGElement) {
  const copia = svg.cloneNode(true) as SVGSVGElement
  const originais = svg.querySelectorAll('*')
  copia.querySelectorAll<SVGElement>('*').forEach((el, i) => {
    const estilo = getComputedStyle(originais[i])
    for (const p of PINTURA) el.style.setProperty(p, estilo.getPropertyValue(p))
  })
  const { width, height } = svg.getBoundingClientRect()
  copia.setAttribute('width', String(width))
  copia.setAttribute('height', String(height))
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copia))}`
  await img.decode()
  return { img, largura: width, altura: height }
}

export function quebrar(ctx: CanvasRenderingContext2D, texto: string, maximo: number) {
  const linhas = ['']
  for (const palavra of texto.split(' ')) {
    const junto = `${linhas.at(-1)} ${palavra}`.trim()
    if (ctx.measureText(junto).width > maximo && linhas.at(-1)) linhas.push(palavra)
    else linhas[linhas.length - 1] = junto
  }
  return linhas
}

/** PNG do cartão: título, legenda, o gráfico (SVG ou barras) e a fonte, para quem for compartilhar. */
export async function baixarImagem(figura: HTMLElement, meta: Meta, arquivo: string) {
  const css = getComputedStyle(figura)
  const cor = (nome: string) => css.getPropertyValue(nome).trim()
  const fonte = (tamanho: number, peso = 400) => `${peso} ${tamanho}px system-ui, sans-serif`
  const util = LARGURA - 2 * MARGEM
  const passos: [number, (ctx: CanvasRenderingContext2D, y: number) => void][] = []
  const medida = document.createElement('canvas').getContext('2d')!

  const texto = (conteudo: string, tamanho: number, peso: number, tinta: string) => {
    medida.font = fonte(tamanho, peso)
    for (const linha of quebrar(medida, conteudo, util)) {
      passos.push([tamanho * 1.5, (ctx, y) => {
        ctx.font = fonte(tamanho, peso)
        ctx.fillStyle = tinta
        ctx.fillText(linha, MARGEM, y + tamanho)
      }])
    }
  }

  texto(`${figura.querySelector('h3')!.textContent} | Maués, AM`, 22, 700, cor('--tinta'))
  for (const item of figura.querySelectorAll<HTMLElement>('.legenda li')) {
    const marca = getComputedStyle(item, '::before').backgroundColor
    passos.push([22, (ctx, y) => {
      ctx.fillStyle = marca
      ctx.fillRect(MARGEM, y + 4, 18, 11)
      ctx.font = fonte(15)
      ctx.fillStyle = cor('--tinta')
      ctx.fillText(item.textContent!, MARGEM + 26, y + 15)
    }])
  }
  for (const p of figura.querySelectorAll<HTMLElement>('[data-imagem]')) {
    if (p.dataset.imagem === 'titulo') passos.push([10, () => {}])
    texto(p.textContent!, 17, p.dataset.imagem === 'titulo' ? 700 : 400, cor('--tinta'))
  }
  for (const li of figura.querySelectorAll('.barras li')) {
    const nome = li.querySelector('span')!.textContent!
    const valor = li.querySelector('strong')!.textContent!
    const parte = parseFloat(li.querySelector<HTMLElement>('.trilho span')!.style.width) / 100
    passos.push([42, (ctx, y) => {
      ctx.font = fonte(15)
      ctx.fillStyle = cor('--tinta')
      ctx.fillText(nome, MARGEM, y + 16, util - 160)
      ctx.textAlign = 'right'
      ctx.fillText(valor, LARGURA - MARGEM, y + 16)
      ctx.textAlign = 'left'
      ctx.fillStyle = cor('--trilho')
      ctx.fillRect(MARGEM, y + 23, util, 11)
      ctx.fillStyle = cor('--rio')
      ctx.fillRect(MARGEM, y + 23, util * parte, 11)
    }])
  }
  for (const svg of figura.querySelectorAll<SVGSVGElement>('.recharts-wrapper > svg')) {
    const { img, largura, altura } = await imagemDoSvg(svg)
    const escala = util / largura
    passos.push([altura * escala + 8, (ctx, y) => ctx.drawImage(img, MARGEM, y, util, altura * escala)])
  }
  texto(`Fonte: ${meta.fonte}, ${meta.ano_referencia}. Coletado em ${data(meta.coletado_em)}. Maués em Dados.`, 13, 400, cor('--tinta-2'))

  const tela = document.createElement('canvas')
  tela.width = LARGURA * 2
  tela.height = (passos.reduce((t, [h]) => t + h, 0) + 2 * MARGEM) * 2
  const ctx = tela.getContext('2d')!
  ctx.scale(2, 2)
  ctx.fillStyle = cor('--papel')
  ctx.fillRect(0, 0, LARGURA, tela.height)
  let y = MARGEM
  for (const [altura, desenhar] of passos) {
    desenhar(ctx, y)
    y += altura
  }
  tela.toBlob((blob) => {
    baixarArquivo(blob!, `${arquivo}.png`)
  })
}
