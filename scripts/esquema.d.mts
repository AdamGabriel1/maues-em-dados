export type Esquema = { type: string | string[]; items?: Esquema; properties?: Record<string, Esquema>; required?: string[]; additionalProperties?: Esquema }
export function esquema(valores: unknown[]): Esquema
