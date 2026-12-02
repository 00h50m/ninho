'use client'
// Painel da casa: números da semana ou do mês, tarefas por semana divididas por pessoa, divisão,
// cômodos, compras e contas. Gráficos em HTML simples (sem biblioteca), com a tabela para leitores de tela.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { CAT } from '@/lib/constants'
import { fmtDate } from '@/lib/dates'
import { semEmoji } from '@/lib/casaLinha'
import { firstName } from '@/components/AppModals'
import { loadMetricsSince, loadPainel, setMetricsSince, type MetricsSince, type PainelRows } from '@/lib/services/painel'
import { bills, byRoom, clip, comparable, kpis, rangeOf, shopping, split, weekly, type Periodo } from '@/lib/painel'
import { Sheet } from '@/components/ui/Sheet'
import { toNinhoError } from '@/lib/errors'
import type { App } from '@/components/app/useNinhoApp'
import { LEVELS } from '@/lib/xp'
import { StreaksCard } from '@/components/gamification/StreaksCard'
import { Achievements } from '@/components/gamification/Achievements'
import { TaskStreaksCard } from '@/components/nos/Calor'

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function PainelScreen({ a }: { a: App }) {
  const { householdId, today, names, tasks, modulos, game, me, xp, lv, xpPct, refreshStats, showToast, showError } = a
  const solo = !!modulos.solo, pets = modulos.pets !== false
  const [per, setPer] = useState<Periodo>('mes')
  const [rows, setRows] = useState<PainelRows | null>(null)
  const [err, setErr] = useState(false)
  const [sel, setSel] = useState<number | null>(null)
  const catOf = useMemo(() => { const m = new Map(tasks.map(t => [t.id, t.category])); return (id: string) => m.get(id) || null }, [tasks])
  const load = useCallback(() => {
    setErr(false)
    loadPainel(householdId, today, catOf).then(setRows).catch(() => setErr(true))
  }, [householdId, today, catOf])
  useEffect(() => { load() }, [load])
  // data de início das métricas (048): o Painel e as Conquistas contam só dali em diante
  const [ms, setMs] = useState<MetricsSince | null>(null)
  const [msOpen, setMsOpen] = useState(false)
  useEffect(() => { loadMetricsSince(householdId).then(setMs).catch(() => setMs(null)) }, [householdId])
  const since = ms?.since || null
  async function changeSince(v: string | null) {
    try {
      await setMetricsSince(householdId, v, me)
      setMs(await loadMetricsSince(householdId)); refreshStats(); setMsOpen(false)
      showToast(v ? `Contando desde ${fmtDate(v)}` : 'Contando tudo de novo, desde o começo')
    } catch (e) { showError(toNinhoError(e, 'mudar a data de início')) }
  }

  const r = rangeOf(per, today)
  const prevLabel = per === 'semana' ? 'semana passada' : 'mês passado'
  const head = (
    <div className="sh">
      <div><h2>Painel da casa</h2><p>{per === 'semana' ? `Semana de ${fmtDate(r.from)} até hoje` : `${new Date(today + 'T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' })} até hoje`}</p></div>
    </div>
  )
  const tabs = (
    <nav className="cnav pn-per" role="tablist" aria-label="Período">
      {([['semana', 'Semana'], ['mes', 'Mês']] as [Periodo, string][]).map(([k, l]) =>
        <button key={k} role="tab" aria-selected={per === k} className={`subtab ${per === k ? 'on' : ''}`} onClick={() => setPer(k)}>{l}</button>)}
    </nav>
  )
  if (err) return <div className="scr">{head}<div className="card inline-err" role="alert">Não foi possível carregar o painel. <button className="lnk" onClick={load}>Tentar de novo</button></div></div>
  if (!rows) return <div className="scr">{head}{tabs}<div className="loadscr" role="status"><span className="spin" aria-hidden="true"/>Carregando…</div></div>

  const d = { ...clip(rows, since), events: rows.events.filter(x => x >= r.from && x <= r.end && (!since || x >= since)).length }
  const ks = kpis(d, r, { pets, since })
  const cmp = comparable(r, since)
  const wk = weekly(d, today, 8)
  const max = Math.max(1, ...wk.map(w => w.total))
  const sp = split(d, r)
  const rooms = byRoom(d, r).slice(0, 6)
  const rmax = Math.max(1, ...rooms.map(x => x.n))
  const shop = shopping(d, r)
  const bl = bills(d, r, today)
  const cur = sel ?? wk.length - 1, cw = wk[cur]
  const people = solo ? (['g'] as const) : (['g', 's'] as const)
  const nm = (w: 'g' | 's') => firstName(names[w])
  return (
    <div className="scr pn">
      {head}
      {tabs}
      {ms?.available && <div className="pn-since">
        <span>{since ? <>Contando desde <b>{fmtDate(since)}</b>{ms.by && ms.at ? ` · ${nm(ms.by)} mudou em ${fmtDate(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(ms.at)))}` : ''}</> : 'Contando desde o começo'}</span>
        <button className="lnk-inline" onClick={() => setMsOpen(true)}>Recomeçar ou mudar</button>
      </div>}
      {msOpen && <SinceSheet since={since} today={today} onClose={() => setMsOpen(false)} onSave={changeSince}/>}

      <section className="pn-kpis" aria-label="Números do período">
        {ks.map(k => (
          <div key={k.k} className="pn-kpi">
            <b className="mono">{k.value}</b>
            <span>{k.label}</span>
            {k.k !== 'agenda' && <small>{k.delta == null ? (!cmp ? `desde ${fmtDate(since!)}` : k.prev === 0 && k.value > 0 ? (per === 'semana' ? 'nada na semana passada' : 'nada no mês passado') : ' ') : `${k.delta > 0 ? '↑' : k.delta < 0 ? '↓' : '='} ${Math.abs(k.delta)}% vs. ${prevLabel}`}</small>}
            {k.k === 'agenda' && <small>{per === 'semana' ? 'nesta semana' : 'neste mês'}</small>}
          </div>
        ))}
      </section>

      <section className="card pn-card" aria-labelledby="pn-sem">
        <div className="pn-h"><h3 id="pn-sem">Feitas por semana</h3>
          {!solo && <ul className="pn-leg" aria-label="Legenda">{people.map(w => <li key={w}><i className={`pn-sw pn-${w}`} aria-hidden="true"/>{nm(w)}</li>)}{wk.some(w => w.other) && <li><i className="pn-sw pn-o" aria-hidden="true"/>sem nome</li>}</ul>}
        </div>
        <p className="pn-sub">Tarefas e cuidados dos cães · últimas 8 semanas</p>
        <div className="pn-bars" aria-hidden="true">
          {wk.map((w, i) => (
            <button key={w.week} tabIndex={-1} className={`pn-col ${i === cur ? 'on' : ''}`} onClick={() => setSel(i)} onMouseEnter={() => setSel(i)} onMouseLeave={() => setSel(null)}>
              {i === wk.length - 1 && <span className="pn-top mono">{w.total}</span>}
              <span className="pn-stack" style={{ height: `${Math.round(w.total / max * 100)}%` }}>
                {w.other > 0 && <i className="pn-o" style={{ flexGrow: w.other }}/>}
                {!solo && w.s > 0 && <i className="pn-s" style={{ flexGrow: w.s }}/>}
                {w.g > 0 && <i className="pn-g" style={{ flexGrow: w.g + (solo ? w.s : 0) }}/>}
              </span>
              <span className="pn-x">{i === wk.length - 1 ? 'esta' : fmtDate(w.week)}</span>
            </button>
          ))}
        </div>
        <p className="pn-tip" aria-live="polite">{cur === wk.length - 1 ? 'Esta semana' : `Semana de ${fmtDate(cw.week)}`}: <b>{cw.total}</b> feita{cw.total === 1 ? '' : 's'}{!solo && cw.total > 0 && ` · ${nm('g')} ${cw.g} · ${nm('s')} ${cw.s}`}{cw.other ? ` · sem nome ${cw.other}` : ''}</p>
        <table className="sr-only">
          <caption>Feitas por semana</caption>
          <thead><tr><th scope="col">Semana</th>{people.map(w => <th key={w} scope="col">{nm(w)}</th>)}<th scope="col">Total</th></tr></thead>
          <tbody>{wk.map(w => <tr key={w.week}><th scope="row">{fmtDate(w.week)}</th>{people.map(p => <td key={p}>{solo ? w.g + w.s : w[p]}</td>)}<td>{w.total}</td></tr>)}</tbody>
        </table>
      </section>

      {!solo && <section className="card pn-card" aria-labelledby="pn-div">
        <div className="pn-h"><h3 id="pn-div">Divisão</h3><span className="pn-sub">{r.label}</span></div>
        {sp.total === 0 ? <p className="row-s">Nada feito {r.label} ainda.</p> : <>
          <div className="pn-split" role="img" aria-label={`${nm('g')} ${sp.gPct}% (${sp.g}), ${nm('s')} ${sp.sPct}% (${sp.s})`}>
            {sp.g > 0 && <i className="pn-g" style={{ flexGrow: sp.g }}/>}{sp.s > 0 && <i className="pn-s" style={{ flexGrow: sp.s }}/>}
          </div>
          <div className="pn-split-l"><span><i className="pn-sw pn-g" aria-hidden="true"/>{nm('g')} <b>{sp.gPct}%</b> · {sp.g}</span><span>{sp.s} · <b>{sp.sPct}%</b> {nm('s')}<i className="pn-sw pn-s" aria-hidden="true"/></span></div>
        </>}
      </section>}

      <section className="card pn-card" aria-labelledby="pn-com">
        <div className="pn-h"><h3 id="pn-com">Por cômodo</h3><span className="pn-sub">tarefas feitas {r.label}</span></div>
        {rooms.length === 0 ? <p className="row-s">Nada feito {r.label} ainda.</p> :
          <ul className="pn-rooms">{rooms.map(x => (
            <li key={x.cat}><span className="pn-rl">{semEmoji(CAT[x.cat] || x.cat)}</span>
              <span className="pn-rb"><i style={{ width: `${Math.max(4, Math.round(x.n / rmax * 100))}%` }}/></span>
              <b className="mono">{x.n}</b></li>
          ))}</ul>}
      </section>

      <div className="pn-two">
        <section className="card pn-card" aria-labelledby="pn-cmp">
          <div className="pn-h"><h3 id="pn-cmp">Compras</h3><span className="pn-sub">{r.label}</span></div>
          <p className="pn-big"><b className="mono">{shop.items}</b> ite{shop.items === 1 ? 'm comprado' : 'ns comprados'}</p>
          {shop.priced > 0 ? <p className="row-s">{brl(shop.spent)} {shop.priced === 1 ? 'no item' : `nos ${shop.priced} itens`} com preço</p> : <p className="row-s">Ponha o preço ao riscar um item para ver quanto gastaram.</p>}
        </section>
        <section className="card pn-card" aria-labelledby="pn-ctas">
          <div className="pn-h"><h3 id="pn-ctas">Contas</h3><span className="pn-sub">{per === 'semana' ? 'desta semana' : 'deste mês'}</span></div>
          {bl.paid + bl.open === 0 ? <p className="row-s">Nenhum vencimento na agenda.</p> : <>
            <p className="pn-big"><b className="mono">{bl.paid}</b> paga{bl.paid === 1 ? '' : 's'} · <b className="mono">{bl.open}</b> em aberto</p>
            {bl.late > 0 ? <p className="pn-late">⚠ {bl.late} vencida{bl.late === 1 ? '' : 's'} sem pagar</p> : <p className="row-s">Nenhuma vencida.</p>}
          </>}
        </section>
      </div>

      <h2 className="pn-sec" id="pn-conq">Conquistas</h2>
      <div className="pn-two pn-game">
        <section className="card pn-card" aria-labelledby="pn-nivel">
          <div className="pn-h"><h3 id="pn-nivel">{solo ? 'Seu nível' : 'Nível da casa'}</h3><span className="pn-sub">Nv{lv.l} · {lv.n}</span></div>
          <p className="pn-big"><b className="mono">{xp}</b> XP</p>
          <div className="pn-xp" role="progressbar" aria-label="Progresso até o próximo nível" aria-valuemin={0} aria-valuemax={100} aria-valuenow={xpPct}><i style={{ width: `${xpPct}%` }}/></div>
          <p className="row-s">{lv.l < LEVELS.length ? `Faltam ${lv.max - xp} XP para ${LEVELS[lv.l].n}` : 'Nível máximo'}</p>
          {!solo && <p className="pn-xps"><span><i className="pn-sw pn-g" aria-hidden="true"/>{nm('g')} <b className="mono">{game.scores.g.xp}</b> XP</span><span><i className="pn-sw pn-s" aria-hidden="true"/>{nm('s')} <b className="mono">{game.scores.s.xp}</b> XP</span></p>}
        </section>
        <StreaksCard streaks={game.streaks} names={names} me={me}/>
      </div>
      <Achievements stats={game.stats} names={names} me={me}/>
      <TaskStreaksCard tasks={tasks} today={today}/>
    </div>
  )
}

