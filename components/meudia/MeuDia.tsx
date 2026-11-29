'use client'
import { EmptyNino } from '@/components/ui/Empty'
import type { ReactNode } from 'react'
// Meu dia: a parte individual de cada uma. Água, sono, autocuidado, remédios,
// treinos (com cargas) e evolução física. Cada uma escolhe o que a outra vê.
import type { CatalogFood } from '@/lib/foodCatalog'
import { ExportCard } from './Exportar'
import { MonthReportView } from './Relatorio'
import { bedtime, usualWake } from '@/lib/sono'
import { cargaTip, cargaTips } from '@/lib/carga'
import type { Menu, MenuRow, ShopLine } from '@/lib/cardapio'
import { useEffect, useMemo, useState } from 'react'
import type { Names, Who } from '@/lib/types'
import { Sheet } from '@/components/ui/Sheet'
import { fmtDate } from '@/lib/dates'
import {
  DEFAULT_SETTINGS, PKINDS, WORKOUT_TYPES, change, dosesToday, exerciseNames, loadSeries, selfcareDone,
  quitStats, sleepHours, sleepWeek, waterOn, waterStreak, workoutLabel, workoutsWeek, type Exercise, type PKind, type PLog, type PMed, type PQuit, type PSettings,
} from '@/lib/meudia'
import { LineChart } from './LineChart'
import { SleepBars } from './SleepBars'
import { FoodTab, foodLine } from './Alimentacao'
import { Body } from './Corpo'
import { WaterCups } from './WaterCups'
import { GoalsCard } from './Objetivos'
import { MoodCard } from './Humor'
import { goalProgress, type PGoal } from '@/lib/goals'
import type { CustomFood, FoodProfile, MealItem } from '@/lib/nutricao'
import type { SavedMeal } from '@/lib/savedMeals'
import type { Recipe } from '@/lib/receitas'
import type { DietPlan, PlanFood, PlanRow } from '@/lib/dietPlan'

const first = (n: string) => (n || '').split(' ')[0]
const fmtN = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',')
import { MD_TABS, type MdTab } from '@/lib/nav'
type Tab = MdTab
/** Pedido vindo do menu ou das ações rápidas: rolar até um cartão (n muda a cada pedido). */
export type MdFocus = { what: 'plano' | 'comi' | 'refeicao' | 'peso' | 'foto' | 'cardapio' | 'rotulo', n: number } | null

export interface MeuDiaProps {
  /** Aba Hábitos (os hábitos vêm das Rotinas; o conteúdo é montado fora) */
  habitos?: ReactNode
  available: boolean, reason?: string, tab?: Tab, onTab?: (t: Tab) => void, focus?: MdFocus, me: Who, names: Names, today: string, nowHM: string
  settings: PSettings[], logs: PLog[], meds: PMed[], quits: PQuit[], quitsReady?: boolean
  profiles: FoodProfile[], foods: CustomFood[], foodReady?: boolean, plans: PlanRow[], plansReady?: boolean, householdId: string
  saved: SavedMeal[], savedReady?: boolean
  menus: MenuRow[], menusReady?: boolean
  recipes: Recipe[], recipesReady?: boolean
  goals: PGoal[], goalsReady?: boolean
  onAdd: (kind: PKind, value: number | null, data?: Record<string, any>, date?: string) => Promise<void>
  onRemove: (l: PLog) => Promise<void>
  onSaveSettings: (s: Partial<Omit<PSettings, 'who'>>) => Promise<void>
  onSaveMed: (m: { id?: string, name: string, dose: string | null, times: string[] }) => Promise<void>
  onStopMed: (m: PMed) => Promise<void>
  onSaveQuit: (q: { id?: string, title: string, reason: string | null }) => Promise<void>
  onStopQuit: (q: PQuit) => Promise<void>
  onSaveProfile: (p: Omit<FoodProfile, 'who'>) => Promise<void>
  onSaveFood: (f: Omit<CustomFood, 'id' | 'who'> & { id?: string }) => Promise<void>
  onStopFood: (f: CustomFood) => Promise<void>
  onSaveFoods: (list: PlanFood[]) => Promise<void>
  onImportFoods: (list: CatalogFood[]) => Promise<void>
  onSaveMenu: (start: string, menu: Menu, prefs: string | null) => Promise<void>
  onStopMenu: (m: MenuRow) => Promise<void>
  onMenuToShopping: (lines: ShopLine[]) => Promise<void>
  onUpdateMenu: (m: MenuRow, menu: Menu) => Promise<void>
  onSaveMeal: (m: { id?: string, name: string, items: MealItem[], kcal: number }) => Promise<void>
  onStopMeal: (m: SavedMeal) => Promise<void>
  onUseMeal: (m: SavedMeal) => void
  onSaveRecipe: (r: { id?: string, name: string, servings: number, items: MealItem[], steps: string | null, kcal: number }) => Promise<void>
  onStopRecipe: (r: Recipe) => Promise<void>
  onRecipeToShopping: (lines: Array<{ title: string, qty: string }>) => Promise<void>
  onSavePlan: (plan: DietPlan, source: string | null) => Promise<void>
  onPlanRemind: (p: PlanRow, remind: boolean) => Promise<void>
  onStopPlan: (p: PlanRow) => Promise<void>
  onSaveGoal: (g: Omit<PGoal, 'id' | 'who' | 'status'> & { id?: string }) => Promise<void>
  onGoalStatus: (g: PGoal, status: PGoal['status']) => Promise<void>
  /** Abre o check-in do dia (fica no Início) */
  onCheckin?: () => void
}

