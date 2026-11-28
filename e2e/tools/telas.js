// Capturas das telas principais com a casa de teste cheia (para comparar antes e depois).
// Uso: node e2e/tools/telas.js <pasta-de-saída>   (servidor de teste no ar: bash e2e/stack/up.sh)
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')
const { execSync } = require('child_process')
const fs = require('fs')
const OUT = process.argv[2] || '/tmp/ninho-e2e/telas'; fs.mkdirSync(OUT, { recursive: true })
const APP = 'http://localhost:3124', H = '11111111-1111-1111-1111-111111111111'
const PSQL = 'runuser -u postgres -- /usr/lib/postgresql/16/bin/psql -X -h localhost -p 54330 -U postgres -d ninho'
const sql = q => execSync(`${PSQL} -At -c "${q.replace(/"/g, '\\"')}"`).toString().trim()
const wait = ms => new Promise(r => setTimeout(r, ms))
;(async () => {
  // um dia comum: tarefas de manhã, tarde e noite, da semana e do mês; agenda, lista e jantar
  sql(`insert into household_setup (household_id, completed_at, completed_by) values ('${H}', now(), 'g') on conflict do nothing`)
  sql(`insert into tasks (household_id, title, category, frequency, assigned_to, weight, scheduled_time, essential, created_at)
    select '${H}', t.title, t.cat, t.f, t.who, t.w, t.tm, t.ess, now() - interval '30 days' from (values
      ('Louça do café', 'kitchen', 'daily', 'g', 'light', '07:30', true),
      ('Tirar o lixo', 'general', 'daily', null, 'light', '20:00', false),
      ('Arrumar a cama', 'bedroom', 'daily', 'g', 'light', '08:00', false),
      ('Varrer a cozinha', 'kitchen', 'daily', 's', 'medium', '19:00', false),
      ('Limpar o fogão', 'kitchen', 'weekly', null, 'medium', null, false),
      ('Lavar roupa', 'laundry', 'weekly', 's', 'medium', null, false),
      ('Trocar roupa de cama', 'bedroom', 'biweekly', null, 'medium', null, false),
      ('Limpar a geladeira', 'kitchen', 'monthly', null, 'heavy', null, false)
    ) as t(title, cat, f, who, w, tm, ess)`)
  const today = sql(`select public.ninho_today()`)
  sql(`insert into house_events (household_id, title, date, time, kind) values ('${H}', 'Dentista', '${today}', '15:00', 'compromisso')`)
  for (const t of ['Leite', 'Pão', 'Café', 'Detergente', 'Arroz', 'Banana']) sql(`select public.ninho_add_shopping_item('${H}', '${t}', null, 'outros', 'g')`)
  sql(`insert into house_meals (household_id, date, meal, title, cook) values ('${H}', '${today}', 'jantar', 'Escondidinho', 's') on conflict do nothing`)

  const b = await chromium.launch()
  for (const [nome, vp, mob] of [['celular', { width: 390, height: 844 }, true], ['computador', { width: 1280, height: 860 }, false]]) {
    const ctx = await b.newContext({ viewport: vp, isMobile: mob, hasTouch: mob, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' })
    await ctx.addInitScript(() => { try { localStorage.setItem('ninho.aguaPop', JSON.stringify({ shown: Date.now(), muted: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()) })); localStorage.setItem('ninho.novidades', 'x') } catch {} })
    const p = await ctx.newPage()
    await p.goto(APP); await p.waitForSelector('#lg-email')
    await p.fill('#lg-email', 'giovanna@ninho.test'); await p.fill('#lg-pw', 'senha-gio-123'); await p.locator('.lg-b').click()
    await p.waitForSelector('.pcard, .hoje', { timeout: 20000 }); await wait(2000)
    await p.screenshot({ path: `${OUT}/${nome}-1-inicio.png` })
    for (let y = 0; y < 6000; y += 500) { await p.evaluate(y => window.scrollTo(0, y), y); await wait(100) }
    await p.evaluate(() => window.scrollTo(0, 0)); await wait(600)
    await p.screenshot({ path: `${OUT}/${nome}-2-inicio-inteiro.png`, fullPage: true })
    const nav = t => p.locator(mob ? '.bnb' : '.snav-i', { hasText: t }).first().click()
    await nav('Casa'); await wait(1200); await p.screenshot({ path: `${OUT}/${nome}-3-casa.png` })
    await nav('Nós'); await wait(1200); await p.screenshot({ path: `${OUT}/${nome}-4-nos.png` })
    await ctx.close()
  }
  await b.close()
  console.log('capturas em', OUT)
})().catch(e => { console.error(e); process.exit(1) })
