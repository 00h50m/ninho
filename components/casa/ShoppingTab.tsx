'use client'
// Aba Compras: lista compartilhada ao vivo. Uma adiciona ou risca, a outra vê na hora.
import { EmptyNino } from '@/components/ui/Empty'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Names, Who } from '@/lib/types'
import type { NinhoError } from '@/lib/errors'
import { toNinhoError } from '@/lib/errors'
import * as casa from '@/lib/services/casa'
import { SHOP_CATS, STORES, STORE_LABEL, buyAgain, estimate, groupOpen, lastBuys, marketView, guessCategory, normalize, parseEntry, priceLabel, qtyLabel, shoppingCounts, storeCounts, storeOf, toPrice, type ShoppingItem } from '@/lib/shopping'
import { Sheet } from '@/components/ui/Sheet'

const first = (n: string) => (n || '').split(' ')[0]

export function ShoppingTab({ householdId, me, names, items: allItems, history, state, error, setItems, onReload, requireMe, toast, fail, onFinished, extras = false, stores = false, links }: {
  /** atalhos logo abaixo do título (Despensa, Jantar) */
  links?: React.ReactNode,
  householdId: string, me: Who | null, names: Names
  /** Migration 019: unidade, prioridade, quem compra, acabando, recorrência */
  extras?: boolean
  /** Migration 040: onde comprar e preço */
  stores?: boolean
  items: ShoppingItem[], history: ShoppingItem[], state: 'loading' | 'ready' | 'error', error: NinhoError | null
  setItems: (f: (l: ShoppingItem[]) => ShoppingItem[]) => void
  onReload: () => Promise<void>
  requireMe: () => Who | null
  toast: (msg: string, undo?: () => void) => void
  fail: (e: NinhoError, retry?: () => void) => void
  /** Compra finalizada: o app oferece marcar a tarefa de mercado. */
  onFinished: (count: number) => void
}) {
  const [text, setText] = useState('')
  const [cat, setCat] = useState<string | null>(null)
  const [busy, setBusy] = useState<Set<string>>(new Set())
  const [editing, setEditing] = useState<ShoppingItem | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const parsed = parseEntry(text)
  const guessed = parsed.title ? guessCategory(parsed.title) : 'outros'
  const chosenCat = cat ?? guessed
  const [market, setMarket] = useState(false)
  // filtro por lugar (040), lembrado neste aparelho
  const [where, setWhere] = useState('all')
  useEffect(() => { try { const v = localStorage.getItem('ninho.loja'); if (v) setWhere(v) } catch { /* sem storage */ } }, [])
  const pickWhere = (v: string) => { setWhere(v); try { localStorage.setItem('ninho.loja', v) } catch { /* sem storage */ } }
  const byStore = useMemo(() => stores ? storeCounts(allItems) : [], [stores, allItems])
  const filtering = stores && where !== 'all' && byStore.some(x => x.store === where)
  const items = useMemo(() => filtering ? allItems.filter(i => storeOf(i) === where) : allItems, [filtering, allItems, where])
  const last = useMemo(() => lastBuys(history), [history])
  const est = stores ? estimate(items, last) : null
  const [cartOpen, setCartOpen] = useState(false)
  // o modo mercado fica lembrado neste aparelho
  useEffect(() => { try { setMarket(localStorage.getItem('ninho.mercado') === '1') } catch { /* sem storage */ } }, [])
  function toggleMarket() {
    setMarket(m => { try { localStorage.setItem('ninho.mercado', m ? '0' : '1') } catch { /* sem storage */ } return !m })
  }
  // no mercado a tela não apaga (quando o aparelho deixa)
  useEffect(() => {
    if (!market) return
    let lock: any = null, gone = false
    const ask = async () => { try { if (document.visibilityState === 'visible') lock = await (navigator as any).wakeLock?.request('screen') } catch { /* não deixou */ } }
    const onVis = () => { if (!gone && document.visibilityState === 'visible') ask() }
    ask(); document.addEventListener('visibilitychange', onVis)
    return () => { gone = true; document.removeEventListener('visibilitychange', onVis); try { lock?.release() } catch { /* já solto */ } }
  }, [market])
  const groups = useMemo(() => groupOpen(items), [items])
  const mv = useMemo(() => marketView(items), [items])
  const again = useMemo(() => buyAgain(history, allItems), [history, allItems])
  const c = shoppingCounts(allItems)
  const cf = shoppingCounts(items)

  const mark = (id: string, on: boolean) => setBusy(s => { const n = new Set(s); on ? n.add(id) : n.delete(id); return n })

  async function add(title: string, qty: string | null, category: string) {
    const by = me ?? requireMe()
    if (!by) return
    const tmpId = 'tmp:' + Math.random().toString(36).slice(2)
    const exists = allItems.find(i => !i.done_at && i.title.trim().toLowerCase() === title.trim().toLowerCase())
    if (!exists) {
      setItems(l => [...l, { id: tmpId, household_id: householdId, title, qty, category, note: null, added_by: by, checked_at: null, checked_by: null, done_at: null, created_at: new Date().toISOString() }])
    }
    try {
      const r = await casa.addShoppingItem(householdId, title, qty, category, by)
      // lugar de sempre (o da última compra), quando não é o do corredor
      const lb = stores && r.created ? last.get(normalize(title)) : null
      if (lb?.store && lb.store !== storeOf({ store: null, category })) await casa.updateShoppingItem(r.id, { store: lb.store }).catch(() => {})
      if (!r.created) toast(r.reopened ? `${title} voltou para a lista` : `${title} já está na lista`)
      await onReload()
    } catch (e) {
      setItems(l => l.filter(i => i.id !== tmpId))
      fail(toNinhoError(e, 'adicionar item'), () => add(title, qty, category))
    }
  }

  function submit() {
    const p = parseEntry(text)
    if (!p.title) return
    add(p.title, p.qty, chosenCat)
    setText(''); setCat(null)
    inputRef.current?.focus()
  }

  async function toggle(it: ShoppingItem) {
    if (it.id.startsWith('tmp:') || busy.has(it.id)) return
    const by = me ?? requireMe()
    if (!by) return
    const on = !it.checked_at
    const before = { checked_at: it.checked_at, checked_by: it.checked_by }
    mark(it.id, true)
    setItems(l => l.map(x => x.id === it.id ? { ...x, checked_at: on ? new Date().toISOString() : null, checked_by: on ? by : null } : x))
    try { await casa.setShoppingChecked(it.id, by, on) }
    catch (e) {
      setItems(l => l.map(x => x.id === it.id ? { ...x, ...before } : x))
      fail(toNinhoError(e, 'riscar item'), () => toggle(it))
    } finally { mark(it.id, false) }
  }

  async function remove(it: ShoppingItem) {
    if (it.id.startsWith('tmp:')) return
    setItems(l => l.filter(x => x.id !== it.id))
    try {
      await casa.removeShoppingItem(it.id)
      toast(`${it.title} removido`, () => { add(it.title, it.qty, it.category) })
    } catch (e) {
      setItems(l => [...l, it])
      fail(toNinhoError(e, 'remover item'), () => remove(it))
    }
  }

  async function finish() {
    if (!c.checked) return
    if (!confirm(`Finalizar a compra? ${c.checked} ite${c.checked === 1 ? 'm riscado sai' : 'ns riscados saem'} da lista${c.toBuy ? ` e ${c.toBuy} continua${c.toBuy === 1 ? '' : 'm'} para a próxima` : ''}.`)) return
    const checked = allItems.filter(i => i.checked_at && !i.done_at)
    setItems(l => l.filter(i => !i.checked_at))
    try {
      const ids = await casa.finishShopping(householdId)
      toast(`Compra finalizada · ${ids.length} ite${ids.length === 1 ? 'm' : 'ns'}`, async () => {
        try { await casa.reopenShopping(ids); await onReload(); toast('Itens de volta na lista') }
        catch (e) { fail(toNinhoError(e, 'desfazer finalizar compra')) }
      })
      await onReload()
      onFinished(ids.length)
    } catch (e) {
      setItems(l => [...l, ...checked.filter(x => !l.some(y => y.id === x.id))])
      fail(toNinhoError(e, 'finalizar compra'), finish)
    }
  }

  async function saveEdit(it: ShoppingItem, patch: Partial<ShoppingItem>) {
    setItems(l => l.map(x => x.id === it.id ? { ...x, ...patch } : x))
    setEditing(null)
    try { await casa.updateShoppingItem(it.id, patch as any); await onReload() }
    catch (e) { setItems(l => l.map(x => x.id === it.id ? it : x)); fail(toNinhoError(e, 'atualizar item')) }
  }


  async function editQty(it: ShoppingItem) {
    if (extras) { setEditing(it); return }
    const v = prompt(`Quantidade de ${it.title}`, it.qty || '')
    if (v === null) return
    const qty = v.trim().slice(0, 30) || null
    setItems(l => l.map(x => x.id === it.id ? { ...x, qty } : x))
    try { await casa.updateShoppingItem(it.id, { qty }) }
    catch (e) { setItems(l => l.map(x => x.id === it.id ? { ...x, qty: it.qty } : x)); fail(toNinhoError(e, 'atualizar item')) }
  }

  return (
    <div className="narrow">
      <div className="sh">
        <div><h2>Compras</h2><p>{c.open === 0 ? 'Lista vazia' : `${c.toBuy} para comprar${c.checked ? ` · ${c.checked} no carrinho` : ''}`} · ao vivo entre vocês</p>
          {est && est.known > 0 && <p className="shop-est">≈ <b className="mono">{priceLabel(est.total)}</b>{filtering ? ` no ${STORE_LABEL[where].replace(/^\S+ /, '').toLowerCase()}` : ''} pela última compra{est.known < est.of ? ` (${est.known} de ${est.of} itens com preço)` : ''}</p>}</div>
        {c.open > 0 && <div className="sh-a"><button className={`btn ${market ? 'btn-p' : 'btn-s'}`} aria-pressed={market} onClick={toggleMarket}>{market ? '✓ Modo mercado' : 'Modo mercado'}</button></div>}
      </div>
      {links}

      {state === 'error' && <div className="card loaderr" role="alert">
        <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 6 }}>Não foi possível abrir a lista</div>
        <div style={{ fontSize: 13, color: 'var(--sub)', marginBottom: 14 }}>{error?.userMessage}</div>
        <button className="btn btn-p" onClick={() => onReload()}>Tentar novamente</button>
      </div>}

      {state !== 'error' && byStore.length > 1 && <div className="fchips shop-where" role="tablist" aria-label="Onde comprar">
        <button role="tab" aria-selected={!filtering} className={`fc ${!filtering ? 'on' : ''}`} onClick={() => pickWhere('all')}>Tudo · {c.toBuy}</button>
        {byStore.map(x => <button key={x.store} role="tab" aria-selected={filtering && where === x.store} className={`fc ${filtering && where === x.store ? 'on' : ''}`} onClick={() => pickWhere(x.store)}>{x.label} · {x.n}</button>)}
      </div>}

      {state !== 'error' && market && c.open > 0 && <MarketMode mv={mv} busy={busy} names={names} cartOpen={cartOpen} setCartOpen={setCartOpen} onToggle={toggle} onFinish={finish} onExit={toggleMarket}/>}

      {state !== 'error' && !(market && c.open > 0) && <>
        <div className="shop-add">
          <input ref={inputRef} className="fi" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit() }}
            placeholder="Adicionar item (ex.: 2 kg arroz)" aria-label="Adicionar item" maxLength={90} enterKeyHint="done"/>
          <select className="fi shop-cat" value={chosenCat} onChange={e => setCat(e.target.value)} aria-label="Categoria">
            {SHOP_CATS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="btn btn-p" onClick={submit} disabled={!parsed.title} aria-label="Adicionar">+</button>
        </div>
        {text && parsed.qty && <div className="shop-hint">Quantidade: <b>{parsed.qty}</b> · {parsed.title}</div>}

        {again.length > 0 && <div className="shop-again">
          <div className="slbl">Comprar de novo</div>
          <div className="fchips" style={{ marginBottom: 14 }}>
            {again.map(a => <button key={a.title} className="fc" onClick={() => add(a.title, null, a.category)} title={`${a.count}× nas últimas compras`}>+ {a.title}</button>)}
          </div>
        </div>}

        {state === 'loading' && items.length === 0 ? <div className="loadscr" role="status"><span className="spin" aria-hidden="true"/>Carregando a lista…</div>
        : groups.length === 0 ? <div className="card empty"><EmptyNino icon="🛒"/>{filtering && cf.open === 0 && c.open > 0 ? <>Nada para comprar aqui.</> : <>Nada na lista.<br/>Adicione acima ou toque em “Comprar de novo”.</>}</div>
        : <div className="card">
          {groups.map(g => (
            <div key={g.cat}>
              <div className="cdiv">{g.label}<span className="n">{g.items.length}</span></div>
              {g.items.map(it => (
                <div key={it.id} className={`tr shop-row ${it.checked_at ? 'done' : ''}`}>
                  <button className={`chk ${busy.has(it.id) ? 'busy' : ''}`} onClick={() => toggle(it)} disabled={busy.has(it.id) || it.id.startsWith('tmp:')}
                    aria-label={it.checked_at ? `Desmarcar ${it.title}` : `Riscar ${it.title}`}>✓</button>
                  <div className="trb" onClick={() => toggle(it)}>
                    <div className="trt">{it.title}</div>
                    <div className="trm">
                      {it.running_low && !it.checked_at && <span className="tag-low">⚠ acabando</span>}
                      {it.priority === 'alta' && !it.checked_at && <span className="tag-pri">↑ prioridade</span>}
                      {it.assigned_to && !it.checked_at && <span className="tag-by">🛒 {first(names[it.assigned_to])} compra</span>}
                      {it.recur_days && <span className="tag-r" title="Volta sozinho para a lista">↻ {it.recur_days} dias</span>}
                      {stores && !filtering && storeOf(it) !== 'mercado' && <span className="tag-by">{STORE_LABEL[storeOf(it)]}</span>}
                      {stores && (() => { const p = toPrice(it.price); const lb = last.get(normalize(it.title)); return p != null ? <span className="tag-by mono">{priceLabel(p)}</span> : lb?.price != null ? <span className="tag-by" title={`Última compra: ${lb.date.slice(8, 10)}/${lb.date.slice(5, 7)}`}>última {priceLabel(lb.price)}</span> : null })()}
                      {it.checked_at ? <span className="tag-by">✓ {it.checked_by ? first(names[it.checked_by]) : 'riscado'}</span>
                        : it.added_by && <span className="tag-by">pedido por {first(names[it.added_by])}</span>}
                    </div>
                  </div>
                  <button className="bdg bdg-n qb" onClick={() => editQty(it)} aria-label={extras ? `Editar ${it.title}` : `Quantidade de ${it.title}`}>{qtyLabel(it) || (extras ? '✎' : '+ qtd')}</button>
                  <button className="ib danger" onClick={() => remove(it)} aria-label={`Remover ${it.title}`}>✕</button>
                </div>
              ))}
            </div>
          ))}
        </div>}

        {c.checked > 0 && <button className="btn btn-p btn-w" style={{ marginTop: 14 }} onClick={finish}>✓ Finalizar compra ({c.checked} no carrinho)</button>}
        <div style={{ fontSize: 12, color: 'var(--sub)', marginTop: 12, textAlign: 'center' }}>
          Toque no item para riscar. “Finalizar compra” tira os riscados da lista e guarda para o “comprar de novo”.
        </div>
      </>}
      {editing && <ShopItemSheet item={editing} names={names} stores={stores} onClose={() => setEditing(null)} onSave={p => saveEdit(editing, p)} onRemove={() => { setEditing(null); remove(editing) }}/>}
    </div>
  )
}


