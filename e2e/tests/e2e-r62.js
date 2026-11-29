// F2: Casa num nível só de abas; "Mais" em lista com "‹ Mais" para voltar; a tarefa com nome e
// uma linha; filtros recolhidos; o ⋯ troca quem faz.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')
const { execSync } = require('child_process')
const fs = require('fs')
const S = (process.env.E2E_SHOTS || '/tmp/ninho-e2e/shots') + '/r62'; fs.rmSync(S, { recursive: true, force: true }); fs.mkdirSync(S, { recursive: true })
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [__dirname + '/..'] }), 'utf8')
const APP = 'http://localhost:3124', H = '11111111-1111-1111-1111-111111111111'
const PSQL = 'runuser -u postgres -- /usr/lib/postgresql/16/bin/psql -X -h localhost -p 54330 -U postgres -d ninho'
const sql = q => execSync(`${PSQL} -At -c "${q.replace(/"/g, '\\"')}"`).toString().trim()
let fails = 0
const check = (c, m) => { console.log((c ? '  ok - ' : '  FALHOU - ') + m); if (!c) fails++ }
const errs = [], wait = ms => new Promise(r => setTimeout(r, ms))
const axe = async (p, sel) => { await p.addScriptTag({ content: AXE }); return p.evaluate(async s => (await window.axe.run(document.querySelector(s), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(v => `${v.id}(${v.nodes.length})`), sel) }
;(async () => {
  sql(`insert into tasks (household_id, title, category, frequency, assigned_to, weight, scheduled_time, essential) values
    ('${H}','Casa teste','kitchen','daily','g','light','07:30',true)`)
  const b = require('../lib/mute-agua.js')(await chromium.launch())
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' })
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept())
  await p.goto(APP); await p.waitForSelector('#lg-email')
  await p.fill('#lg-email', 'giovanna@ninho.test'); await p.fill('#lg-pw', 'senha-gio-123'); await p.locator('.lg-b').click()
  await p.waitForSelector('.pcard'); await wait(1200)
  await p.locator('.bnb', { hasText: 'Casa' }).first().click(); await wait(1000)

  console.log('1. Um nível só de abas')
  check(await p.locator('.cnav .subtab').count() === 4, 'quatro abas: Tarefas, Compras, Agenda e Mais')
  check(await p.locator('.casa-sub, .fchips').count() === 0, 'sem a segunda fileira de abas e sem chips à vista')
  const nb = await p.locator('.cnav').boundingBox()
  check(nb && nb.height < 56, `as abas numa linha só (${nb && Math.round(nb.height)}px)`)

  console.log('2. A linha da tarefa')
  const row = p.locator('.tc2', { hasText: 'Casa teste' })
  check(/Todo dia · 07:30 · Giovanna/.test(await row.innerText()), 'nome e "Todo dia · 07:30 · Giovanna"')
  check(await row.locator('.ess-dot').count() === 1 && await row.locator('.bdg, .asg, .wdot').count() === 0, 'só o ponto de essencial; sem etiquetas nem G/S/↻')
  await p.screenshot({ path: `${S}/tarefas.png` })

  console.log('3. Filtros recolhidos')
  await p.locator('.tfilt').click(); await wait(300)
  check(await p.locator('.fbar .fc').count() > 3, '"Filtrar" abre as opções')
  await p.locator('.fbar .fc', { hasText: 'Essenciais' }).click(); await wait(300)
  check(await p.locator('.fbar').count() === 0 && /Essenciais/.test(await p.locator('.tfilt').innerText()), 'escolher fecha e o botão mostra o filtro')
  await p.locator('.factive .lnk').click(); await wait(300)
  check(/Filtrar/.test(await p.locator('.tfilt').innerText()), '"Ver todas" limpa')

  console.log('4. O ⋯ troca quem faz')
  await row.locator('.tr-more').click(); await wait(500)
  await p.locator('.modal .asg button', { hasText: 'Revezando' }).click(); await wait(1200)
  check(sql(`select coalesce(assigned_to,'r') from tasks where title='Casa teste'`) === 'r', 'passou para revezando')
  check(/revezando/.test(await p.locator('.tc2', { hasText: 'Casa teste' }).innerText()), 'a linha mostra "revezando"')

  console.log('5. Mais em lista')
  await p.locator('.cnav .subtab', { hasText: 'Mais' }).click(); await wait(600)
  check(await p.locator('.mrow').count() >= 3, 'lista com Manutenção, Sugestões e Ajustes')
  const v = await axe(p, 'main'); check(v.length === 0, 'axe sem problemas' + (v.length ? ': ' + v.join(', ') : ''))
  await p.locator('.casa-go', { hasText: 'Manutenção' }).click(); await wait(600)
  check(await p.locator('.casa-back').count() === 1, 'Manutenção tem "‹ Mais"')
  await p.locator('.casa-back').click(); await wait(500)
  check(await p.locator('.mrow').count() >= 3, '"‹ Mais" volta para a lista')
  await p.locator('.cnav .subtab', { hasText: 'Tarefas' }).click(); await wait(500)
  await p.locator('.casa-go', { hasText: 'Rotinas' }).click(); await wait(600)
  check(/Rotinas/.test(await p.locator('main h2').first().innerText()) && await p.locator('.casa-back', { hasText: 'Tarefas' }).count() === 1, 'Rotinas abre de Tarefas, com "‹ Tarefas"')
  check(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), 'sem rolagem lateral')
  check(errs.length === 0, 'sem erros de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''))
  await b.close()
  console.log(fails ? `== r62: ${fails} FALHA(S)` : '== r62: TUDO OK'); process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); console.log('== r62: ERRO'); process.exit(1) })
