// A linha da tarefa em Casa › Tarefas: o nome e uma linha curta "com que frequência · quem faz".
// O resto (peso, XP, checklist, observações, prioridade) fica no formulário da tarefa.
import { fmtDate, hhmm } from '@/lib/dates'
import { pausedOn, weekdaysLabel } from '@/lib/frequency'
import type { Task, Who } from '@/lib/types'

const first = (s?: string) => (s || '').trim().split(/\s+/)[0] || ''

/** Tira o emoji do começo ("🍳 Cozinha" → "Cozinha"). */
export const semEmoji = (s: string) => s.replace(/^[^A-Za-zÀ-ÿ0-9]+/, '').trim() || s

/** Com que frequência, em palavras: "Todo dia · 07:30", "Seg, Qua", "Toda semana", "12/12". */
export function freqText(t: Pick<Task, 'frequency' | 'scheduled_time' | 'weekdays' | 'due_date'>): string {
  const time = t.scheduled_time ? hhmm(t.scheduled_time) : ''
  const days = t.frequency !== 'monthly' && t.frequency !== 'once' ? weekdaysLabel(t.weekdays) : ''
  const base = t.frequency === 'once' ? (t.due_date ? fmtDate(t.due_date) : 'Uma vez')
    : (days && days[0].toUpperCase() + days.slice(1)) || ({ daily: 'Todo dia', weekly: 'Toda semana', biweekly: 'A cada 15 dias', monthly: 'Todo mês' } as Record<string, string>)[t.frequency] || ''
  return [base, time].filter(Boolean).join(' · ')
}

export type CasaMeta = { text: string, tone: 'help' | 'paused' | 'plain' }

/** Uma linha só. Pedido de ajuda e pausa vêm antes; senão, frequência e quem faz. */
export function casaMeta(t: Task, o: { today: string, names: Record<Who, string>, solo?: boolean }): CasaMeta {
  if (t.help_by) return { text: `${first(o.names[t.help_by])} pediu ajuda`, tone: 'help' }
  if (pausedOn(t, o.today)) return { text: `Pausada até ${fmtDate(t.paused_until!)}`, tone: 'paused' }
  const who = o.solo ? '' : t.assigned_to ? first(o.names[t.assigned_to as Who]) : 'revezando'
  return { text: [freqText(t), who].filter(Boolean).join(' · '), tone: 'plain' }
}
