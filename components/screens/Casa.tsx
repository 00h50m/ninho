'use client'
// Casa: tarefas, compras, comida (despensa e jantar) e mais (manutenção, agenda, faxinão, sugestões).
// O estado e as ações vêm de useNinhoApp (components/app/useNinhoApp.tsx).
import { SobrouCard } from '@/components/SobrouCard'
import { EmptyNino } from '@/components/ui/Empty'
import { CAT } from '@/lib/constants'
import { useState } from 'react'
import { casaMeta, semEmoji } from '@/lib/casaLinha'
import { Icon, type CasaView } from '@/components/shell/Shell'
import { fmtDate } from '@/lib/dates'
import { ShoppingTab } from '@/components/casa/ShoppingTab'
import { MaintenanceSection } from '@/components/casa/Maintenance'
import { shoppingCounts } from '@/lib/shopping'
import { toNinhoError } from '@/lib/errors'
import { AgendaView } from '@/components/casa/Agenda'
import { AgendaCelular } from '@/components/casa/AgendaCelular'
import { SuggestionsView } from '@/components/casa/Sugestoes'
import { PantryView } from '@/components/casa/Despensa'
import { DinnerView } from '@/components/casa/Jantar'
import * as cxApi from '@/lib/services/despensaJantar'
import { useSoon } from '@/lib/despensa'
import { dinnersFromPantry, shopsNow, splitByPantry } from '@/lib/jantar'
import { WeekPlanCard } from '@/components/inicio/PlanoSemana'
import * as mdApi from '@/lib/services/meudia'
import { CASA_GROUP, CASA_GROUP_LABEL, CASA_HOME, casaGroups, casaParent } from '@/lib/nav'
import { FaxinaoView } from '@/components/casa/Faxinao'
import { bills as agBills } from '@/lib/agenda'
import { firstName, byCat } from '@/components/AppModals'
import { RotinasPanel } from '@/components/screens/Rotinas'
import { routineOnDay } from '@/lib/rotinas'
import type { App } from '@/components/app/useNinhoApp'

