// Aviso de versão nova: com a mesma versão no ar, nada; quando o servidor diz que há outra, aparece
// "Nova versão do Ninho disponível · Atualizar" (também no login); Atualizar recarrega e o aviso some.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')
const fs = require('fs')
const S = (process.env.E2E_SHOTS || '/tmp/ninho-e2e/shots') + '/r61'; fs.rmSync(S, { recursive: true, force: true }); fs.mkdirSync(S, { recursive: true })
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [__dirname + '/..'] }), 'utf8')
const APP = 'http://localhost:3124'
let fails = 0
const check = (c, m) => { console.log((c ? '  ok - ' : '  FALHOU - ') + m); if (!c) fails++ }
const errs = [], wait = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const b = require('../lib/mute-agua.js')(await chromium.launch())
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' })
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message))
  const live = await (await fetch(APP + '/api/versao')).json()
  check(typeof live.version === 'string' && live.version.length > 0, 'o servidor diz a versão no ar: ' + live.version)

  console.log('1. Mesma versão: nada')
  await p.goto(APP); await p.waitForSelector('#lg-email'); await wait(1500)
  check(await p.locator('.nv').count() === 0, 'sem aviso')

  console.log('2. Versão nova no ar')
  await p.route('**/api/versao', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ version: 'versao-nova-teste' }) }))
  await p.reload(); await p.waitForSelector('#lg-email'); await p.locator('.nv').waitFor({ timeout: 8000 }).catch(() => {})
  check(/Nova versão do Ninho disponível/.test(await p.locator('.nv').innerText().catch(() => '')), 'aparece o aviso, já no login')
  await p.addScriptTag({ content: AXE })
  const v = await p.evaluate(async () => (await window.axe.run(document.querySelector('.nv'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(v => v.id))
  check(v.length === 0, 'axe sem problemas no aviso' + (v.length ? ': ' + v.join(', ') : ''))
  await p.screenshot({ path: S + '/01-aviso.png' })
  await p.locator('.nv-x').click(); await wait(300)
  check(await p.locator('.nv').count() === 0, '✕ esconde (até a próxima conferência)')

  console.log('3. Dentro do app e "Atualizar"')
  await p.fill('#lg-email', 'giovanna@ninho.test'); await p.fill('#lg-pw', 'senha-gio-123'); await p.locator('.lg-b').click()
  await p.waitForSelector('.pcard:not([data-hide="1"])'); await wait(800)
  // voltar para a tela confere de novo (passado o intervalo mínimo, forçamos com "online")
  await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.locator('.nv').waitFor({ timeout: 8000 }).catch(() => {})
  check(await p.locator('.nv').count() === 1, 'o aviso aparece dentro do app')
  await p.unroute('**/api/versao')
  await Promise.all([p.waitForNavigation({ timeout: 15000 }).catch(() => null), p.locator('.nv-b').click()])
  await p.waitForSelector('.pcard:not([data-hide="1"])', { timeout: 20000 }); await wait(1500)
  check(await p.locator('.nv').count() === 0, 'Atualizar recarrega e o aviso some (já na versão do ar)')
  check(errs.length === 0, 'sem erros de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''))
  await b.close()
  console.log(fails ? `== r61: ${fails} FALHA(S)` : '== r61: TUDO OK'); process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); console.log('== r61: ERRO'); process.exit(1) })
