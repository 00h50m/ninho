import { describe, expect, it } from 'vitest'
import { casaMeta, freqText, semEmoji } from '@/lib/casaLinha'
import { CASA_GROUP, CASA_HOME, casaParent } from '@/lib/nav'
import type { Task } from '@/lib/types'

// Dados fictícios.
const names = { g: 'Ana Souza', s: 'Bia' }
const T = (o: Partial<Task> = {}) => ({ id: 'x', title: 'x', frequency: 'daily', scheduled_time: null, assigned_to: null, weekdays: null, ...o }) as Task

describe('Casa num nível só de abas', () => {
  it('cada aba leva à tela principal do grupo', () => {
    expect(CASA_HOME).toEqual({ tarefas: 'tarefas', compras: 'compras', agenda: 'agenda', mais: 'mais' })
    expect(CASA_GROUP.mais).toBe('mais')
  })
  it('as outras telas voltam para a principal', () => {
    expect(casaParent('rotinas')).toBe('tarefas')
    expect(casaParent('jantar')).toBe('compras')
    expect(casaParent('despensa')).toBe('compras')
    expect(casaParent('manutencao')).toBe('mais')
    expect(casaParent('sugestoes')).toBe('mais')
    expect(casaParent('tarefas')).toBeNull()
    expect(casaParent('agenda')).toBeNull()
  })
})

describe('a linha da tarefa em Casa', () => {
  const o = { today: '2026-11-30', names }
  it('frequência em palavras', () => {
    expect(freqText(T({ scheduled_time: '07:30:00' }))).toBe('Todo dia · 07:30')
    expect(freqText(T({ frequency: 'weekly' }))).toBe('Toda semana')
    expect(freqText(T({ frequency: 'biweekly' }))).toBe('A cada 15 dias')
    expect(freqText(T({ frequency: 'monthly' }))).toBe('Todo mês')
    expect(freqText(T({ frequency: 'once', due_date: '2026-12-12' }))).toBe('12/12')
    expect(freqText(T({ weekdays: [1, 2, 3, 4, 5] }))).toBe('Dias úteis')
  })
  it('frequência e quem faz', () => {
    expect(casaMeta(T({ assigned_to: 'g' }), o)).toEqual({ text: 'Todo dia · Ana', tone: 'plain' })
    expect(casaMeta(T(), o).text).toBe('Todo dia · revezando')
    expect(casaMeta(T({ assigned_to: 'g' }), { ...o, solo: true }).text).toBe('Todo dia')
  })
  it('pedido de ajuda e pausa vêm antes', () => {
    expect(casaMeta(T({ help_by: 's' }), o)).toEqual({ text: 'Bia pediu ajuda', tone: 'help' })
    expect(casaMeta(T({ paused_until: '2026-12-10' }), o)).toEqual({ text: 'Pausada até 10/12', tone: 'paused' })
  })
  it('cômodo sem emoji', () => {
    expect(semEmoji('🍳 Cozinha')).toBe('Cozinha')
    expect(semEmoji('🛏 Quarto')).toBe('Quarto')
    expect(semEmoji('Geral')).toBe('Geral')
  })
})
