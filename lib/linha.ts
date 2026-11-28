// A linha da tarefa (F1): o nome e no máximo UMA informação, a mais importante agora. Puro, testado.
import { hhmm } from './dates'
import { isLate } from './today'
import type { HItem, Names } from './types'

export type MetaTone = 'late' | 'help' | 'plain' | 'ess' | 'done'
const DOW = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const first = (n: string) => (n || '').split(' ')[0]
const PERIOD: Record<string, string> = { weekly: 'até domingo', biweekly: 'nesta quinzena', monthly: 'até o fim do mês' }

/**
 * Ordem: concluída (quem fez) > pedido de ajuda > atrasada > horário > dia do plano > período >
 * essencial. Sem nada disso, sem linha (só o nome). Rotina dos cães leva o nome dos cães junto.
 */
export function metaOf(i: HItem, o: { nowHM: string, today: string, names: Names, me: 'g' | 's' | null, doneBy?: string }): { text: string, tone: MetaTone } | null {
  const t = i.task
  const pets = i.dog ? `🐾 ${i.dog.parts.map(p => p.dog.name).join(', ')}` : ''
  const join = (s: string) => pets ? `${pets} · ${s}` : s
  if (i.completed_today) return { text: o.doneBy ? `✓ ${o.doneBy}` : '✓ feita', tone: 'done' }
  if (t?.help_by) return { text: t.help_by === o.me ? '🙋 você pediu ajuda' : `🙋 ${first(o.names[t.help_by])} pediu ajuda`, tone: 'help' }
  const time = hhmm(i.scheduled_time)
  if (isLate(i, o.nowHM)) return { text: join(`atrasada · ${time}`), tone: 'late' }
  if (t?.frequency === 'once' && t.due_date && t.due_date < o.today) return { text: 'atrasada', tone: 'late' }
  if (time) return { text: join(t?.later ? `${time} · mais tarde` : time), tone: 'plain' }
  if (t?.planned_on && t.frequency !== 'daily') return { text: t.planned_on === o.today ? '📅 hoje' : `📅 ${DOW[new Date(t.planned_on + 'T12:00:00Z').getUTCDay()]}`, tone: 'plain' }
  if (PERIOD[i.frequency]) return { text: join(PERIOD[i.frequency]), tone: 'plain' }
  if (i.essential) return { text: '● essencial', tone: 'ess' }
  return pets ? { text: pets, tone: 'plain' } : null
}
