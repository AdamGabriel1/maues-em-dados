import type { Dados } from './dados.ts'

export type Ponto = [number, number]

/** Em linha reta, pela superfície da Terra. Pontos em [longitude, latitude]. */
export function distanciaKm(a: Ponto, b: Ponto) {
  const [lon1, lat1, lon2, lat2] = [...a, ...b].map((v) => (v * Math.PI) / 180)
  const h = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

/** Escolas do último Censo com localização e a unidade de saúde mais próxima, da mais distante para a mais perto. */
export function escolasNoMapa({ escolas, locais }: Pick<Dados, 'escolas' | 'locais'>) {
  return escolas.dados.flatMap((e) => {
    const ponto = locais.pontos_escolas[e.codigo]
    if (!ponto) return []
    const [km, unidade] = locais.atendimento.map((u) => [distanciaKm(ponto, [u.lon, u.lat]), u] as const).reduce((a, b) => (b[0] < a[0] ? b : a))
    return [{ ...e, ponto, km, unidade }]
  }).sort((a, b) => b.km - a.km)
}

/** Longitude e latitude para x e y num quadro de `largura`; perto do equador basta corrigir pelo cosseno. */
export function projetar(pontos: Ponto[], largura: number) {
  const [lons, lats] = [pontos.map((p) => p[0]), pontos.map((p) => p[1])]
  const [oeste, leste, sul, norte] = [Math.min(...lons), Math.max(...lons), Math.min(...lats), Math.max(...lats)]
  const cos = Math.cos((((sul + norte) / 2) * Math.PI) / 180)
  const escala = largura / ((leste - oeste) * cos)
  return { porKm: escala / 111.32, xy: ([lon, lat]: Ponto): Ponto => [(lon - oeste) * cos * escala, (norte - lat) * escala] }
}
