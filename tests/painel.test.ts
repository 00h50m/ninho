import { describe, expect, it } from 'vitest'
import { bills, byRoom, clip, comparable, delta, kpis, monthEnd, rangeOf, shopping, split, weekly, type PainelInput } from '@/lib/painel'

// Dados fictícios. 2026-11-25 é quarta-feira.
const TODAY = '2026-11-25'
const D: PainelInput = {
  tasks: [
    { date: '2026-11-23', by: 'g', cat: 'kitchen' }, { date: '2026-11-24', by: 's', cat: 'kitchen' }, { date: '2026-11-25', by: 'g', cat: 'bathroom' },
    { date: '2026-11-17', by: 'g', cat: 'kitchen' }, { date: '2026-11-02', by: 's', cat: 'general' }, { date: '2026-10-20', by: 'g', cat: 'kitchen' },
  ],
  dogs: [{ date: '2026-11-25', by: 's' }, { date: '2026-11-24', by: null }],
  buys: [{ date: '2026-11-20', by: 'g', price: 10.5 }, { date: '2026-11-21', by: 's', price: null }, { date: '2026-10-21', by: 's', price: 4 }],
  bills: [{ date: '2026-11-10', paid: true }, { date: '2026-11-20', paid: false }, { date: '2026-11-30', paid: false }, { date: '2026-12-05', paid: false }],
  events: 3,
}

describe('período', () => {
  it('semana: de segunda até hoje, comparando com os mesmos dias da semana passada', () => {
    expect(rangeOf('semana', TODAY)).toEqual({ from: '2026-11-23', to: TODAY, end: '2026-11-29', prevFrom: '2026-11-16', prevTo: '2026-11-18', label: 'esta semana' })
  })
  it('mês: do dia 1 até hoje, contra o mesmo trecho do mês anterior', () => {
    expect(rangeOf('mes', TODAY)).toMatchObject({ from: '2026-11-01', end: '2026-11-30', prevFrom: '2026-10-01', prevTo: '2026-10-25' })
    // 31/03 contra fevereiro: para no último dia de fevereiro
    expect(rangeOf('mes', '2027-03-31')).toMatchObject({ prevFrom: '2027-02-01', prevTo: '2027-02-28' })
  })
  it('fim do mês', () => { expect(monthEnd('2026-02-10')).toBe('2026-02-28'); expect(monthEnd('2026-12-31')).toBe('2026-12-31') })
})

describe('números', () => {
  const r = rangeOf('semana', TODAY)
  it('variação: sem base para comparar, nada', () => {
    expect(delta(6, 4)).toBe(50); expect(delta(2, 4)).toBe(-50); expect(delta(3, 0)).toBeNull()
  })
  it('tarefas, cães, compras e compromissos', () => {
    const k = kpis(D, r, { pets: true })
    expect(k.map(x => [x.k, x.value, x.prev])).toEqual([['tarefas', 3, 1], ['caes', 2, 0], ['compras', 0, 0], ['agenda', 3, 0]])
    expect(k[0].delta).toBe(200)
    expect(kpis(D, r, { pets: false }).map(x => x.k)).toEqual(['tarefas', 'compras', 'agenda'])
  })
  it('por semana, a atual por último, dividida por pessoa', () => {
    const w = weekly(D, TODAY, 3)
    expect(w.map(x => x.week)).toEqual(['2026-11-09', '2026-11-16', '2026-11-23'])
    expect(w[2]).toEqual({ week: '2026-11-23', g: 2, s: 2, other: 1, total: 5 })
    expect(w[1].total).toBe(1)
  })
  it('divisão do período (quem não foi identificado não entra)', () => {
    expect(split(D, r)).toEqual({ g: 2, s: 2, gPct: 50, sPct: 50, total: 4 })
    expect(split({ ...D, tasks: [], dogs: [] }, r).total).toBe(0)
  })
  it('por cômodo, do maior para o menor', () => {
    expect(byRoom(D, rangeOf('mes', TODAY))).toEqual([{ cat: 'kitchen', n: 3 }, { cat: 'bathroom', n: 1 }, { cat: 'general', n: 1 }])
  })
  it('compras e contas do mês', () => {
    const m = rangeOf('mes', TODAY)
    expect(shopping(D, m)).toEqual({ items: 2, spent: 10.5, priced: 1 })
    expect(bills(D, m, TODAY)).toEqual({ paid: 1, open: 2, late: 1 })
  })
})

describe('data de início das métricas', () => {
  it('sem data, nada muda; com data, só conta dali em diante', () => {
    expect(clip(D, null)).toBe(D)
    const c = clip(D, '2026-11-24')
    expect(c.tasks.map(x => x.date)).toEqual(['2026-11-24', '2026-11-25'])
    expect(c.dogs.length).toBe(2)
    expect(c.buys.length).toBe(0)
    expect(c.bills.map(x => x.date)).toEqual(['2026-11-30', '2026-12-05'])
  })
  it('não compara com um período que começou antes da data', () => {
    const r = rangeOf('semana', TODAY)
    expect(comparable(r, null)).toBe(true)
    expect(comparable(r, '2026-11-16')).toBe(true)
    expect(comparable(r, '2026-11-20')).toBe(false)
    const k = kpis(clip(D, '2026-11-20'), r, { pets: true, since: '2026-11-20' })
    expect(k[0]).toMatchObject({ value: 3, prev: 0, delta: null })
  })
})
