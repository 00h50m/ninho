// Data de início das métricas (048): "Recomeçar hoje" faz o Painel e as Conquistas contarem só
// a partir de hoje (nada é apagado); "Contar tudo de novo" volta a mostrar tudo.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')
const { execSync } = require('child_process')
const fs = require('fs')
const S = (process.env.E2E_SHOTS || '/tmp/ninho-e2e/shots') + '/r66'; fs.rmSync(S, { recursive: true, force: true }); fs.mkdirSync(S, { recursive: true })
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js', { paths: [__dirname + '/..'] }), 'utf8')
const APP = 'http://localhost:3124', H = '11111111-1111-1111-1111-111111111111'
const PSQL = 'runuser -u postgres -- /usr/lib/postgresql/16/bin/psql -X -h localhost -p 54330 -U postgres -d ninho'
const sql = q => execSync(`${PSQL} -At -c "${q.replace(/"/g, '\\"')}"`).toString().trim()
let fails = 0
const check = (c, m) => { console.log((c ? '  ok - ' : '  FALHOU - ') + m); if (!c) fails++ }
const errs = [], wait = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  const today = sql(`select public.ninho_today()`)
  // uma tarefa feita nos últimos 4 dias (ontem e antes ficam de fora ao recomeçar hoje)
  const T = sql(`insert into tasks (household_id, title, category, frequency, assigned_to, weight) values ('${H}','Métrica teste','kitchen','daily','g','light') returning id`).split('\n')[0]
  sql(`insert into task_completions (task_id, household_id, completed_by, date) select '${T}', '${H}', 'g', '${today}'::date - g from generate_series(0,3) g`)
  sql(`insert into xp_history (household_id, amount, reason, earned_by, activity_date) select '${H}', 1, 'task:${T}:' || to_char('${today}'::date - g, 'YYYY-MM-DD'), 'g', '${today}'::date - g from generate_series(0,3) g`)
  const all = Number(sql(`select count(*) from task_completions where household_id='${H}' and date >= date_trunc('month','${today}'::date)`))
  const todayN = Number(sql(`select count(*) from task_completions where household_id='${H}' and date = '${today}'`))

  const b = require('../lib/mute-agua.js')(await chromium.launch())
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' })
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept())
  await p.goto(APP); await p.waitForSelector('#lg-email')
  await p.fill('#lg-email', 'giovanna@ninho.test'); await p.fill('#lg-pw', 'senha-gio-123'); await p.locator('.lg-b').click()
  await p.waitForSelector('.pcard'); await wait(1000)
  await p.locator('.bnb', { hasText: 'Painel' }).first().click(); await p.waitForSelector('.pn-since', { timeout: 15000 }); await wait(500)
  const kpi = async () => Number(await p.locator('.pn-kpi').first().locator('b').innerText())
  const xpOf = async () => Number((await p.locator('section:has(#pn-nivel) .pn-big b').innerText()).trim())

  console.log('1. Sem data: conta tudo')
  check(/Contando desde o começo/.test(await p.locator('.pn-since').innerText()), '"Contando desde o começo"')
  check(await kpi() === all, `tarefas do mês: ${all}`)
  const xpAll = await xpOf()

  console.log('2. Recomeçar hoje')
  await p.locator('.pn-since .lnk-inline').click(); await wait(500)
  await p.addScriptTag({ content: AXE })
  const v = await p.evaluate(async () => (await window.axe.run(document.querySelector('.modal'), { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(v => `${v.id}(${v.nodes.length})`))
  check(v.length === 0, 'axe sem problemas na janela' + (v.length ? ': ' + v.join(', ') : ''))
  check(/Nada é apagado/.test(await p.locator('.modal').innerText()), 'a janela avisa que nada é apagado')
  await p.screenshot({ path: S + '/01-janela.png' })
  await p.locator('.modal .btn-p', { hasText: 'Recomeçar hoje' }).click(); await wait(2000)
  check(sql(`select metrics_since from households where id='${H}'`) === today, 'a data fica guardada na casa')
  check(sql(`select metrics_since_by from households where id='${H}'`) === 'g', 'e quem mudou')
  check(/Contando desde/.test(await p.locator('.pn-since').innerText()) && /Giovanna mudou/.test(await p.locator('.pn-since').innerText()), '"Contando desde … · Giovanna mudou em …"')
  check(await kpi() === todayN, `tarefas do mês: só as de hoje (${todayN})`)
  check(/desde \d\d\/\d\d/.test(await p.locator('.pn-kpi').first().innerText()), 'sem comparar com o período antes da data')
  const xpNow = await xpOf()
  check(xpNow < xpAll, `XP recomeça (${xpAll} → ${xpNow})`)
  check(Number(sql(`select count(*) from task_completions where task_id='${T}'`)) === 4, 'nada foi apagado no banco')
  await p.screenshot({ path: S + '/02-recomecou.png', fullPage: true })

  console.log('3. Contar tudo de novo')
  await p.locator('.pn-since .lnk-inline').click(); await wait(500)
  await p.locator('.modal .btn-g', { hasText: 'Contar tudo de novo' }).click(); await wait(2000)
  check(sql(`select coalesce(metrics_since::text,'null') from households where id='${H}'`) === 'null', 'volta a "desde sempre"')
  check(await kpi() === all && await xpOf() === xpAll, 'os números voltam a ser os de antes')
  check(errs.length === 0, 'sem erros de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''))
  await b.close()
  console.log(fails ? `== r66: ${fails} FALHA(S)` : '== r66: TUDO OK'); process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); console.log('== r66: ERRO'); process.exit(1) })
