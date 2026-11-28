import { describe, expect, it } from 'vitest'
import { simpleGroups } from '@/lib/today'
import { metaOf } from '@/lib/linha'
import type { HItem, Task } from '@/lib/types'

// Dados fictícios. 2026-11-30 é segunda-feira; agora são 10:00.
const TODAY = '2026-11-30', NOW = '10:00'
const names = { g: 'Ana Souza', s: 'Bia' }
const item = (id: string, o: Partial<HItem> = {}, t: Partial<Task> = {}): HItem => {
  const freq = o.frequency || 'daily'
  return { id, frequency: freq, scheduled_time: null, essential: false, category: 'general', completed_today: false, ...o, task: { id, title: id, frequency: freq, scheduled_time: o.scheduled_time ?? null, essential: !!o.essential, category: 'general', ...t } as Task }
}

describe('grupos da lista do dia', () => {
  const list = [
    item('atrasada', { scheduled_time: '08:00' }), item('logo', { scheduled_time: '11:30' }), item('tarde', { scheduled_time: '18:00' }),
    item('essencial sem hora', { essential: true }), item('qualquer hora'), item('semanal', { frequency: 'weekly' }),
    item('semanal do plano hoje', { frequency: 'weekly' }, { planned_on: TODAY }), item('mensal', { frequency: 'monthly' }),
  ]
  const g = simpleGroups(list, NOW, TODAY)
  const ids = (k: string) => g.find(x => x.k === k)!.items.map(i => i.id)
  it('Agora: atrasadas primeiro, as próximas 2 horas, essenciais sem hora e o plano de hoje', () => {
    expect(ids('agora')).toEqual(['atrasada', 'logo', 'essencial sem hora', 'semanal do plano hoje'])
  })
  it('Mais tarde hoje: o resto do dia', () => {
    expect(ids('hoje')).toEqual(['tarde', 'qualquer hora'])
  })
  it('Sem pressa: semana e mês', () => {
    expect(ids('periodo')).toEqual(['semanal', 'mensal'])
  })
  it('só os grupos que têm algo, nesta ordem', () => {
    expect(g.map(x => x.label)).toEqual(['Agora', 'Mais tarde hoje', 'Sem pressa · semana e mês'])
    expect(simpleGroups([item('tarde', { scheduled_time: '20:00' })], NOW, TODAY).map(x => x.k)).toEqual(['hoje'])
  })
})

describe('a linha da tarefa: uma informação só', () => {
  const o = { nowHM: NOW, today: TODAY, names, me: 'g' as const }
  it('atrasada ganha de tudo (menos ajuda)', () => {
    expect(metaOf(item('a', { scheduled_time: '08:00', essential: true }), o)).toEqual({ text: 'atrasada · 08:00', tone: 'late' })
  })
  it('pedido de ajuda vem antes', () => {
    expect(metaOf(item('a', { scheduled_time: '08:00' }, { help_by: 's' }), o)).toEqual({ text: '🙋 Bia pediu ajuda', tone: 'help' })
    expect(metaOf(item('a', {}, { help_by: 'g' }), o)!.text).toBe('🙋 você pediu ajuda')
  })
  it('horário, "mais tarde", plano, período e essencial', () => {
    expect(metaOf(item('a', { scheduled_time: '15:00' }), o)!.text).toBe('15:00')
    expect(metaOf(item('a', { scheduled_time: '15:00' }, { later: { id: 'l', date: TODAY, at: '15:00', orig: '09:00', by: 'g' } }), o)!.text).toBe('15:00 · mais tarde')
    expect(metaOf(item('a', { frequency: 'weekly' }, { planned_on: '2026-12-02' }), o)!.text).toBe('📅 qua')
    expect(metaOf(item('a', { frequency: 'weekly' }), o)!.text).toBe('até domingo')
    expect(metaOf(item('a', { essential: true }), o)).toEqual({ text: '● essencial', tone: 'ess' })
  })
  it('sem nada importante: só o nome', () => {
    expect(metaOf(item('a'), o)).toBeNull()
  })
  it('feita: quem fez', () => {
    expect(metaOf(item('a', { completed_today: true }), { ...o, doneBy: 'Bia' })).toEqual({ text: '✓ Bia', tone: 'done' })
  })
  it('rotina dos cães leva o nome dos cães', () => {
    const dog = { id: 'dog:k', frequency: 'daily', scheduled_time: '07:00', essential: false, category: 'dogs', completed_today: false, dog: { parts: [{ dog: { name: 'Bob' } }, { dog: { name: 'Mel' } }] } } as unknown as HItem
    expect(metaOf(dog, o)).toEqual({ text: '🐾 Bob, Mel · atrasada · 07:00', tone: 'late' })
  })
})