export function CasaScreen({ a }: { a: App }) {
  const { modulos, approveWeekPlan, routines, addPack, addSuggestion, ag, archiveTasks, archived, assignTask, billPaid, casa, casaLast, casaOk, casaView, cx, deleteTask, dogCareAgenda, dogTasks, dogs, eventDone, filtered, fx, fxLive, go, goCasa, householdId, maintActions, md, me, names, onShoppingFinished, openModal, ownerOfTask, pauseUntil, periodOk, query, quickUpdate, requireMe, restoreTask, saveSobrou, setCasaView, setQuery, setTaskFilter, setToast, showError, showToast, taskFilter, tasks, toastTimer, today, usedCats } = a
  const [filtOpen,setFiltOpen]=useState(false)
  const solo=!!modulos.solo
  const routinesToday=routines.filter(r=>routineOnDay(r,today)).length
  const maintDue=casa.maint.filter(i=>i.next_due<=today).length
  const fxOn=fx.available&&modulos.ai
  const views:Array<[CasaView,string,number?]>=[['tarefas','Tarefas'],['rotinas','Rotinas',routinesToday],['compras','Compras',shoppingCounts(casa.shop).toBuy],
    ...(ag.available?[['agenda','Agenda',agBills(ag.events,today).overdue+ag.events.filter(e=>e.kind!=='vencimento'&&!e.done_at&&e.date<=today).length] as [CasaView,string,number]]:[]),
    ['mais','Mais'],['manutencao','Manutenção',maintDue],...(fxOn?[['faxinao','Faxinão',fx.list.filter(f=>f.status==='rascunho'||f.status==='andamento').length] as [CasaView,string,number]]:[]),
    ...(cx.ready?[['despensa','Despensa',useSoon(cx.pantry,today).length],['jantar','Jantar']] as [CasaView,string,number?][]:[]),['sugestoes','Sugestões']]
  // o número na aba só onde pede ação: itens para comprar, agenda vencida e manutenção vencida (as tarefas já estão no Início)
  const groups=casaGroups(views).map(x=>({...x,n:x.g==='tarefas'?0:x.g==='mais'?maintDue:x.n}))
  const cur=CASA_GROUP[casaView], parent=casaParent(casaView)
  const go2=(v:CasaView)=>{setCasaView(v);window.scrollTo({top:0})}
  const link=(v:CasaView,label:string,hint?:string)=><button key={v} className="casa-go clink" onClick={()=>go2(v)}><span>{label}</span>{hint&&<small>{hint}</small>}<Icon name="seta" size={14}/></button>
  const filters:[string,string][]=[['all','Todas'],['essential','Essenciais'],...(solo?[]:[['g',firstName(names.g)],['s',firstName(names.s)],['r','Revezando']] as [string,string][]),['notime','Sem horário'],...(casaOk?[['alta','Alta prioridade'],['help','Pedidos de ajuda']] as [string,string][]:[])]
  const filterLabel=filters.find(([k])=>k===taskFilter)?.[1]||(CAT[taskFilter]?semEmoji(CAT[taskFilter]):'')
  return (
    <div className="scr">
      <nav className="cnav" role="tablist" aria-label="Áreas da Casa">
        {groups.map(x=><button key={x.g} role="tab" aria-selected={cur===x.g} className={`subtab ${cur===x.g?'on':''}`} onClick={()=>go2(CASA_HOME[x.g])}>{x.label}{!!x.n&&<span className="subtab-n">{x.n}</span>}</button>)}
      </nav>
      {parent&&<button className="casa-back" onClick={()=>go2(parent)}>‹ {CASA_GROUP_LABEL[CASA_GROUP[casaView]]}</button>}
      {casaView==='despensa'?<PantryView ready={cx.ready} items={cx.pantry} history={casa.shopHistory} today={today} ideas={dinnersFromPantry(md.recipes,cx.pantry,today).length} onIdeas={()=>setCasaView('jantar')}
          onSave={x=>cxApi.savePantry(householdId,me,x).then(cx.reload).then(()=>showToast(x.id?'Item salvo':`🥫 ${x.name} na despensa`)).catch(e=>{showError(toNinhoError(e,'guardar na despensa'));throw e})}
          onRemove={it=>cxApi.removePantry(it.id).then(cx.reload).then(()=>showToast(`${it.name} saiu da despensa`)).catch(e=>{showError(toNinhoError(e,'tirar da despensa'));throw e})}
          onFinished={it=>cxApi.pantryToShopping(householdId,me,it).then(r=>{cx.reload();casa.reloadShopping();showToast(r.created?`🛒 ${it.name} na lista de compras`:`${it.name} já estava na lista`)}).catch(e=>{showError(toNinhoError(e,'mandar para compras'));throw e})}/>
      :casaView==='jantar'?<DinnerView ready={cx.ready} meals={cx.meals} recipes={md.recipes} pantry={cx.pantry} names={names} today={today}
          onSave={x=>cxApi.saveMeal(householdId,me,x).then(cx.reload).then(async()=>{
            // jantar desta semana: o que falta (e não está na despensa) vai sozinho para a lista
            const buy=x.toShop&&shopsNow(x.date,today)?splitByPantry(x.ingredients,cx.pantry,x.date).buy:[]
            if(!buy.length){showToast(`🍲 ${x.title} · ${fmtDate(x.date)}`);return}
            try{const r=await cxApi.addToShopping(householdId,me,buy);casa.reloadShopping()
              showToast(`🍲 ${x.title} · 🛒 ${r.created.length} na lista${r.had?` · ${r.had} já estava(m)`:''}`,r.created.length?()=>{setToast(null);cxApi.undoShopping(r.created).then(()=>{casa.reloadShopping();showToast('Tirado da lista')}).catch(e=>showError(toNinhoError(e,'desfazer')))}:undefined)}
            catch(e){showError(toNinhoError(e,'mandar para compras'))}
          }).catch(e=>{showError(toNinhoError(e,'planejar jantar'));throw e})}
          onDelete={m=>cxApi.deleteMeal(m.id).then(cx.reload).then(()=>showToast('Jantar tirado')).catch(e=>{showError(toNinhoError(e,'tirar jantar'));throw e})}
          onShopping={lines=>mdApi.menuToShopping(householdId,me,lines).then(r=>{casa.reloadShopping();showToast(`🛒 ${r.added} na lista de compras${r.had?` · ${r.had} já estava(m)`:''}`)}).catch(e=>{showError(toNinhoError(e,'mandar para compras'));throw e})}/>
      :casaView==='sugestoes'?<SuggestionsView taskTitles={tasks.map(t=>t.title)} petTitles={dogs.flatMap(d=>d.routines.map(r=>r.title))} hasDogs={dogs.length>0} archived={archived} names={names} onRestore={restoreTask} today={today} periodOk={periodOk} onAddPack={addPack}
          onAdd={addSuggestion} onCustomize={sg=>openModal('task',{title:sg.t,category:sg.cat,weight:sg.w,frequency:sg.f,essential:false,assigned_to:null,scheduled_time:null,active:true,id:null})}/>
      :casaView==='faxinao'?<FaxinaoView householdId={householdId} me={me} names={names} list={fx.list} available={fx.available} ready={fx.ready} reload={fx.reload} setList={fx.setList}
          onToast={m=>showToast(m)} onError={(e,c)=>showError(toNinhoError(e,c))}/>
      :casaView==='compras'?<><ShoppingTab links={cx.ready&&<div className="clinks">{link('despensa','Despensa',(()=>{const n=useSoon(cx.pantry,today).length;return n?`${n} para usar logo`:undefined})())}{link('jantar','Jantar')}</div>} householdId={householdId} me={me} names={names} items={casa.shop} stores={casa.shopStores} history={casa.shopHistory} state={casa.shopState} error={casa.shopError}
        setItems={casa.setShop} onReload={casa.reloadShopping} extras={casa.shopExtras} requireMe={requireMe} toast={(m,u)=>showToast(m,u)} fail={(e,r)=>showError(e,r)} onFinished={onShoppingFinished}/></>
      :casaView==='agenda'?<>{modulos.sobrou&&<SobrouCard householdId={householdId} today={today} link={ag.sobrouUrl} onGuide={()=>{go('ajustes');setTimeout(()=>document.getElementById('sobrou-guia')?.scrollIntoView({behavior:'smooth',block:'start'}),400)}}/>}<AgendaView available={ag.available} events={ag.events} maint={casa.maint} dogCare={dogCareAgenda} onOpenDogs={()=>go('caes')} today={today} names={names} sobrouOn={modulos.sobrou} sobrouUrl={ag.sobrouUrl}
        onNew={k=>openModal('event',{event:null,kind:k})} onEdit={e=>openModal('event',{event:e,kind:e.kind})} onDone={eventDone} onPaid={billPaid}
        onOpenMaint={()=>goCasa('manutencao')} onSaveSobrou={saveSobrou}
        footer={<AgendaCelular householdId={householdId} onToast={m=>showToast(m)} onError={m=>{setToast({kind:'err',msg:m});clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(null),6000)}}/>}/></>
      :casaView==='mais'?<>
        <div className="sh"><div><h2>Mais</h2></div></div>
        <div className="mlist">
          {([['manutencao','Manutenção','Revisões e trocas de tempos em tempos',maintDue],...(fxOn?[['faxinao','Faxinão','Uma faxina grande dividida em etapas',0]]:[]),['sugestoes','Sugestões de tarefas','Ideias prontas para a casa',0]] as [CasaView,string,string,number][]).map(([v,l,h,n])=>
            <button key={v} className="casa-go mrow" onClick={()=>go2(v)}><span className="mrow-t">{l}<small>{h}</small></span>{!!n&&<span className="subtab-n">{n}</span>}<Icon name="seta" size={16}/></button>)}
          <button className="mrow" onClick={()=>go('ajustes')}><span className="mrow-t">Ajustes<small>Pessoas, módulos, aparelhos e notificações</small></span><Icon name="seta" size={16}/></button>
        </div>
      </>
      :casaView==='rotinas'?<>
        <div className="sh"><div><h2>Rotinas</h2><p>Rotinas com passos: checklist, horário e rodízio (os hábitos ficam no Meu dia)</p></div></div>
        <RotinasPanel a={a}/>
      </>
      :casaView==='manutencao'?<>
        <div className="sh"><div><h2>Manutenção</h2><p>De tempos em tempos: casa, cães, carro e saúde</p></div></div>
        <MaintenanceSection items={casa.maint} log={casa.maintLog} today={today} names={names} state={casa.maintState} error={casa.maintError} actions={maintActions}
          onReload={()=>{casa.reloadMaintenance()}} onNew={()=>openModal('maint',null)} onEdit={it=>openModal('maint',it)} onTemplates={()=>openModal('mainttpl')}/>
      </>:<>
      <div className="sh">
        <div><h2>Tarefas</h2><p>{tasks.length} ativa{tasks.length!==1?'s':''}</p></div>
        <div className="sh-a"><button className="btn btn-p" onClick={()=>openModal('task',null)}>+ Nova tarefa</button></div>
      </div>
      <div className="clinks">{link('rotinas','Rotinas com passos',routinesToday?`${routinesToday} hoje`:undefined)}{link('sugestoes','Sugestões')}</div>
      <WeekPlanCard compact tasks={tasks} events={ag.events||[]} today={today} names={names} ownerOf={ownerOfTask} onApprove={approveWeekPlan}/>
      <div className="tsearch">
        <div className="search">
          <span className="search-ic"><Icon name="busca" size={18}/></span>
          <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar tarefa..." aria-label="Buscar tarefa"/>
          {query&&<button className="x" onClick={()=>setQuery('')} aria-label="Limpar busca">✕</button>}
        </div>
        <button className={`btn btn-g tfilt ${taskFilter!=='all'?'on':''}`} aria-expanded={filtOpen} onClick={()=>setFiltOpen(o=>!o)}>{taskFilter!=='all'?filterLabel:'Filtrar'}</button>
      </div>
      {filtOpen&&<div className="fbar">
        <div className="fchips" role="group" aria-label="Filtrar por pessoa ou situação">
          {filters.map(([k,v])=><button key={k} className={`fc ${taskFilter===k?'on':''}`} aria-pressed={taskFilter===k} onClick={()=>{setTaskFilter(k);setFiltOpen(false)}}>{v}</button>)}
        </div>
        {usedCats.length>1&&<div className="fchips" role="group" aria-label="Filtrar por cômodo">
          <span className="fchips-l">Cômodo</span>
          {usedCats.map(k=><button key={k} className={`fc ${taskFilter===k?'on':''}`} aria-pressed={taskFilter===k} onClick={()=>{setTaskFilter(taskFilter===k?'all':k);setFiltOpen(false)}}>{semEmoji(CAT[k]||k)}</button>)}
        </div>}
      </div>}
      {taskFilter!=='all'&&!filtOpen&&<div className="factive">Mostrando: {filterLabel}<button className="lnk" onClick={()=>setTaskFilter('all')}>Ver todas</button></div>}
      {dogTasks.length>0&&<div className="dupe">
        <span>{dogTasks.length} tarefa{dogTasks.length!==1?'s':''} de cães repete{dogTasks.length===1?'':'m'} as rotinas da aba Cães, por isso não aparece{dogTasks.length===1?'':'m'} no Início.</span>
        <button className="btn btn-pur" onClick={()=>archiveTasks(dogTasks)}>Arquivar</button>
      </div>}
      {tasks.length===0?(
        <div className="card empty"><EmptyNino icon="📋"/>Nenhuma tarefa cadastrada ainda<div><button className="btn btn-p" onClick={()=>goCasa('sugestoes')}>Começar com sugestões</button></div></div>
      ):filtered.length===0?(
        <div className="empty"><EmptyNino icon="🔍"/>Nada encontrado com esse filtro<div><button className="btn btn-g" onClick={()=>{setTaskFilter('all');setQuery('')}}>Limpar filtros</button></div></div>
      ):byCat(filtered).map(([cat,list])=>(
        <div key={cat} className="tgrp">
          <div className="cdiv">{semEmoji(CAT[cat]||cat)}<span className="n">{list.length}</span></div>
          <div className="tlist">
            {list.map(t=>{const m=casaMeta(t,{today,names,solo});return(
              <div key={t.id} className="tc tc2">
                <button className="tc-info" onClick={()=>openModal('task',t)} aria-label={`Editar ${t.title}`}>
                  <span className="tc-title">{t.essential&&<span className="ess-dot" title="Essencial" aria-label="essencial"/>}{t.title}</span>
                  <span className={`tc-sub tc-${m.tone}`}>{m.text}</span>
                </button>
                <button className="ib tr-more" onClick={()=>openModal('taskcat',t)} aria-label={`Opções de ${t.title}`}>⋯</button>
              </div>
            )})}
          </div>
        </div>
      ))}
      </>}
    </div>
  )
}
