// F2: Cães (escala numa linha, saúde recolhida) e Meu dia (um bloco por vez no celular).
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')
const fs = require('fs')
const S = (process.env.E2E_SHOTS || '/tmp/ninho-e2e/shots') + '/r63'; fs.rmSync(S, { recursive: true, force: true }); fs.mkdirSync(S, { recursive: true })
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [__dirname + '/..'] }), 'utf8')
const APP = 'http://localhost:3124'
let fails = 0
const check = (c, m) => { console.log((c ? '  ok - ' : '  FALHOU - ') + m); if (!c) fails++ }
const errs = [], wait = ms => new Promise(r => setTimeout(r, ms))
const axe = async (p, sel) => { await p.addScriptTag({ content: AXE }); return p.evaluate(async s => (await window.axe.run(document.querySelector(s), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(v => `${v.id}(${v.nodes.length})`), sel) }
;(async () => {
  const b = require('../lib/mute-agua.js')(await chromium.launch())
  for (const [label, vp, mob] of [['cel', { width: 390, height: 844 }, true], ['pc', { width: 1280, height: 860 }, false]]) {
    console.log(`== ${label}`)
    const ctx = await b.newContext({ viewport: vp, isMobile: mob, hasTouch: mob, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' })
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message))
    const nav = t => p.locator(mob ? '.bnb' : '.snav-i', { hasText: t }).first().click()
    await p.goto(APP); await p.waitForSelector('#lg-email')
    await p.fill('#lg-email', 'giovanna@ninho.test'); await p.fill('#lg-pw', 'senha-gio-123'); await p.locator('.lg-b').click()
    await p.waitForSelector('.pcard'); await wait(1200)

    console.log('1. Cães')
    await nav('Cães'); await wait(1000)
    check(await p.locator('.ec-line').count() === 1 && await p.locator('.ec-grid').count() === 0, 'quem cuida numa linha (a escala fechada)')
    check(await p.locator('.dh-acts').count() === 0, 'os botões de registrar saúde recolhidos')
    await p.locator('.dh-links .lnk-inline', { hasText: 'Registrar cuidado' }).first().click(); await wait(300)
    check(await p.locator('.dh-acts .fc').count() === 7, '"+ Registrar cuidado" abre as opções')
    await p.locator('.ec-line .lnk-inline').click(); await wait(300)
    check(await p.locator('.ec').count() === 1, '"Mudar" abre a escala')
    const v1 = await axe(p, 'main'); check(v1.length === 0, 'axe sem problemas em Cães' + (v1.length ? ': ' + v1.join(', ') : ''))

    console.log('2. Meu dia')
    await nav('Meu dia'); await wait(1500)
    const vis = () => p.evaluate(() => ['md-agua', 'md-sono', 'md-humor', 'md-cuidado'].filter(id => { const e = document.getElementById(id); return e && e.offsetParent !== null }))
    if (mob) {
      check(JSON.stringify(await vis()) === '["md-agua"]', 'no celular só a Água aberta')
      await p.locator('.md-sum-i[data-k="sono"]').click(); await wait(300)
      check(JSON.stringify(await vis()) === '["md-sono"]', 'tocar em "sono" troca para o Sono')
      check(await p.locator('.md-sum-i[data-k="sono"]').getAttribute('aria-pressed') === 'true', 'o número escolhido fica marcado')
    } else {
      check((await vis()).length === 4, 'no computador, todos os blocos à vista')
    }
    const v2 = await axe(p, 'main'); check(v2.length === 0, 'axe sem problemas no Meu dia' + (v2.length ? ': ' + v2.join(', ') : ''))
    check(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), 'sem rolagem lateral')
    await p.screenshot({ path: `${S}/${label}-meudia.png`, fullPage: true })
    await ctx.close()
  }
  check(errs.length === 0, 'sem erros de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''))
  await b.close()
  console.log(fails ? `== r63: ${fails} FALHA(S)` : '== r63: TUDO OK'); process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); console.log('== r63: ERRO'); process.exit(1) })