/** Recomeçar a contar: hoje, outra data ou de novo desde o começo. Nada é apagado. */
function SinceSheet({ since, today, onClose, onSave }: { since: string | null, today: string, onClose: () => void, onSave: (v: string | null) => Promise<void> }) {
  const [d, setD] = useState(since || today)
  const [busy, setBusy] = useState(false)
  const run = async (v: string | null) => { setBusy(true); try { await onSave(v) } finally { setBusy(false) } }
  return (
    <Sheet size="sm" title="Data de início das métricas" onClose={onClose}>
      <p className="row-s" style={{ marginBottom: 14 }}>O Painel e as Conquistas (XP, nível, sequências e medalhas) passam a contar a partir desse dia, para a casa toda. <b>Nada é apagado</b>: dá para voltar a contar tudo quando quiser.</p>
      <div className="menu">
        <button className="btn btn-p" disabled={busy} onClick={() => run(today)}>Recomeçar hoje ({fmtDate(today)})</button>
        <div className="pn-since-f">
          <label className="onb-f"><span>Ou a partir de</span><input className="fi" type="date" max={today} value={d} onChange={e => setD(e.target.value)}/></label>
          <button className="btn btn-s" disabled={busy || !d || d > today} onClick={() => run(d)}>Usar esta data</button>
        </div>
        {since && <button className="btn btn-g" disabled={busy} onClick={() => run(null)}>Contar tudo de novo, desde o começo</button>}
      </div>
    </Sheet>
  )
}