export function MeuDiaView(p: MeuDiaProps) {
  const [own, setOwn] = useState<Tab>('hoje')
  const tab = p.tab ?? own, setTab = p.onTab ?? setOwn
  if (!p.available) return <div className="card empty"><span className="empty-icon">💧</span>O Meu dia ainda não está ativo: falta rodar a atualização do banco (migration 021) no Supabase.{p.reason && <div className="row-s" style={{ marginTop: 6 }}>Detalhe: {p.reason}</div>}</div>
  const mine = p.settings.find(s => s.who === p.me) || DEFAULT_SETTINGS(p.me)
  const other: Who = p.me === 'g' ? 's' : 'g'
  const theirs = p.settings.find(s => s.who === other)
  return (
    <div className="md">
      <div className="md-tabs md-nav" role="tablist" aria-label="Meu dia">
        {MD_TABS.map(t => <button key={t.id} role="tab" aria-selected={tab === t.id} className={`fc ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>
          <span className="t-full">{t.label}</span><span className="t-short">{t.short}</span></button>)}
      </div>
      {tab === 'hoje' && <Today {...p} s={mine} other={other} theirs={theirs}/>}
      {tab === 'habitos' && p.habitos}
      {tab === 'comida' && <FoodTab {...p}/>}
      {tab === 'treinos' && <Workouts {...p}/>}
      {tab === 'corpo' && <Body {...p}/>}
      {tab === 'ajustes' && <Settings {...p} s={mine}/>}
    </div>
  )
}

// litros com até 2 casas (250 ml → 0,25)
const L2 = (ml: number) => (Math.round(ml / 10) / 100).toLocaleString('pt-BR')

function Today(p: MeuDiaProps & { s: PSettings, other: Who, theirs?: PSettings }) {
  const { me, today, logs, s } = p
  const water = waterOn(logs, me, today), pct = Math.min(100, Math.round(water / s.water_goal_ml * 100))
  const streak = waterStreak(logs, me, s.water_goal_ml, today)
  const done = selfcareDone(logs, me, today)
  const doses = dosesToday(p.meds, logs, me, today, p.nowHM)
  const wk = workoutsWeek(logs, me, today)
  const [workout, setWorkout] = useState(false)
  const lastCup = [...logs].reverse().find(l => l.who === me && l.kind === 'agua' && l.date === today)
  const run = (f: () => Promise<void>) => { f().catch(() => {}) }
  // a outra (só o que ela compartilhou; o banco não entrega o resto)
  const sh = p.theirs?.share || {}
  const anyShared = PKINDS.some(([k]) => sh[k])
  const sleep = logs.find(l => l.who === me && l.kind === 'sono' && l.date === today)
  const food = foodLine(logs, p.profiles, me, today)
  const lateDoses = doses.filter(d => d.late).length, takenDoses = doses.filter(d => d.taken).length
  const myGoals = p.goals.filter(g => g.who === me && g.status !== 'arquivado')
  const myQuits = p.quits.filter(q => q.who === me)
  // no celular, um bloco aberto por vez: os números do alto escolhem qual (no computador, todos à vista e o toque rola até ele)
  const [sec, setSec] = useState<string>(lateDoses ? 'rem' : 'agua')
  const fold = (k: string) => sec === k ? '' : ' md-fold'
  const go = (k: string, id: string) => { setSec(k); if (window.matchMedia('(min-width: 861px)').matches) document.getElementById(id)?.closest('.card')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  const tile = (k: string) => ({ 'aria-pressed': sec === k, 'data-k': k })
  return (
    <>
      <nav className="md-sum" aria-label="Resumo de hoje">
        <button className={`md-sum-i ${pct >= 100 ? 'ok' : ''}`} {...tile('agua')} onClick={() => go('agua', 'md-agua')}><b>{L2(water)}/{L2(s.water_goal_ml)} L</b><small>água</small></button>
        <button className={`md-sum-i ${sleep ? 'ok' : ''}`} {...tile('sono')} onClick={() => go('sono', 'md-sono')}><b>{sleep ? `${fmtN(Number(sleep.value))} h` : 'registrar'}</b><small>sono</small></button>
        {p.foodReady !== false && (() => {
          // "🍽️ restam 1.273 kcal" → número grande e o resto embaixo (não corta no celular)
          const t = food ? food.replace(/^🍽️\s*/, '') : ''
          const m = t.match(/^restam (.+)$/) || t.match(/^(.+ kcal) acima$/)
          return <button className="md-sum-i" onClick={() => p.onTab?.('comida')}><b>{m ? m[1] : t || 'registrar'}</b><small>{!t ? 'comida' : /^restam/.test(t) ? 'restam hoje' : /acima$/.test(t) ? 'acima da meta' : 'comida'}</small></button>
        })()}
        {doses.length > 0 && <button className={`md-sum-i ${lateDoses ? 'late' : takenDoses === doses.length ? 'ok' : ''}`} {...tile('rem')} onClick={() => go('rem', 'md-rem')}><b>{takenDoses}/{doses.length}</b><small>{lateDoses ? `${lateDoses} atrasado${lateDoses > 1 ? 's' : ''}` : 'remédios'}</small></button>}
        <button className={`md-sum-i ${done.size >= s.selfcare.length && s.selfcare.length ? 'ok' : ''}`} {...tile('cuidado')} onClick={() => go('cuidado', 'md-cuidado')}><b>{done.size}/{s.selfcare.length}</b><small>autocuidado</small></button>
        <button className="md-sum-i" {...tile('treino')} onClick={() => go('treino', 'md-treino')}><b>{wk.count}</b><small>treino{wk.count === 1 ? '' : 's'} na semana</small></button>
        <button className="md-sum-i" {...tile('humor')} onClick={() => go('humor', 'md-humor')}><b>humor</b><small>calendário</small></button>
        {p.goalsReady !== false && <button className="md-sum-i" {...tile('obj')} onClick={() => go('obj', 'md-obj')}><b>{myGoals.length || 'criar'}</b><small>objetivo{myGoals.length === 1 ? '' : 's'}</small></button>}
      </nav>
      <div className="md-grid">
        <section className={`card md-card${fold('agua')}`} aria-labelledby="md-agua">
          <div className="slbl" id="md-agua">Água {streak > 0 && <span className="chip amber">🔥 {streak} dia{streak > 1 ? 's' : ''} na meta</span>}</div>
          <WaterCups ml={water} goal={s.water_goal_ml} cup={s.cup_ml} onAdd={() => run(() => p.onAdd('agua', s.cup_ml))} onUndo={lastCup ? () => run(() => p.onRemove(lastCup)) : undefined}/>
          <div className="md-acts">
            <button className="btn btn-p" onClick={() => run(() => p.onAdd('agua', s.cup_ml))}>+1 copo ({s.cup_ml} ml)</button>
            <button className="btn btn-g" onClick={() => run(() => p.onAdd('agua', 500))}>+500 ml</button>
            {lastCup && <button className="lnk-inline" onClick={() => run(() => p.onRemove(lastCup))}>desfazer</button>}
          </div>
        </section>

        <section className={`card md-card${fold('cuidado')}`} aria-labelledby="md-cuidado">
          <div className="slbl" id="md-cuidado">Autocuidado <span className="mono" style={{ color: 'var(--faint)' }}>{done.size}/{s.selfcare.length}</span></div>
          <ul className="rt-check">{s.selfcare.map(item => {
            const on = done.has(item), log = logs.find(l => l.who === me && l.kind === 'autocuidado' && l.date === today && l.data?.item === item)
            return <li key={item}><button className={`rt-step ${on ? 'on' : ''}`} role="checkbox" aria-checked={on} onClick={() => run(() => on && log ? p.onRemove(log) : p.onAdd('autocuidado', null, { item }))}>
              <span className="rt-box" aria-hidden="true">{on ? '✓' : ''}</span><span className="rt-step-t">{item}</span></button></li>
          })}</ul>
        </section>

        <div className="md-stack">
        {doses.length > 0 && <section className={`card md-card${fold('rem')}`} aria-labelledby="md-rem">
          <div className="slbl" id="md-rem">Remédios</div>
          <ul className="rt-check">{doses.map(d => <li key={d.med.id + d.time}><button className={`rt-step ${d.taken ? 'on' : ''}`} role="checkbox" aria-checked={!!d.taken}
              onClick={() => run(() => d.taken ? p.onRemove(d.taken) : p.onAdd('remedio', null, { med_id: d.med.id, name: d.med.name, time: d.time }))}>
              <span className="rt-box" aria-hidden="true">{d.taken ? '✓' : ''}</span>
              <span className="rt-step-t">{d.med.name}{d.med.dose ? ` · ${d.med.dose}` : ''}</span>
              <span className={`mono ${d.late ? 'md-late' : ''}`}>{d.time || 'livre'}{d.late ? ' · atrasado' : ''}</span></button></li>)}</ul>
          <p className="row-s" style={{ marginTop: 6 }}>Só lembrete e registro. Dúvidas sobre remédio: fale com quem receitou.</p>
        </section>}

        <section className={`card md-card${fold('treino')}`} aria-labelledby="md-treino">
          <div className="slbl" id="md-treino">Treino</div>
          <div className="md-water"><b className="mono">{wk.count}</b><span>treino{wk.count === 1 ? '' : 's'} nesta semana · {wk.minutes} min</span></div>
          <button className="btn btn-s" onClick={() => setWorkout(true)}>+ Registrar treino</button>
        </section>
        </div>

        <div className={`md-slot${fold('sono')}`}><SleepCard {...p} run={run}/></div>

        <div className={`md-slot${fold('obj')}`}>{myGoals.length > 0 ? <GoalsCard {...p} waterGoal={s.water_goal_ml}/> : p.goalsReady !== false && <GoalsCard {...p} waterGoal={s.water_goal_ml} compact/>}</div>

        {p.quitsReady !== false && myQuits.length > 0 && <QuitCard {...p} run={run}/>}

        <div className={`md-slot${fold('humor')}`}><MoodCard {...p} s={s}/></div>
      </div>

      <section className="card md-other" aria-labelledby="md-outra">
        <div className="slbl" id="md-outra">{first(p.names[p.other])} hoje</div>
        {!anyShared ? <div className="row-s">{first(p.names[p.other])} ainda não compartilha nada do Meu dia.</div> : <div className="md-other-g">
          {sh.agua && <span>💧 {fmtN(waterOn(logs, p.other, today) / 1000)} / {fmtN((p.theirs?.water_goal_ml || 2000) / 1000)} L</span>}
          {sh.sono && (() => { const x = logs.find(l => l.who === p.other && l.kind === 'sono' && l.date === today); return <span>😴 {x ? `${fmtN(Number(x.value))} h` : 'sem registro'}</span> })()}
          {sh.autocuidado && <span>🌿 {selfcareDone(logs, p.other, today).size} cuidado(s)</span>}
          {sh.remedio && (() => { const d = dosesToday(p.meds, logs, p.other, today, p.nowHM); return <span>💊 {d.filter(x => x.taken).length}/{d.length} doses</span> })()}
          {sh.treino && (() => { const w = workoutsWeek(logs, p.other, today); return <span>🏋️ {w.count} treino(s) na semana</span> })()}
          {sh.corpo && <span>📏 evolução compartilhada</span>}
          {sh.fotos && <span>📸 fotos compartilhadas</span>}
          {sh.objetivo && p.goals.filter(g => g.who === p.other && g.status === 'ativo').map(g => {
            // peso só aparece se "Evolução física" também estiver compartilhada
            const hidden = g.kind === 'peso' && !logs.some(l => l.who === p.other && l.kind === 'corpo')
            return <span key={g.id}>🎯 {g.title}{hidden ? '' : `: ${goalProgress(g, logs, today, p.theirs?.water_goal_ml).pct}%`}</span>
          })}
          {sh.refeicao && (() => { const l = foodLine(logs, p.profiles, p.other, today); return <span>{l || '🍽️ sem refeições hoje'}</span> })()}
          {sh.parar && p.quits.filter(q => q.who === p.other).map(q => <span key={q.id}>🚭 {q.title}: {quitStats(q, logs, today).days} dia(s)</span>)}
        </div>}
      </section>
      {workout && <WorkoutSheet {...p} onClose={() => setWorkout(false)}/>}
    </>
  )
}

function SleepCard(p: MeuDiaProps & { s: PSettings, run: (f: () => Promise<void>) => void }) {
  const { me, today, logs, s, run } = p
  const [bed, setBed] = useState('23:00'), [wake, setWake] = useState('07:00'), [quality, setQuality] = useState<'boa' | 'ok' | 'ruim'>('ok')
  const night = logs.find(l => l.who === me && l.kind === 'sono' && l.date === today)
  const w = sleepWeek(logs, me, today, s.sleep_goal_h)
  const h = night ? Number(night.value) : 0, pct = Math.round(h / s.sleep_goal_h * 100)
  const R = 34, C = 2 * Math.PI * R
  return (
    <section className="card md-card md-wide" aria-labelledby="md-sono">
      <div className="slbl" id="md-sono">Sono {w.onGoal > 0 && <span className="chip amber">🌙 {w.onGoal} noite{w.onGoal > 1 ? 's' : ''} na meta</span>}</div>
      {(() => { const wk = usualWake(logs, me, today); return wk ? <p className="row-s sl-bed">🌙 Você costuma acordar às <b>{wk}</b>: para dormir {fmtN(s.sleep_goal_h)} h, deite até <b>{bedtime(wk, s.sleep_goal_h)}</b>. O lembrete fica em Ajustes › Notificações › 🌙 Hora de dormir.</p> : null })()}
      <div className="sl-top">
        {night ? <div className="sl-night">
          <svg className="sl-ring" viewBox="0 0 80 80" role="img" aria-label={`${fmtN(h)} horas, ${pct}% da meta de ${fmtN(s.sleep_goal_h)} h`}>
            <circle className="sl-ring-bg" cx="40" cy="40" r={R}/>
            <circle className="sl-ring-f" cx="40" cy="40" r={R} strokeDasharray={`${Math.min(1, h / s.sleep_goal_h) * C} ${C}`} transform="rotate(-90 40 40)"/>
            <text x="40" y="40" textAnchor="middle" className="sl-ring-h">{fmtN(h)} h</text>
            <text x="40" y="54" textAnchor="middle" className="sl-ring-p">{pct}%</text>
          </svg>
          <div className="sl-det">
            <b>Noite de hoje</b>
            <span className="mono">{night.data.bed}–{night.data.wake}</span>
            <span>{night.data.quality === 'boa' ? '😊 boa' : night.data.quality === 'ruim' ? '😣 ruim' : '😐 ok'} · meta {fmtN(s.sleep_goal_h)} h</span>
            <button className="lnk-inline" onClick={() => run(() => p.onRemove(night))}>refazer</button>
          </div>
        </div> : <div className="sl-form">
          <div className="onb-q" style={{ marginTop: 0 }}>Registrar minha noite</div>
          <div className="onb-row">
            <label className="onb-f"><span>Dormi</span><input className="fi" type="time" value={bed} onChange={e => setBed(e.target.value)}/></label>
            <label className="onb-f"><span>Acordei</span><input className="fi" type="time" value={wake} onChange={e => setWake(e.target.value)}/></label>
          </div>
          <div className="onb-days" role="radiogroup" aria-label="Qualidade do sono">
            {([['boa', '😊 Boa'], ['ok', '😐 Ok'], ['ruim', '😣 Ruim']] as const).map(([k, l]) => <button key={k} role="radio" aria-checked={quality === k} className={`onb-day wide ${quality === k ? 'on' : ''}`} onClick={() => setQuality(k)}>{l}</button>)}
          </div>
          <button className="btn btn-s" style={{ marginTop: 8 }} disabled={!bed || !wake} onClick={() => run(() => p.onAdd('sono', sleepHours(bed, wake), { bed, wake, quality }))}>Registrar {fmtN(sleepHours(bed || '00:00', wake || '00:00'))} h</button>
        </div>}
        <dl className="sl-stats">
          <div><dt>Média da semana</dt><dd><b className="mono">{w.avg != null ? `${fmtN(w.avg)} h` : '—'}</b></dd></div>
          <div><dt>Melhor noite</dt><dd><b className="mono">{w.best ? `${fmtN(w.best.h)} h` : '—'}</b>{w.best && <small>{w.best.date === today ? 'hoje' : fmtDate(w.best.date)}</small>}</dd></div>
          <div><dt>Noites na meta</dt><dd><b className="mono">{w.onGoal}</b><small>seguidas</small></dd></div>
          <div><dt>Dívida de sono</dt><dd><b className="mono">{w.debt > 0 ? `${fmtN(w.debt)} h` : '0 h'}</b><small>na semana</small></dd></div>
        </dl>
      </div>
      {w.logged > 0 ? <SleepBars days={w.days} goal={s.sleep_goal_h} today={today}/> : <div className="lc-empty">Registre suas noites para ver a semana.</div>}
      {w.debt >= 3 && <p className="row-s">A semana ficou curta de sono. Dormir um pouco mais cedo nas próximas noites ajuda a recuperar.</p>}
    </section>
  )
}

function QuitCard(p: MeuDiaProps & { run: (f: () => Promise<void>) => void }) {
  const mine = p.quits.filter(q => q.who === p.me)
  const [relapse, setRelapse] = useState<PQuit | null>(null)
  return (
    <section className="card md-card" aria-labelledby="md-parar">
      <div className="slbl" id="md-parar">🚭 Parar de…</div>
      {mine.length === 0 ? <div className="row-s">Quer largar algum hábito? Cadastre em “Metas e privacidade” e acompanhe os dias aqui.</div> :
        <ul className="qt-list">{mine.map(q => {
          const st = quitStats(q, p.logs, p.today)
          return <li key={q.id} className="qt">
            <div className="qt-n"><b className="mono">{st.days}</b><span>dia{st.days === 1 ? '' : 's'}</span></div>
            <div className="qt-t">
              <b>{q.title}</b>
              <small>{st.record > st.days ? `Recorde: ${st.record} dias` : st.days > 0 ? 'Seu recorde é agora' : `Desde ${st.since === p.today ? 'hoje' : fmtDate(st.since)}`}{st.relapses30 > 0 ? ` · ${st.relapses30} recaída${st.relapses30 > 1 ? 's' : ''} em 30 dias` : ''}</small>
              {q.reason && <small className="qt-r">“{q.reason}”</small>}
            </div>
            <button className="lnk-inline" onClick={() => setRelapse(q)}>Tive uma recaída</button>
          </li>
        })}</ul>}
      {relapse && <RelapseSheet q={relapse} onClose={() => setRelapse(null)} onSave={note => p.onAdd('parar', null, { quit_id: relapse.id, title: relapse.title, note })}/>}
    </section>
  )
}

function RelapseSheet({ q, onClose, onSave }: { q: PQuit, onClose: () => void, onSave: (note: string | null) => Promise<void> }) {
  const [note, setNote] = useState(''), [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    try { await onSave(note.trim() || null); onClose() } catch { /* aviso já mostrado */ } finally { setBusy(false) }
  }
  return (
    <Sheet title={`Recaída · ${q.title}`} onClose={onClose} footer={<button className="btn btn-p" disabled={busy} onClick={save}>{busy ? 'Salvando…' : 'Registrar e recomeçar'}</button>}>
      <p className="row-s" style={{ marginBottom: 10 }}>Acontece. O contador recomeça hoje e o seu recorde continua guardado. Cada dia conta.</p>
      <label className="onb-f"><span>O que aconteceu? (opcional)</span><input className="fi" value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder="Ex.: dia estressante no trabalho"/></label>
      <p className="row-s" style={{ marginTop: 6 }}>Se você compartilhar “Parar de…”, a outra pessoa vê os dias e as recaídas.</p>
    </Sheet>
  )
}

function WorkoutSheet(p: MeuDiaProps & { onClose: () => void }) {
  const [type, setType] = useState('musculacao'), [min, setMin] = useState('45'), [intensity, setIntensity] = useState<'leve' | 'moderado' | 'forte'>('moderado')
  const [ex, setEx] = useState<Exercise[]>([{ name: '', sets: 3, reps: 10, kg: null }]), [notes, setNotes] = useState(''), [busy, setBusy] = useState(false)
  const names = useMemo(() => exerciseNames(p.logs, p.me), [p.logs, p.me])
  const setE = (i: number, patch: Partial<Exercise>) => setEx(l => l.map((x, j) => j === i ? { ...x, ...patch } : x))
  const num = (v: string) => v.trim() ? Number(v.replace(',', '.')) : null
  async function save() {
    setBusy(true)
    try {
      await p.onAdd('treino', Math.max(1, Math.min(600, Number(min) || 0)), { type, intensity, notes: notes.trim() || null, exercises: type === 'musculacao' || type === 'funcional' ? ex.filter(e => e.name.trim()).map(e => ({ ...e, name: e.name.trim() })) : [] })
      p.onClose()
    } catch { /* aviso já mostrado */ } finally { setBusy(false) }
  }
  return (
    <Sheet title="Registrar treino" size="lg" onClose={p.onClose} footer={<button className="btn btn-p" disabled={busy || !(Number(min) > 0)} onClick={save}>{busy ? 'Salvando…' : 'Salvar treino'}</button>}>
      <div className="onb-days wrap" role="radiogroup" aria-label="Tipo de treino">{WORKOUT_TYPES.map(([k, l]) => <button key={k} role="radio" aria-checked={type === k} className={`onb-day wide ${type === k ? 'on' : ''}`} onClick={() => setType(k)}>{l}</button>)}</div>
      <div className="onb-row" style={{ marginTop: 12 }}>
        <label className="onb-f"><span>Duração (min)</span><input className="fi" inputMode="numeric" value={min} onChange={e => setMin(e.target.value)}/></label>
        <div className="onb-f"><span>Intensidade</span><div className="onb-days" role="radiogroup" aria-label="Intensidade">{(['leve', 'moderado', 'forte'] as const).map(k => <button key={k} role="radio" aria-checked={intensity === k} className={`onb-day wide ${intensity === k ? 'on' : ''}`} onClick={() => setIntensity(k)}>{k}</button>)}</div></div>
      </div>
      {(type === 'musculacao' || type === 'funcional') && <>
        <div className="onb-q">Exercícios e cargas</div>
        <datalist id="ex-names">{names.map(n => <option key={n} value={n}/>)}</datalist>
        <div className="wk-ex">
          <div className="wk-ex-h" aria-hidden="true"><span>Exercício</span><span>Séries</span><span>Reps</span><span>Carga (kg)</span><span/></div>
          {ex.map((e, i) => <div key={i} className="wk-ex-r">
            <input className="fi" list="ex-names" value={e.name} placeholder="Agachamento" aria-label={`Exercício ${i + 1}`} onChange={x => setE(i, { name: x.target.value })}/>
            <input className="fi" inputMode="numeric" value={e.sets ?? ''} aria-label="Séries" onChange={x => setE(i, { sets: num(x.target.value) })}/>
            <input className="fi" inputMode="numeric" value={e.reps ?? ''} aria-label="Repetições" onChange={x => setE(i, { reps: num(x.target.value) })}/>
            <input className="fi" inputMode="decimal" value={e.kg ?? ''} aria-label="Carga em kg" onChange={x => setE(i, { kg: num(x.target.value) })}/>
            <button className="onb-sv" aria-label={`Remover exercício ${i + 1}`} onClick={() => setEx(l => l.filter((_, j) => j !== i))}>✕</button>
            {(() => { const t = e.name.trim() ? cargaTip(p.logs, p.me, e.name, p.today) : null; return t ? <p className="wk-tip">📈 Última: {t.last}. {t.text}{(e.kg !== t.nextKg || (t.nextReps != null && e.reps !== t.nextReps)) && <> <button className="lnk-inline" onClick={() => setE(i, { kg: t.nextKg, ...(t.nextReps != null ? { reps: t.nextReps } : {}) })}>usar</button></>}</p> : null })()}
          </div>)}
        </div>
        {ex.length < 20 && <button className="lnk-inline" onClick={() => setEx(l => [...l, { name: '', sets: 3, reps: 10, kg: null }])}>+ Exercício</button>}
      </>}
      <label className="onb-f" style={{ marginTop: 12 }}><span>Observação</span><input className="fi" value={notes} maxLength={200} onChange={e => setNotes(e.target.value)}/></label>
    </Sheet>
  )
}

function Workouts(p: MeuDiaProps) {
  const [open, setOpen] = useState(false)
  const list = p.logs.filter(l => l.who === p.me && l.kind === 'treino').sort((a, b) => b.date.localeCompare(a.date))
  const names = exerciseNames(p.logs, p.me)
  const [exName, setExName] = useState<string>('')
  const sel = exName || names[0] || ''
  const series = sel ? loadSeries(p.logs, p.me, sel) : []
  const ch = change(series)
  const tips = cargaTips(p.logs, p.me, p.today)
  return (
    <>
      <div className="rt-actions"><button className="btn btn-p" onClick={() => setOpen(true)}>+ Registrar treino</button></div>
      {tips.length > 0 && <section className="card" aria-labelledby="md-prox">
        <div className="slbl" id="md-prox">📈 Próxima carga</div>
        <ul className="wk-tips">{tips.slice(0, 8).map(t => <li key={t.name} className={`wk-tip-${t.kind}`}><b>{t.name}</b>{t.kind === 'subir' && <span className="chip green">subir</span>}<small>Última: {t.last}. {t.text}</small></li>)}</ul>
        <p className="row-s">Faixa de 8 a 12 repetições: quando faz 12 em 2 treinos seguidos, a carga sobe. É sugestão; quem decide é você (e seu professor).</p>
      </section>}
      {names.length > 0 && <section className="card" aria-labelledby="md-carga">
        <div className="slbl" id="md-carga">Evolução da carga {ch != null && <span className={`chip ${ch > 0 ? 'green' : ''}`}>{ch > 0 ? '+' : ''}{fmtN(ch)} kg</span>}</div>
        <select className="fi" style={{ maxWidth: 280, marginBottom: 10 }} value={sel} onChange={e => setExName(e.target.value)} aria-label="Exercício">{names.map(n => <option key={n} value={n}>{n}</option>)}</select>
        <LineChart title={`Carga · ${sel}`} unit="kg" data={series}/>
      </section>}
      <div className="slbl rt-sec">Treinos <span className="mono" style={{ color: 'var(--faint)' }}>{list.length}</span></div>
      {list.length === 0 && <div className="card empty"><EmptyNino icon="🏋️"/>Nenhum treino registrado ainda.</div>}
      <div className="card">{list.slice(0, 40).map(l => (
        <div key={l.id} className="md-row">
          <span className="mono md-d">{fmtDate(l.date)}</span>
          <span className="md-t"><b>{workoutLabel(l.data?.type)}</b> · {l.value} min{l.data?.intensity ? ` · ${l.data.intensity}` : ''}
            {(l.data?.exercises || []).length > 0 && <small>{(l.data.exercises as Exercise[]).map(e => `${e.name}${e.kg ? ` ${fmtN(Number(e.kg))} kg` : ''}${e.sets && e.reps ? ` ${e.sets}×${e.reps}` : ''}`).join(' · ')}</small>}</span>
          <button className="ib" aria-label="Apagar treino" onClick={() => { if (confirm('Apagar este treino?')) p.onRemove(l).catch(() => {}) }}>✕</button>
        </div>))}</div>
      {open && <WorkoutSheet {...p} onClose={() => setOpen(false)}/>}
    </>
  )
}

function Settings(p: MeuDiaProps & { s: PSettings }) {
  const [rep, setRep] = useState(false)
  const [goal, setGoal] = useState(String(p.s.water_goal_ml)), [cup, setCup] = useState(String(p.s.cup_ml)), [sleep, setSleep] = useState(String(p.s.sleep_goal_h).replace('.', ','))
  const [share, setShare] = useState(p.s.share), [care, setCare] = useState(p.s.selfcare), [newCare, setNewCare] = useState('')
  const [med, setMed] = useState<{ id?: string, name: string, dose: string, times: string }>({ name: '', dose: '', times: '08:00' })
  const myMeds = p.meds.filter(m => m.who === p.me)
  const [quit, setQuit] = useState<{ id?: string, title: string, reason: string }>({ title: '', reason: '' })
  const myQuits = p.quits.filter(q => q.who === p.me)
  const other: Who = p.me === 'g' ? 's' : 'g'
  const save = () => p.onSaveSettings({
    water_goal_ml: Math.min(8000, Math.max(250, Number(goal) || 2000)), cup_ml: Math.min(1500, Math.max(50, Number(cup) || 250)),
    sleep_goal_h: Math.min(14, Math.max(3, Number(sleep.replace(',', '.')) || 8)), share, selfcare: care.filter(Boolean).slice(0, 20),
  }).catch(() => {})
  return (
    <>
      <section className="card" aria-labelledby="md-priv">
        <div className="slbl" id="md-priv">O que {first(p.names[other])} pode ver</div>
        <p className="row-s" style={{ marginBottom: 8 }}>Desligado = só você vê. Quem garante é o banco: o que não for compartilhado nem chega ao celular dela.</p>
        {PKINDS.map(([k, ic, l]) => <label key={k} className="rt-toggle"><input type="checkbox" checked={!!share[k]} onChange={e => setShare(x => ({ ...x, [k]: e.target.checked }))}/><span><b>{ic} {l}</b><small>{share[k] ? 'Compartilhado' : 'Só você'}</small></span></label>)}
      </section>
      <section className="card" aria-labelledby="md-metas">
        <div className="slbl" id="md-metas">Metas</div>
        <div className="onb-row">
          <label className="onb-f"><span>Água por dia (ml)</span><input className="fi" inputMode="numeric" value={goal} onChange={e => setGoal(e.target.value)}/></label>
          <label className="onb-f"><span>Tamanho do copo (ml)</span><input className="fi" inputMode="numeric" value={cup} onChange={e => setCup(e.target.value)}/></label>
          <label className="onb-f"><span>Sono (horas)</span><input className="fi" inputMode="decimal" value={sleep} onChange={e => setSleep(e.target.value)}/></label>
        </div>
        <div className="onb-q">Meus itens de autocuidado</div>
        <ul className="tk-check">{care.map((c, i) => <li key={i}><span style={{ flex: 1 }}>{c}</span><button className="ib" aria-label={`Remover ${c}`} onClick={() => setCare(l => l.filter((_, j) => j !== i))}>✕</button></li>)}</ul>
        <div className="tk-add"><input className="fi" value={newCare} maxLength={40} placeholder="Ex.: meditar 5 minutos" aria-label="Novo item de autocuidado" onChange={e => setNewCare(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && newCare.trim()) { setCare(l => [...l, newCare.trim()]); setNewCare('') } }}/>
          <button className="btn btn-g" disabled={!newCare.trim()} onClick={() => { setCare(l => [...l, newCare.trim()]); setNewCare('') }}>+</button></div>
        <button className="btn btn-p" style={{ marginTop: 12 }} onClick={save}>Salvar metas e privacidade</button>
      </section>
      <section className="card" aria-labelledby="md-meds">
        <div className="slbl" id="md-meds">Meus remédios e vitaminas</div>
        {myMeds.map(m => <div key={m.id} className="md-row"><span className="md-t"><b>{m.name}</b>{m.dose ? ` · ${m.dose}` : ''}<small>{m.times.join(', ') || 'sem horário'}</small></span>
          <button className="lnk-inline" onClick={() => setMed({ id: m.id, name: m.name, dose: m.dose || '', times: m.times.join(', ') })}>editar</button>
          <button className="lnk-inline" onClick={() => { if (confirm(`Parar de lembrar ${m.name}? O histórico fica.`)) p.onStopMed(m).catch(() => {}) }}>parar</button></div>)}
        <div className="onb-row" style={{ marginTop: 8 }}>
          <label className="onb-f"><span>Nome</span><input className="fi" value={med.name} maxLength={60} onChange={e => setMed(x => ({ ...x, name: e.target.value }))} placeholder="Vitamina D"/></label>
          <label className="onb-f"><span>Dose</span><input className="fi" value={med.dose} maxLength={40} onChange={e => setMed(x => ({ ...x, dose: e.target.value }))} placeholder="1 cápsula"/></label>
          <label className="onb-f"><span>Horários</span><input className="fi" value={med.times} onChange={e => setMed(x => ({ ...x, times: e.target.value }))} placeholder="08:00, 20:00"/></label>
        </div>
        <button className="btn btn-s" disabled={!med.name.trim()} onClick={() => p.onSaveMed({ id: med.id, name: med.name, dose: med.dose || null, times: med.times.split(/[,\s]+/).map(t => t.trim()).filter(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)) }).then(() => setMed({ name: '', dose: '', times: '08:00' })).catch(() => {})}>{med.id ? 'Salvar remédio' : '+ Cadastrar'}</button>
      </section>
      {p.quitsReady !== false && <section className="card" aria-labelledby="md-quits">
        <div className="slbl" id="md-quits">🚭 Parar de…</div>
        <p className="row-s" style={{ marginBottom: 8 }}>Um hábito que você quer largar. O contador começa hoje; se tiver uma recaída, ele recomeça e o recorde fica.</p>
        {myQuits.map(q => <div key={q.id} className="md-row"><span className="md-t"><b>{q.title}</b><small>desde {fmtDate(q.started_on)}{q.reason ? ` · ${q.reason}` : ''}</small></span>
          <button className="lnk-inline" onClick={() => setQuit({ id: q.id, title: q.title, reason: q.reason || '' })}>editar</button>
          <button className="lnk-inline" onClick={() => { if (confirm(`Encerrar “${q.title}”? O histórico fica.`)) p.onStopQuit(q).catch(() => {}) }}>encerrar</button></div>)}
        <div className="onb-row" style={{ marginTop: 8 }}>
          <label className="onb-f"><span>Parar de</span><input className="fi" value={quit.title} maxLength={60} onChange={e => setQuit(x => ({ ...x, title: e.target.value }))} placeholder="Refrigerante"/></label>
          <label className="onb-f"><span>Por quê? (opcional)</span><input className="fi" value={quit.reason} maxLength={200} onChange={e => setQuit(x => ({ ...x, reason: e.target.value }))} placeholder="Dormir melhor"/></label>
        </div>
        <button className="btn btn-s" disabled={!quit.title.trim()} onClick={() => p.onSaveQuit({ id: quit.id, title: quit.title, reason: quit.reason || null }).then(() => setQuit({ title: '', reason: '' })).catch(() => {})}>{quit.id ? 'Salvar' : '+ Começar'}</button>
      </section>}
      <ExportCard householdId={p.householdId} me={p.me} foods={p.foods} saved={p.saved} today={p.today} report={() => setRep(true)}/>
      {rep && <MonthReportView householdId={p.householdId} me={p.me} name={p.names[p.me]} today={p.today} prof={p.profiles.find(x => x.who === p.me) || null} settings={p.s} plans={p.plans} onClose={() => setRep(false)}/>}
    </>
  )
}

/** Resumo no Início: água com +1 copo, sono e remédios pendentes. */
export function MeuDiaCard({ me, settings, logs, meds, profiles = [], goals = [], today, nowHM, onAdd, onUndo, onOpen }: { me: Who, settings: PSettings[], logs: PLog[], meds: PMed[], profiles?: FoodProfile[], goals?: PGoal[], today: string, nowHM: string, onAdd: (k: PKind, v: number) => void, onUndo?: (l: PLog) => void, onOpen: () => void }) {
  const s = settings.find(x => x.who === me) || DEFAULT_SETTINGS(me)
  const water = waterOn(logs, me, today), pct = Math.min(100, Math.round(water / s.water_goal_ml * 100))
  const pend = dosesToday(meds, logs, me, today, nowHM).filter(d => !d.taken)
  const slept = logs.find(l => l.who === me && l.kind === 'sono' && l.date === today)
  const food = foodLine(logs, profiles, me, today)
  const lastCup = [...logs].reverse().find(l => l.who === me && l.kind === 'agua' && l.date === today)
  const g0 = goals.find(g => g.who === me && g.status === 'ativo')
  const goal = g0 ? { g: g0, p: goalProgress(g0, logs, today, s.water_goal_ml).pct } : null
  return (
    <section className="card md-home" aria-labelledby="md-home">
      <div className="slbl" id="md-home">💧 Meu dia<button className="lnk" onClick={onOpen}>Abrir →</button></div>
      <WaterCups compact ml={water} goal={s.water_goal_ml} cup={s.cup_ml} onAdd={() => onAdd('agua', s.cup_ml)} onUndo={lastCup && onUndo ? () => onUndo(lastCup) : undefined}/>
      {goal && <div className="md-home-g"><span>🎯 {goal.g.title}</span><span className="gl-bar sm" aria-hidden="true"><span style={{ width: `${goal.p}%` }}/></span><b className="mono">{goal.p}%</b></div>}
      <div className="md-home-s">{slept ? `😴 ${fmtN(Number(slept.value))} h de sono` : <button className="lnk-inline" onClick={onOpen}>😴 Como dormiu?</button>}
        {pend.length > 0 && <span className={pend.some(d => d.late) ? 'md-late' : ''}> · 💊 {pend.length} dose{pend.length > 1 ? 's' : ''} {pend.some(d => d.late) ? 'atrasada(s)' : 'hoje'}</span>}
        {food && <span> · {food}</span>}</div>
    </section>
  )
}
