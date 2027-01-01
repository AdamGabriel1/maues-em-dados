import assert from 'node:assert/strict'
import { test } from 'node:test'
import { enderecoDe, nomeDe } from './capturas.mjs'

test('endereço e nome do arquivo de cada captura', () => {
  assert.equal(enderecoDe('/mapa', 'http://x/base/'), 'http://x/base/#/mapa')
  assert.equal(enderecoDe('https://a.b/rios.html', undefined), 'https://a.b/rios.html')
  assert.throws(() => enderecoDe('mapa', ''), /não é uma página/)
  assert.deepEqual(['/', '/historia?codigo=13', 'https://a.b/rios.html', 'rio-São'].map(nomeDe), ['inicio', 'historia-codigo-13', 'a-b-rios', 'rio-sao'])
})
