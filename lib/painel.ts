// Painel da casa: números do período (semana ou mês) a partir das conclusões, compras e contas.
// Sem JSX e sem banco: recebe as linhas já carregadas (lib/services/painel.ts) e só conta.
import { addDays, monthStart, weekStartOf } from '@/lib/dates'
import type { Who } from '@/lib/types'

export type Periodo = 'semana' | 'mes'
export interface DoneRow { date: string, by: string | null, cat?: string | null }
export interface BuyRow { date: string, by: string | null, price: number | null }
export interface BillRow { date: string, paid: boolean }
export interface PainelInput { tasks: DoneRow[], dogs: DoneRow[], buys: BuyRow[], bills: BillRow[], events: number }

/** from–to: do início do período até hoje; end: o fim do período (para contas que ainda vão vencer). */
export interface Range { from: string, to: string, end: string, prevFrom: string, prevTo: string, label: string }

/** O período de hoje e o anterior, do mesmo tamanho até o mesmo ponto (para comparar justo). */
export function rangeOf(p: Periodo, today: string): Range {
  if (p === 'semana') {
    const from = weekStartOf(today), days = daysBetween(from, today)
    const prevFrom = addDays(from, -7)
    return { from, to: today, end: addDays(from, 6), prevFrom, prevTo: addDays(prevFrom, days), label: 'esta semana' }
  }
  const from = monthStart(today), days = daysBetween(from, today)
  const prevFrom = monthStart(addDays(from, -1))
  // mesmo dia do mês anterior (ou o último dia dele, se for mais curto)
  const prevEnd = addDays(from, -1)
  const prevTo = addDays(prevFrom, days) > prevEnd ? prevEnd : addDays(prevFrom, days)
  return { from, to: today, end: monthEnd(today), prevFrom, prevTo, label: 'este mês' }
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000)
}

const inR = (d: string, a: string, b: string) => d >= a && d <= b
const who = (b: string | null): Who | null => b === 'g' || b === 's' ? b : null

/** Variação em % contra o período anterior; null quando não dá para comparar (antes era 0). */
export function delta(now: number, prev: number): number | null {
  if (!prev) return null
  return Math.round((now - prev) / prev * 100)
}

export interface Kpi { k: 'tarefas' | 'caes' | 'compras' | 'agenda', label: string, value: number, prev: number, delta: number | null }

export function kpis(d: PainelInput, r: Range, o: { pets: boolean, since?: string | null }): Kpi[] {
  const n = (rows: { date: string }[], a: string, b: string) => rows.filter(x => inR(x.date, a, b)).length
  const cmp = comparable(r, o.since ?? null)
  const k = (key: Kpi['k'], label: string, rows: { date: string }[]): Kpi => {
    const value = n(rows, r.from, r.to), prev = cmp ? n(rows, r.prevFrom, r.prevTo) : 0
    return { k: key, label, value, prev, delta: cmp ? delta(value, prev) : null }
  }
  return [
    k('tarefas', 'tarefas feitas', d.tasks),
    ...(o.pets ? [k('caes', 'cuidados dos cães', d.dogs)] : []),
    k('compras', 'itens comprados', d.buys),
    { k: 'agenda', label: 'compromissos', value: d.events, prev: 0, delta: null },
  ]
}

export interface WeekBar { week: string, g: number, s: number, other: number, total: number }

/** Tarefas e cuidados dos cães feitos por semana, das `n` últimas semanas (a atual por último). */
export function weekly(d: PainelInput, today: string, n = 8): WeekBar[] {
  const cur = weekStartOf(today)
  const weeks = Array.from({ length: n }, (_, i) => addDays(cur, -7 * (n - 1 - i)))
  return weeks.map(w => {
    const end = addDays(w, 6), b: WeekBar = { week: w, g: 0, s: 0, other: 0, total: 0 }
    for (const x of [...d.tasks, ...d.dogs]) if (inR(x.date, w, end)) { const p = who(x.by); if (p) b[p]++; else b.other++; b.total++ }
    return b
  })
}

export interface Split { g: number, s: number, gPct: number, sPct: number, total: number }

/** Quem fez quanto no período (tarefas e cães). Sem ninguém identificado: total 0. */
export function split(d: PainelInput, r: Range): Split {
  let g = 0, s = 0
  for (const x of [...d.tasks, ...d.dogs]) if (inR(x.date, r.from, r.to)) { const p = who(x.by); if (p === 'g') g++; else if (p === 's') s++ }
  const total = g + s
  const gPct = total ? Math.round(g / total * 100) : 0
  return { g, s, gPct, sPct: total ? 100 - gPct : 0, total }
}

/** Tarefas feitas por cômodo no período, da maior para a menor. */
export function byRoom(d: PainelInput, r: Range): Array<{ cat: string, n: number }> {
  const m = new Map<string, number>()
  for (const x of d.tasks) if (inR(x.date, r.from, r.to)) { const c = x.cat || 'general'; m.set(c, (m.get(c) || 0) + 1) }
  return Array.from(m, ([cat, n]) => ({ cat, n })).sort((a, b) => b.n - a.n || a.cat.localeCompare(b.cat))
}

export interface Money { items: number, spent: number, priced: number }
/** Compras do período: itens e o total dos que têm preço. */
export function shopping(d: PainelInput, r: Range): Money {
  const rows = d.buys.filter(x => inR(x.date, r.from, r.to))
  const priced = rows.filter(x => x.price != null && x.price > 0)
  return { items: rows.length, spent: Math.round(priced.reduce((a, x) => a + Number(x.price), 0) * 100) / 100, priced: priced.length }
}

/** Contas (vencimentos) do período: pagas, em aberto e vencidas até hoje. */
export function bills(d: PainelInput, r: Range, today: string): { paid: number, open: number, late: number } {
  const rows = d.bills.filter(x => inR(x.date, r.from, r.end))
  return { paid: rows.filter(x => x.paid).length, open: rows.filter(x => !x.paid).length, late: rows.filter(x => !x.paid && x.date < today).length }
}

export function monthEnd(date: string): string {
  return addDays(monthStart(addDays(monthStart(date), 32)), -1)
}

/** Só o que aconteceu a partir da data de início das métricas (null = desde sempre). Nada é apagado. */
export function clip<T extends Pick<PainelInput, 'tasks' | 'dogs' | 'buys' | 'bills'>>(d: T, since: string | null): T {
  if (!since) return d
  const keep = <T extends { date: string }>(rows: T[]) => rows.filter(x => x.date >= since)
  return { ...d, tasks: keep(d.tasks), dogs: keep(d.dogs), buys: keep(d.buys), bills: keep(d.bills) }
}

/** A comparação com o período anterior só vale se ele começou depois da data de início. */
export const comparable = (r: Range, since: string | null) => !since || r.prevFrom >= since
