// Painel da casa (6ª aba): números do período, feitas por semana (por pessoa), divisão, cômodos,
// compras e contas. Semana/Mês troca o período. Celular e computador; axe e sem rolagem lateral.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')
const { execSync } = require('child_process')
const fs = require('fs')
const S = (process.env.E2E_SHOTS || '/tmp/ninho-e2e/shots') + '/r65'; fs.rmSync(S, { recursive: true, force: true }); fs.mkdirSync(S, { recursive: true })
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
  // 8 semanas de conclusões fictícias: cada tarefa ativa, dia sim dia não, alternando quem fez
  sql(`insert into task_completions (task_id, household_id, completed_by, date)
    select t.id, '${H}', case when (row_number() over ()) % 3 = 0 then 's' else 'g' end, d::date
    from tasks t, generate_series('${today}'::date - 55, '${today}'::date - 1, interval '2 day') d
    where t.household_id='${H}' and t.active on conflict do nothing`)
  sql(`insert into task_completions (task_id, household_id, completed_by, date)
    select id, '${H}', 's', '${today}' from tasks where household_id='${H}' and active limit 2 on conflict do nothing`)
  sql(`insert into shopping_items (household_id, title, category, added_by, done_at, checked_by, price) values
    ('${H}','Arroz teste','outros','g', now() - interval '1 day','g', 25.90), ('${H}','Leite teste','outros','g', now(),'s', null)`)
  sql(`insert into house_events (household_id, title, date, kind, paid) values
    ('${H}','Luz teste', date_trunc('month','${today}'::date)::date, 'vencimento', true),
    ('${H}','Água teste', (date_trunc('month','${today}'::date) + interval '1 month - 1 day')::date, 'vencimento', false)`)
  const total = Number(sql(`select count(*) from task_completions where household_id='${H}' and date = '${today}'`))

  const b = require('../lib/mute-agua.js')(await chromium.launch())
  for (const [label, vp, mob] of [['cel', { width: 390, height: 844 }, true], ['pc', { width: 1280, height: 860 }, false]]) {
    console.log(`== ${label}`)
    const ctx = await b.newContext({ viewport: vp, isMobile: mob, hasTouch: mob, deviceScaleFactor: 2, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' })
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message))
    await p.goto(APP); await p.waitForSelector('#lg-email')
    await p.fill('#lg-email', 'giovanna@ninho.test'); await p.fill('#lg-pw', 'senha-gio-123'); await p.locator('.lg-b').click()
    await p.waitForSelector('.pcard'); await wait(1000)
    const tab = p.locator(mob ? '.bnb' : '.snav-i', { hasText: 'Painel' }).first()
    check(await tab.count() === 1, 'a aba Painel está na barra')
    await tab.click(); await p.waitForSelector('.pn-kpis', { timeout: 15000 }); await wait(600)

    check(await p.locator('.pn-kpi').count() === 4, 'quatro números: tarefas, cães, compras e compromissos')
    check(await p.locator('.pn-col').count() === 8, 'feitas por semana: 8 colunas')
    check(await p.locator('.pn-col').last().locator('.pn-g, .pn-s').count() >= 1, 'a semana atual tem barras por pessoa')
    check(/Giovanna/.test(await p.locator('.pn-leg').innerText()) && /Sabrina/.test(await p.locator('.pn-leg').innerText()), 'legenda com as duas')
    check(/\d+%/.test(await p.locator('.pn-split-l').innerText()), 'divisão em %')
    check(await p.locator('.pn-rooms li').count() >= 2, 'por cômodo')
    check(/R\$\s?25,90/.test(await p.locator('section:has(#pn-cmp)').innerText()), 'compras: R$ 25,90 nos itens com preço')
    check(/1\s*paga[\s\S]*1\s*em aberto/.test(await p.locator('section:has(#pn-ctas)').innerText()), 'contas: 1 paga · 1 em aberto')
    check(await p.locator('table.sr-only td').count() > 0, 'tabela para leitor de tela')
    await p.locator('.pn-col').nth(2).click(); await wait(200)
    check(/Semana de \d\d\/\d\d/.test(await p.locator('.pn-tip').innerText()), 'tocar numa semana mostra os números dela')
    await p.screenshot({ path: `${S}/${label}-mes.png`, fullPage: true })

    console.log('Conquistas no Painel')
    check(await p.locator('#pn-conq').count() === 1 && /\d+\s*XP/.test(await p.locator('section:has(#pn-nivel)').innerText()), 'seção Conquistas com o nível e o XP')
    check(await p.locator('section:has(#pn-nivel) [role=progressbar]').count() === 1, 'barra até o próximo nível')
    check(await p.locator('#tstk-h').count() === 1, 'as sequências das tarefas no Painel')
    const main = await p.locator('main').innerText()
    check(/Sequências/i.test(main) && /Conquistas/.test(main), 'sequências e conquistas no Painel')

    await p.locator('.pn-per .subtab', { hasText: 'Semana' }).click(); await wait(300)
    check(/esta semana/.test(await p.locator('#pn-div').locator('..').innerText()), 'Semana troca o período')
    const tk = await p.locator('.pn-kpi').first().locator('b').innerText()
    check(Number(tk) >= total, `tarefas da semana inclui as de hoje (${tk})`)
    const v = await axe(p, 'main'); check(v.length === 0, 'axe sem problemas' + (v.length ? ': ' + v.join(', ') : ''))
    check(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), 'sem rolagem lateral')
    await p.screenshot({ path: `${S}/${label}-semana.png`, fullPage: true })
    await p.locator(mob ? '.bnb' : '.snav-i', { hasText: 'Nós' }).first().click(); await wait(900)
    await p.locator('.subtab', { hasText: 'Histórico' }).first().click(); await wait(1200)
    check(await p.locator('#tstk-h').count() === 0 && !/Nível do casal/.test(await p.locator('main').innerText()), 'Nós › Histórico sem a parte de jogo (não aparece em dois lugares)')
    await ctx.close()
  }
  check(errs.length === 0, 'sem erros de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''))
  await b.close()
  console.log(fails ? `== r65: ${fails} FALHA(S)` : '== r65: TUDO OK'); process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); console.log('== r65: ERRO'); process.exit(1) })
