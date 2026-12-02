// F1: Início "só o essencial". A sua lista aparece na primeira tela; só "Agora" vem aberto; a faixa
// da casa leva a Compras, Jantar, Agenda e Cães; o topo não tem chips; a tarefa mostra uma
// informação só; o que saiu do Início está em Nós › Semana (semana, check-in) e o Sobrou na Agenda.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')
const { execSync } = require('child_process')
const fs = require('fs')
const S = (process.env.E2E_SHOTS || '/tmp/ninho-e2e/shots') + '/r60'; fs.rmSync(S, { recursive: true, force: true }); fs.mkdirSync(S, { recursive: true })
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [__dirname + '/..'] }), 'utf8')
const APP = 'http://localhost:3124', H = '11111111-1111-1111-1111-111111111111'
const PSQL = 'runuser -u postgres -- /usr/lib/postgresql/16/bin/psql -X -h localhost -p 54330 -U postgres -d ninho'
const sql = q => execSync(`${PSQL} -At -c "${q.replace(/"/g, '\\"')}"`).toString().trim()
let fails = 0
const check = (c, m) => { console.log((c ? '  ok - ' : '  FALHOU - ') + m); if (!c) fails++ }
const errs = [], wait = ms => new Promise(r => setTimeout(r, ms))
const axe = async (p, sel) => { await p.addScriptTag({ content: AXE }); return p.evaluate(async s => (await window.axe.run(document.querySelector(s), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(v => `${v.id}(${v.nodes.length})`), sel) }
;(async () => {
  const today = sql(`select public.ninho_today()`)
  sql(`insert into tasks (household_id, title, category, frequency, assigned_to, weight, scheduled_time, essential) values
    ('${H}','Agora teste','general','daily','g','light','00:05',false),
    ('${H}','Noite teste','general','daily','g','light','23:58',false),
    ('${H}','Semana teste','general','weekly','g','light',null,false)`)
  sql(`select public.ninho_add_shopping_item('${H}','Leite',null,'outros','g')`)
  sql(`insert into house_meals (household_id, date, meal, title, cook) values ('${H}','${today}','jantar','Sopa teste','g') on conflict do nothing`)
  const b = require('../lib/mute-agua.js')(await chromium.launch())
  for (const [label, vp, mob] of [['cel', { width: 390, height: 844 }, true], ['pc', { width: 1280, height: 860 }, false]]) {
    console.log(`== ${label}`)
    const ctx = await b.newContext({ viewport: vp, isMobile: mob, hasTouch: mob, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' })
    // relógio do navegador fixo no meio do dia (a lista depende da hora: perto da meia-noite tudo vira "próximas 2 horas")
    await ctx.clock.setFixedTime(new Date(`${today}T12:00:00-03:00`))
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept())
    await p.goto(APP); await p.waitForSelector('#lg-email')
    await p.fill('#lg-email', 'giovanna@ninho.test'); await p.fill('#lg-pw', 'senha-gio-123'); await p.locator('.lg-b').click()
    await p.waitForSelector('.pcard:not([data-hide="1"])'); await wait(1500)
    const card = p.locator('#minhas')

    console.log('1. A lista na primeira tela')
    const box = await card.boundingBox()
    check(box && box.y < 220, `a sua lista começa no alto (${box && Math.round(box.y)}px)`)
    check(await p.locator('.status .chip').count() === 0, 'o topo sem chips (só busca e perfil)')
    check(await p.locator('.qstats, .hd-chips, .seg-mini, .masc, .wk').count() === 0, 'sem números, chips, Lista/Linha do tempo, Nino e semana no Início')
    check((await card.locator('.grp-agora .trt').allInnerTexts()).includes('Agora teste'), '"Agora" aberto, com a atrasada')
    check(!(await card.locator('.trt').allInnerTexts()).includes('Noite teste'), '"Mais tarde hoje" começa fechado')
    await card.locator('.dtog', { hasText: 'Mais tarde hoje' }).click(); await wait(300)
    check((await card.locator('.trt').allInnerTexts()).includes('Noite teste'), 'tocar abre "Mais tarde hoje"')
    check(await card.locator('.dtog', { hasText: 'Sem pressa' }).count() === 1, 'a semanal fica em "Sem pressa"')

    console.log('2. Uma informação por tarefa')
    const late = card.locator('.tr', { hasText: 'Agora teste' })
    check(await late.locator('.trm > *').count() === 1 && /atrasada · 00:05/.test(await late.innerText()), 'linha: o nome e "atrasada · 00:05"')
    check(await late.locator('.xp, .tag-r, .ib.desk').count() === 0, 'sem XP, rodízio nem botões extras na linha')

    console.log('3. A faixa da casa')
    const fx = p.locator('.faixa .fx-t')
    check(await fx.count() === 4, 'quatro atalhos: compras, jantar, agenda e cães')
    check(/Sopa teste/.test(await p.locator('.faixa').innerText()), 'o jantar de hoje aparece')
    const v = await axe(p, '.hoje'); check(v.length === 0, 'axe sem problemas no Início' + (v.length ? ': ' + v.join(', ') : ''))
    check(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), 'sem rolagem lateral')
    await p.screenshot({ path: `${S}/${label}-inicio.png`, fullPage: true })
    await fx.filter({ hasText: 'Sopa teste' }).click(); await wait(900)
    check(await p.locator('.jt').count() === 1, 'o atalho do jantar abre Casa › Jantar')

    console.log('4. O que saiu do Início')
    await p.locator(mob ? '.bnb' : '.snav-i', { hasText: 'Nós' }).first().click(); await wait(1000)
    const nos = await p.locator('main').innerText()
    check(/Como está a semana/.test(nos) && /Check-in|Como você está/i.test(nos), 'Nós › Semana: "Como está a semana" e o check-in')
    await p.locator(mob ? '.bnb' : '.snav-i', { hasText: 'Casa' }).first().click(); await wait(800)
    await p.locator('.subtab', { hasText: 'Agenda' }).first().click(); await wait(1500)
    check(await p.locator('.sob, .sob-slim').count() === 1, 'o Sobrou está em Casa › Agenda')
    await ctx.close()
  }
  check(errs.length === 0, 'sem erros de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''))
  await b.close()
  console.log(fails ? `== r60: ${fails} FALHA(S)` : '== r60: TUDO OK'); process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); console.log('== r60: ERRO'); process.exit(1) })
