// Áreas do app e telas. Sem JSX, para ser usado também em testes e no servidor.
// Seis áreas na barra: Início, Meu dia, Casa, Cães, Nós e Painel (os números da casa). As rotinas com passos ficam em Casa
// (Tarefas › Rotinas) e os hábitos no Meu dia. Ajustes fica no perfil e em Nós.

export type ModuleId = 'inicio' | 'eu' | 'rotinas' | 'casa' | 'caes' | 'nos' | 'painel'
export type ScreenId = ModuleId | 'ajustes'
export type CasaView = 'tarefas' | 'rotinas' | 'compras' | 'manutencao' | 'agenda' | 'faxinao' | 'despensa' | 'jantar' | 'sugestoes' | 'mais'

export const MODULES: Array<{ id: ModuleId, label: string, hint: string }> = [
  { id: 'inicio', label: 'Início', hint: 'O dia de hoje' },
  { id: 'eu', label: 'Meu dia', hint: 'Água, sono, comida e corpo' },
  { id: 'casa', label: 'Casa', hint: 'Tarefas, rotinas, compras e agenda' },
  { id: 'caes', label: 'Cães', hint: 'Os pets da casa' },
  { id: 'nos', label: 'Nós', hint: 'Semana, reunião e conquistas' },
  { id: 'painel', label: 'Painel', hint: 'Os números da casa' },
]

const joinNames = (n: string[]) => n.length <= 1 ? (n[0] || '') : n.length === 2 ? `${n[0]} e ${n[1]}` : `${n.slice(0, -1).join(', ')} e ${n[n.length - 1]}`
/** As abas da casa: sem pets, sem a aba Cães; o subtítulo dos Cães é o nome dos pets da casa. */
export function navModules(o: { pets: boolean, dogNames: string[] }): Array<{ id: ModuleId, label: string, hint: string }> {
  return MODULES.filter(m => m.id !== 'caes' || o.pets)
    .map(m => m.id === 'caes' ? { ...m, hint: o.dogNames.length ? joinNames(o.dogNames.slice(0, 3)) + (o.dogNames.length > 3 ? '…' : '') : 'Os pets da casa' } : m)
}

/** A área do menu que fica destacada em cada tela (Ajustes fica à parte: nenhuma aba acesa). */
export function moduleOf(screen: ScreenId): ModuleId | null {
  return screen === 'ajustes' ? null : screen === 'rotinas' ? 'casa' : screen
}

/** Abas da versão anterior → nova tela (links antigos, atalhos, preferências guardadas). */
export function legacyScreen(tab: string): { screen: ScreenId, casa?: CasaView } {
  switch (tab) {
    case 'today': return { screen: 'inicio' }
    case 'tasks': return { screen: 'casa', casa: 'tarefas' }
    case 'shop': return { screen: 'casa', casa: 'compras' }
    case 'week': return { screen: 'nos' }
    case 'pets': return { screen: 'caes' }
    // a aba Rotinas saiu da barra: as rotinas com passos estão em Casa › Tarefas › Rotinas
    case 'rotinas': return { screen: 'casa', casa: 'rotinas' }
    case 'settings': return { screen: 'ajustes' }
    default: return { screen: (MODULES.some(m => m.id === tab) || tab === 'ajustes') ? tab as ScreenId : 'inicio' }
  }
}

/** Partes do Meu dia (aparecem no menu lateral quando o Meu dia está aberto e na barra do topo). */
export type MdTab = 'hoje' | 'habitos' | 'comida' | 'treinos' | 'corpo' | 'ajustes'
export const MD_TABS: Array<{ id: MdTab, icon: string, label: string, short: string }> = [
  { id: 'hoje', icon: '☀️', label: 'Hoje', short: 'Hoje' },
  { id: 'habitos', icon: '✅', label: 'Hábitos', short: 'Hábitos' },
  { id: 'comida', icon: '🍽️', label: 'Alimentação', short: 'Comida' },
  { id: 'treinos', icon: '🏋️', label: 'Treinos', short: 'Treinos' },
  { id: 'corpo', icon: '📏', label: 'Evolução', short: 'Corpo' },
  { id: 'ajustes', icon: '⚙️', label: 'Metas e privacidade', short: 'Ajustes' },
]

/** Casa em 4 grupos, num nível só de abas: Tarefas (e rotinas) · Compras (lista, despensa, jantar) · Agenda · Mais (uma lista do resto).
 *  A aba leva sempre à tela principal do grupo; as outras telas abrem por um atalho nela e têm "‹ voltar". */
export type CasaGroup = 'tarefas' | 'compras' | 'agenda' | 'mais'
export const CASA_GROUP: Record<CasaView, CasaGroup> = {
  tarefas: 'tarefas', rotinas: 'tarefas', compras: 'compras', jantar: 'compras', despensa: 'compras', agenda: 'agenda', manutencao: 'mais', faxinao: 'mais', sugestoes: 'mais', mais: 'mais',
}
export const CASA_GROUP_LABEL: Record<CasaGroup, string> = { tarefas: 'Tarefas', compras: 'Compras', agenda: 'Agenda', mais: 'Mais' }

/** Grupos que têm alguma aba disponível, na ordem, com a soma dos números das abas. */
export function casaGroups(views: Array<[CasaView, string, number?]>): Array<{ g: CasaGroup, label: string, n: number, views: Array<[CasaView, string, number?]> }> {
  return (['tarefas', 'compras', 'agenda', 'mais'] as CasaGroup[])
    .map(g => { const vs = views.filter(([v]) => CASA_GROUP[v] === g); return { g, label: CASA_GROUP_LABEL[g], n: vs.reduce((a, [, , n]) => a + (n || 0), 0), views: vs } })
    .filter(x => x.views.length > 0)
}

/** A tela principal de cada grupo (onde a aba leva). */
export const CASA_HOME: Record<CasaGroup, CasaView> = { tarefas: 'tarefas', compras: 'compras', agenda: 'agenda', mais: 'mais' }
/** Telas que abrem a partir de outra: para onde o "‹" volta. */
export function casaParent(v: CasaView): CasaView | null {
  const home = CASA_HOME[CASA_GROUP[v]]
  return home === v ? null : home
}
