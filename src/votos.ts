import { soma, type Meta } from './dados.ts'

type Local = { nome: string; ponto: [number, number] | null; /** Seção, votos na ordem das candidaturas, brancos e nulos. */ secoes: number[][] }
export type Turno = { turno: number; candidaturas: { numero: number; nome: string }[]; locais: Local[] }
export type Secoes = { meta: Meta; eleicoes: { ano: number; cargo: string; turnos: Turno[] }[] }

const parte = (v: number, total: number) => (total ? Math.round((1000 * v) / total) / 10 : 0)

/** Votos de cada local de votação. As porcentagens são dos votos válidos: brancos e nulos ficam de fora, como no resultado oficial. */
export function porLocal({ candidaturas, locais }: Turno, escolhida: number) {
  return locais.map(({ nome, ponto, secoes }) => {
    const votos = candidaturas.map((_, i) => soma(secoes.map((s) => s[i + 1])))
    const validos = soma(votos)
    const maior = Math.max(...votos)
    return {
      nome, ponto, validos, votos: votos[escolhida], parte: parte(votos[escolhida], validos),
      primeiro: votos.filter((v) => v === maior).length > 1 ? 'Empate' : candidaturas[votos.indexOf(maior)].nome,
      secoes: secoes.map((s) => ({ numero: s[0], votos: s[escolhida + 1], validos: soma(s.slice(1, -2)), parte: parte(s[escolhida + 1], soma(s.slice(1, -2))) })),
    }
  }).sort((a, b) => b.parte - a.parte)
}

export function resumo(t: Turno, escolhida: number) {
  const locais = porLocal(t, escolhida)
  const validos = soma(locais.map((l) => l.validos))
  const votos = soma(locais.map((l) => l.votos))
  return { locais, votos, parte: parte(votos, validos), venceu: locais.filter((l) => l.primeiro === t.candidaturas[escolhida].nome).length }
}
