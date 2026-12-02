// Painel da casa: carrega as linhas de ~9 semanas (tarefas, cães, compras e agenda) para lib/painel.ts contar.
// Só leitura, pela RLS da casa (ninho_is_member). Tabela que ainda não existe vira lista vazia.
import { supabase } from '@/lib/supabase'
import { isMissingTable, logError, NinhoError } from '@/lib/errors'
import { addDays, monthStart, weekStartOf } from '@/lib/dates'
import type { BillRow, BuyRow, DoneRow } from '@/lib/painel'

export interface PainelRows { tasks: DoneRow[], dogs: DoneRow[], buys: BuyRow[], bills: BillRow[], events: string[] }

/** Primeiro dia necessário: 8 semanas de barras e o mês anterior inteiro (para comparar). */
export function painelSince(today: string): string {
  const w = addDays(weekStartOf(today), -7 * 8)
  const m = monthStart(addDays(monthStart(today), -1))
  return w < m ? w : m
}

const PAGE = 1000
// o servidor devolve no máximo 1000 linhas por vez: busca em páginas
async function all<T>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null, error: any }>, ctx: string, required: boolean): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; from < 20 * PAGE; from += PAGE) {
    const r = await q(from, from + PAGE - 1)
    if (r.error) {
      if (!required && isMissingTable(r.error)) return []
      logError(ctx, r.error); throw new NinhoError(r.error, ctx)
    }
    out.push(...(r.data || []))
    if (!r.data || r.data.length < PAGE) break
  }
  return out
}

export async function loadPainel(householdId: string, today: string, catOf: (taskId: string) => string | null): Promise<PainelRows> {
  const since = painelSince(today), until = addDays(monthStart(addDays(monthStart(today), 32)), -1)
  const [t, d, b, e] = await Promise.all([
    all<any>((a, z) => supabase.from('task_completions').select('task_id,date,completed_by').eq('household_id', householdId).gte('date', since).lte('date', today).order('date').range(a, z), 'carregar o painel (tarefas)', true),
    all<any>((a, z) => supabase.from('dog_completions').select('date,completed_by').eq('household_id', householdId).gte('date', since).lte('date', today).order('date').range(a, z), 'carregar o painel (cães)', false),
    all<any>((a, z) => supabase.from('shopping_items').select('done_at,checked_by,price').eq('household_id', householdId).gte('done_at', since).order('done_at').range(a, z), 'carregar o painel (compras)', false),
    all<any>((a, z) => supabase.from('house_events').select('date,kind,paid').eq('household_id', householdId).gte('date', since).lte('date', until).order('date').range(a, z), 'carregar o painel (agenda)', false),
  ])
  // o dia da compra no fuso da casa (São Paulo)
  const day = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(iso))
  return {
    tasks: t.map(x => ({ date: x.date, by: x.completed_by, cat: catOf(x.task_id) })),
    dogs: d.map(x => ({ date: x.date, by: x.completed_by })),
    buys: b.filter(x => x.done_at).map(x => ({ date: day(x.done_at), by: x.checked_by, price: x.price == null ? null : Number(x.price) })),
    bills: e.filter(x => x.kind === 'vencimento').map(x => ({ date: x.date, paid: !!x.paid })),
    events: e.filter(x => x.kind !== 'vencimento').map(x => x.date),
  }
}

// ── Data de início das métricas (migration 048) ─────────────────────────
export interface MetricsSince { available: boolean, since: string | null, by: 'g' | 's' | null, at: string | null }

/** A data de início da casa. Sem a migration 048, available = false (o resto do Painel funciona igual). */
export async function loadMetricsSince(householdId: string): Promise<MetricsSince> {
  const r = await supabase.from('households').select('metrics_since,metrics_since_by,metrics_since_at').eq('id', householdId).maybeSingle()
  if (r.error) {
    if (r.error.code !== '42703' && !isMissingTable(r.error)) logError('carregar a data de início', r.error)
    return { available: false, since: null, by: null, at: null }
  }
  const d: any = r.data || {}
  return { available: true, since: d.metrics_since || null, by: d.metrics_since_by === 'g' || d.metrics_since_by === 's' ? d.metrics_since_by : null, at: d.metrics_since_at || null }
}

/** Muda a data de início (null = voltar a contar desde sempre). Nada é apagado. */
export async function setMetricsSince(householdId: string, since: string | null, by: 'g' | 's' | null): Promise<void> {
  const r = await supabase.rpc('ninho_set_metrics_since', { p_household_id: householdId, p_date: since, p_by: by })
  if (r.error) { logError('mudar a data de início', r.error); throw new NinhoError(r.error, 'mudar a data de início') }
}