/** Modo mercado: letras grandes, só o que falta (por corredor), barra de progresso e o carrinho no fim. */
function MarketMode({ mv, busy, names, cartOpen, setCartOpen, onToggle, onFinish, onExit }: {
  mv: ReturnType<typeof marketView>, busy: Set<string>, names: Names, cartOpen: boolean, setCartOpen: (f: (v: boolean) => boolean) => void
  onToggle: (it: ShoppingItem) => void, onFinish: () => void, onExit: () => void
}) {
  const pct = mv.total ? Math.round(mv.done / mv.total * 100) : 0
  return <div className="mk">
    <div className="mk-prog" aria-live="polite">
      <div className="mk-n"><b className="mono">{mv.done}</b> de <b className="mono">{mv.total}</b> no carrinho</div>
      <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso da compra"><div className="barf" style={{ width: `${pct}%`, background: 'var(--pri)' }}/></div>
    </div>
    {mv.groups.length === 0 ? <div className="card empty"><EmptyNino icon="🎉" mood="festa"/>Tudo no carrinho!</div>
      : <div className="card">{mv.groups.map(g => <div key={g.cat}>
        <div className="cdiv">{g.label}<span className="n">{g.items.length}</span></div>
        {g.items.map(it => <button key={it.id} className="mk-row" disabled={busy.has(it.id) || it.id.startsWith('tmp:')} onClick={() => onToggle(it)} aria-label={`Pôr ${it.title} no carrinho`}>
          <span className="mk-chk" aria-hidden="true"/>
          <span className="mk-t">{it.title}{it.running_low && <small className="tag-low">⚠ acabando</small>}{it.assigned_to && <small className="tag-by">🛒 {first(names[it.assigned_to])}</small>}</span>
          {qtyLabel(it) && <span className="mk-q mono">{qtyLabel(it)}</span>}
        </button>)}
      </div>)}</div>}
    {mv.cart.length > 0 && <div className="card mk-cart">
      <button className="mk-cart-h" aria-expanded={cartOpen} onClick={() => setCartOpen(v => !v)}>🛒 No carrinho ({mv.cart.length}) <span aria-hidden="true">{cartOpen ? '▴' : '▾'}</span></button>
      {cartOpen && mv.cart.map(it => <button key={it.id} className="mk-row done" disabled={busy.has(it.id)} onClick={() => onToggle(it)} aria-label={`Tirar ${it.title} do carrinho`}>
        <span className="mk-chk on" aria-hidden="true">✓</span><span className="mk-t">{it.title}</span>{qtyLabel(it) && <span className="mk-q mono">{qtyLabel(it)}</span>}
      </button>)}
    </div>}
    <div className="md-acts">
      {mv.done > 0 && <button className="btn btn-p" onClick={onFinish}>✓ Finalizar compra ({mv.done})</button>}
      <button className="btn btn-g" onClick={onExit}>Sair do modo mercado</button>
    </div>
    <p className="row-s" style={{ textAlign: 'center' }}>A tela fica acesa enquanto o modo mercado está ligado.</p>
  </div>
}

