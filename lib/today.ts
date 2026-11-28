// Montagem da tela Hoje: grupos por horário e rotinas dos cães agrupadas.
import type { Dog, DogItem, DogRoutine, Doable, HistEntry, HItem, Task, Who } from './types'
import { hhmm } from './dates'
import { dueToday, inPeriod, pausedOn } from './frequency'
import { buildSlots, dogKey, isFixed, ownerOf, turnBy, type Slots } from './rotation'
import { smartSplit, type Decision, type FixedLoad, type SplitMode, type SplitUnit } from './split'
import { DOG_ROUTINE_XP, xpForWeight } from './xp'
import { adjustOwner, type BusyWindow } from './busy'
import { scheduleOwner, type DogPlan } from './escala'

export const GROUPS: Array<[string, string]> = [['late', '⚠ Atrasadas'], ['morning', '🌅 Manhã'], ['afternoon', '☀️ Tarde'], ['night', '🌙 Noite'], ['any', 'Hoje, a qualquer hora'], ['weekly', 'Até o fim da semana'], ['biweekly', 'Até o fim da quinzena'], ['monthly', 'Até o fim do mês'], ['once', 'Pontuais']]

export function bucketOf(time: string): string {
  const h = Number(time.slice(0, 2))
  return h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'night'
}

/** Diária com horário que já passou e ainda não foi feita. */
export function isLate(x: Doable & { scheduled_time: string | null }, nowHM: string): boolean {
  return x.frequency === 'daily' && !!x.scheduled_time && !x.completed_today && hhmm(x.scheduled_time) < nowHM
}

export function byTime(a: { scheduled_time: string | null }, b: { scheduled_time: string | null }): number {
  return (hhmm(a.scheduled_time) || '99').localeCompare(hhmm(b.scheduled_time) || '99')
}

export function buildDogItems(dogs: Dog[], today: string, slots: Slots): DogItem[] {
  const m = new Map<string, DogItem>()
  dogs.forEach(dog => dog.routines.filter(r => dueToday(r, today)).forEach(r => {
    const key = dogKey(r)
    let it = m.get(key)
    if (!it) {
      it = { key, title: r.title, frequency: r.frequency, scheduled_time: r.scheduled_time, completed_today: true, owner: turnBy('dog:' + key, r.frequency, today, slots), parts: [] }
      m.set(key, it)
    }
    it.parts.push({ r, dog })
    if (!r.completed_today) it.completed_today = false
  }))
  return Array.from(m.values())
}

export function groupToday(list: HItem[], nowHM: string, today?: string) {
  const g: Record<string, HItem[]> = {}
  list.forEach(t => {
    let k: string
    if (today && t.task?.frequency === 'once' && t.task.due_date && t.task.due_date < today && !t.completed_today) k = 'late'
    else if (t.frequency === 'daily') k = !t.scheduled_time ? 'any' : isLate(t, nowHM) ? 'late' : bucketOf(hhmm(t.scheduled_time))
    // plano da semana: no dia planejado (ou depois), a tarefa sobe para "hoje, a qualquer hora"
    else if (today && t.task?.planned_on && t.task.planned_on <= today) k = 'any'
    else k = GROUPS.some(x => x[0] === t.frequency) ? t.frequency : 'any'
    ;(g[k] = g[k] || []).push(t)
  })
  return GROUPS.filter(([k]) => g[k]).map(([k, l]) => ({
    k, label: l,
    items: g[k].sort((a, b) => byTime(a, b) || Number(b.essential) - Number(a.essential) || a.category.localeCompare(b.category)),
  }))
}

/**
 * A conta da tela Hoje, usada pelo app e pela notificação da manhã:
 * · com cães cadastrados, tarefas da categoria Cães ficam fora (as rotinas as substituem);
 * · só o que é devido hoje (frequência);
 * · com foco (modo sobrevivência ou energia baixa), só essenciais — rotinas dos cães sempre aparecem;
 * · cada item tem dona: fixa, ou pela divisão da casa ('smart' = inteligente, 'rotation' = rodízio fixo).
 */