const UNITS = ['un', 'kg', 'g', 'L', 'ml', 'pct', 'cx', 'dz']

function ShopItemSheet({ item, names, stores, onClose, onSave, onRemove }: { item: ShoppingItem, names: Names, stores?: boolean, onClose: () => void, onSave: (p: Partial<ShoppingItem>) => void, onRemove: () => void }) {
  const [qty, setQty] = useState(item.qty || '')
  const [unit, setUnit] = useState(item.unit || '')
  const [category, setCategory] = useState(item.category)
  const [priority, setPriority] = useState<'alta' | 'normal'>(item.priority || 'normal')
  const [who, setWho] = useState<Who | null>(item.assigned_to || null)
  const [low, setLow] = useState(!!item.running_low)
  const [recur, setRecur] = useState(item.recur_days ? String(item.recur_days) : '')
  const [note, setNote] = useState(item.note || '')
  const [store, setStore] = useState(item.store || '')
  const [price, setPrice] = useState(toPrice(item.price) != null ? String(toPrice(item.price)).replace('.', ',') : '')
  return (
    <Sheet title={item.title} onClose={onClose} footer={<>
      <button className="btn btn-danger" onClick={onRemove}>Remover</button>
      <button className="btn btn-p" onClick={() => onSave({
        qty: qty.trim().slice(0, 30) || null, unit: unit.trim().slice(0, 15) || null, category, priority, assigned_to: who, running_low: low,
        recur_days: recur ? Math.min(365, Math.max(1, Number(recur) || 0)) || null : null, note: note.trim().slice(0, 200) || null,
        ...(stores ? { store: store || null, price: toPrice(price) } : {}),
      })}>Salvar</button>
    </>}>
      <div className="onb-row">
        <label className="onb-f"><span>Quantidade</span><input className="fi" value={qty} maxLength={30} onChange={e => setQty(e.target.value)} placeholder="2"/></label>
        <label className="onb-f"><span>Unidade</span><input className="fi" value={unit} maxLength={15} list="shop-units" onChange={e => setUnit(e.target.value)} placeholder="kg"/></label>
      </div>
      <datalist id="shop-units">{UNITS.map(u => <option key={u} value={u}/>)}</datalist>
      {stores && <div className="onb-row">
        <label className="onb-f"><span>Onde comprar</span>
          <select className="fi" value={store} onChange={e => setStore(e.target.value)}>
            <option value="">{STORE_LABEL[storeOf({ store: null, category: item.category })]} (pelo corredor)</option>
            {STORES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select></label>
        <label className="onb-f"><span>Preço pago (R$)</span><input className="fi" inputMode="decimal" value={price} maxLength={10} onChange={e => setPrice(e.target.value)} placeholder="12,90"/></label>
      </div>}
      <label className="onb-f"><span>Categoria (corredor)</span>
        <select className="fi" value={category} onChange={e => setCategory(e.target.value)}>{SHOP_CATS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="rt-toggle"><input type="checkbox" checked={low} onChange={e => setLow(e.target.checked)}/><span><b>⚠ Está acabando</b><small>Sobe para o topo do corredor</small></span></label>
      <label className="rt-toggle"><input type="checkbox" checked={priority === 'alta'} onChange={e => setPriority(e.target.checked ? 'alta' : 'normal')}/><span><b>↑ Prioridade</b><small>Não dá para esquecer</small></span></label>
      <div className="onb-q">Quem compra</div>
      <div className="onb-days wrap" role="radiogroup" aria-label="Quem compra">
        {([null, 'g', 's'] as const).map(w => <button key={String(w)} role="radio" aria-checked={who === w} className={`onb-day wide ${who === w ? 'on' : ''}`} onClick={() => setWho(w)}>{w ? first(names[w]) : 'Quem for'}</button>)}
      </div>
      <label className="onb-f" style={{ marginTop: 12 }}><span>Recorrência: volta para a lista depois de</span>
        <span className="sh-recur"><input className="fi" type="number" min={1} max={365} value={recur} onChange={e => setRecur(e.target.value)} placeholder="—"/> dias <small>(vazio = não volta)</small></span></label>
      <label className="onb-f"><span>Observação</span><input className="fi" value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder="Ex.: a marca de sempre"/></label>
    </Sheet>
  )
}