export function planToday(tasks: Task[], dogs: Dog[], today: string, opts: { focus?: boolean, split?: SplitMode, busy?: BusyWindow[], dogPlan?: DogPlan | null, solo?: boolean } = {}) {
  if (opts.solo) return soloPlan(planToday(tasks, dogs, today, { ...opts, solo: false }))
  const dogTasks = dogs.length ? tasks.filter(t => t.category === 'dogs') : []
  const homeTasks = dogs.length ? tasks.filter(t => t.category !== 'dogs') : tasks
  const slots = buildSlots(homeTasks, dogs)
  const dueList = homeTasks.filter(t => dueToday(t, today))
  const todayTasks = opts.focus ? dueList.filter(t => t.essential) : dueList

  // Divisão: decide a dona de cada item sem responsável fixa
  const decisions = new Map<string, Decision>()
  if (opts.split === 'smart') {
    // Fora do período (039) ou pausada (040) a tarefa não pesa na divisão
    const live = homeTasks.filter(t => inPeriod(t, today) && !pausedOn(t, today))
    const units: SplitUnit[] = live.filter(t => !isFixed(t)).map(t => ({
      id: t.id, frequency: t.frequency, time: hhmm(t.scheduled_time), title: t.title, weight: xpForWeight(t.weight), hist: t.hist || [],
    }))
    const groups = new Map<string, { r: DogRoutine, n: number, hist: HistEntry[] }>()
    dogs.forEach(d => d.routines.forEach(r => {
      const k = 'dog:' + dogKey(r)
      const g = groups.get(k) || { r, n: 0, hist: [] }
      g.n++
      g.hist = mergeHist(g.hist, r.hist || [])
      groups.set(k, g)
    }))
    groups.forEach((g, id) => units.push({ id, frequency: g.r.frequency, time: hhmm(g.r.scheduled_time), title: g.r.title, weight: g.n * DOG_ROUTINE_XP, hist: g.hist }))
    const fixed: FixedLoad[] = live.filter(isFixed).map(t => ({ frequency: t.frequency, who: t.assigned_to as Who, weight: xpForWeight(t.weight) }))
    const all = [
      ...homeTasks.map(t => ({ weight: xpForWeight(t.weight), hist: t.hist || [] })),
      ...dogs.flatMap(d => d.routines.map(r => ({ weight: DOG_ROUTINE_XP, hist: r.hist || [] }))),
    ]
    smartSplit(units, fixed, all, today, u => turnBy(u.id, u.frequency, today, slots)).forEach((d, id) => decisions.set(id, d))
  }
  const baseDog = (key: string, freq: string): Who => decisions.get('dog:' + key)?.who ?? turnBy('dog:' + key, freq, today, slots)
  const baseTask = (t: Task): Who => isFixed(t) ? t.assigned_to as Who : decisions.get(t.id)?.who ?? ownerOf(t, today, slots)
  // Compromissos do dia e "passar só hoje" (036): ajustam a dona só deste dia
  const windows = opts.busy || []
  const adj = new Map<string, ReturnType<typeof adjustOwner>>()
  const adjusted = (id: string, base: Who, fixed: boolean, time: string | null | undefined, handoff?: Task['handoff']) => {
    if (!adj.has(id)) adj.set(id, adjustOwner({ base, fixed, time, windows, handoff: handoff && handoff.date === today ? handoff : null }))
    return adj.get(id)!
  }
  const taskAdj = (t: Task) => adjusted(t.id, baseTask(t), isFixed(t), t.scheduled_time, t.handoff)
  // escala fixa dos cães (037): o turno com dona na escala vale como dona fixa (compromisso no horário só avisa)
  const esc = (time: string | null | undefined) => scheduleOwner(opts.dogPlan, today, time)
  const dogAdj = (key: string, freq: string, time: string | null | undefined) => { const e = freq === 'daily' ? esc(time) : null; return adjusted('dog:' + key, e ? e.who : baseDog(key, freq), !!e, time) }
  const dogTime = (key: string) => dogs.flatMap(d => d.routines).find(r => dogKey(r) === key)?.scheduled_time
  const dogOwner = (key: string, freq: string): Who => dogAdj(key, freq, dogTime(key)).who
  const ownerOfTask = (t: Task): Who => taskAdj(t).who
  const ownerOfRoutine = (r: DogRoutine): Who => dogOwner(dogKey(r), r.frequency)
  /** Compromisso que ainda bate com o horário do item (tarefa fixa, ou as duas ocupadas). */
  const conflictOf = (id: string): BusyWindow | null => {
    const t = homeTasks.find(x => x.id === id)
    if (t) return taskAdj(t).conflict
    if (id.startsWith('dog:')) { const k = id.slice(4); const r = dogs.flatMap(d => d.routines).find(x => dogKey(x) === k); return r ? dogAdj(k, r.frequency, r.scheduled_time).conflict : null }
    return null
  }
  /** Dona e motivo (para "por que é minha vez?"). */
  const whyOf = (id: string): Decision | undefined => {
    const t = homeTasks.find(x => x.id === id)
    const a = t ? taskAdj(t) : id.startsWith('dog:') ? (() => { const k = id.slice(4); const r = dogs.flatMap(d => d.routines).find(x => dogKey(x) === k); return r ? dogAdj(k, r.frequency, r.scheduled_time) : null })() : null
    if (a?.why) return { who: a.who, why: { kind: 'day', day: a.why } }
    if (!t && id.startsWith('dog:')) { const k = id.slice(4); const r = dogs.flatMap(d => d.routines).find(x => dogKey(x) === k); const e = r && r.frequency === 'daily' ? esc(r.scheduled_time) : null; if (e) return { who: e.who, why: { kind: 'escala', dow: e.dow, period: e.period } } }
    if (t && isFixed(t)) return { who: t.assigned_to as Who, why: { kind: 'fixed' } }
    if (decisions.has(id)) return decisions.get(id)
    if (t) return { who: ownerOf(t, today, slots), why: { kind: 'rotation' } }
    if (id.startsWith('dog:')) return { who: turnBy(id, 'daily', today, slots), why: { kind: 'rotation' } }
    return undefined
  }

  const dogItems = buildDogItems(dogs, today, slots).map(d => ({ ...d, owner: dogOwner(d.key, d.frequency) }))
  const items: HItem[] = [
    ...todayTasks.map(t => ({ id: t.id, frequency: t.frequency, scheduled_time: t.scheduled_time, completed_today: t.completed_today, essential: t.essential, category: t.category, task: t })),
    ...dogItems.map(d => ({ id: 'dog:' + d.key, frequency: d.frequency, scheduled_time: d.scheduled_time, completed_today: d.completed_today, essential: false, category: 'dogs', dog: d })),
  ]
  const ownerOfItem = (i: HItem): Who => i.task ? ownerOfTask(i.task) : i.dog!.owner
  return { slots, dogTasks, homeTasks, dueList, todayTasks, dogItems, items, ownerOfItem, ownerOfTask, ownerOfRoutine, whyOf, conflictOf, busy: windows, split: opts.split ?? 'rotation' }
}

/** Junta históricos de rotinas agrupadas (mesmo dia = uma entrada; vale quem tiver autoria). */
function mergeHist(a: HistEntry[], b: HistEntry[]): HistEntry[] {
  const m = new Map<string, Who | null>()
  for (const h of [...a, ...b]) if (!m.has(h.d) || (!m.get(h.d) && h.by)) m.set(h.d, h.by)
  return Array.from(m, ([d, by]) => ({ d, by })).sort((x, y) => y.d.localeCompare(x.d))
}

/**
 * Casa de 1 pessoa (047): tudo é dela (a primeira pessoa, "g"). Sem rodízio, divisão nem
 * compromisso da outra. Quando a segunda pessoa chega pelo convite, a casa deixa de ser solo.
 */
function soloPlan<P extends { dogItems: Array<{ owner: Who }> }>(p: P): P {
  const me = 'g' as Who
  return {
    ...p,
    dogItems: p.dogItems.map(d => ({ ...d, owner: me })),
    ownerOfItem: () => me, ownerOfTask: () => me, ownerOfRoutine: () => me,
    whyOf: () => ({ who: me, why: { kind: 'fixed' } }) as any,
    conflictOf: () => null,
  } as P
}

/**
 * Grupos simples da lista do dia (F1): "Agora" (atrasadas, as próximas 2 horas, essenciais sem
 * horário, pontuais vencidas e as do plano da semana para hoje), "Mais tarde hoje" (o resto do dia)
 * e "Sem pressa" (semana, quinzena e mês, ainda sem dia). Cada grupo do mais urgente ao menos.
 */
export function simpleGroups(list: HItem[], nowHM: string, today: string, soonMin = 120): Array<{ k: 'agora' | 'hoje' | 'periodo', label: string, items: HItem[] }> {
  const toMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m }
  const limit = toMin(nowHM) + soonMin
  const g: Record<'agora' | 'hoje' | 'periodo', HItem[]> = { agora: [], hoje: [], periodo: [] }
  for (const t of list) {
    const time = hhmm(t.scheduled_time)
    const overdueOnce = t.task?.frequency === 'once' && !!t.task.due_date && t.task.due_date < today
    const plannedToday = !!t.task?.planned_on && t.task.planned_on <= today
    if (t.frequency === 'daily' || t.frequency === 'once' || plannedToday) {
      if (overdueOnce || plannedToday || isLate(t, nowHM) || (time && toMin(time) <= limit) || (!time && t.essential)) g.agora.push(t)
      else g.hoje.push(t)
    } else g.periodo.push(t)
  }
  const ord = (a: HItem, b: HItem) => Number(isLate(b, nowHM)) - Number(isLate(a, nowHM)) || byTime(a, b) || Number(b.essential) - Number(a.essential)
  return ([['agora', 'Agora'], ['hoje', 'Mais tarde hoje'], ['periodo', 'Sem pressa · semana e mês']] as const)
    .filter(([k]) => g[k].length).map(([k, label]) => ({ k, label, items: g[k].sort(ord) }))
}
