'use client'
// Início "só o essencial" (F1): a sua lista (Agora, Mais tarde hoje, Sem pressa, Feitas), a faixa da casa e avisos só quando importam.
// O estado e as ações vêm de useNinhoApp (components/app/useNinhoApp.tsx).
import { useState } from 'react'
import { setupSnoozed } from '@/lib/a11y'
import { addDays } from '@/lib/dates'
import { shoppingCounts } from '@/lib/shopping'
import { LAST_STEP } from '@/lib/onboarding'
import { turnBy } from '@/lib/rotation'
import { RoutineNowCard } from '@/components/inicio/RoutineNowCard'
import { type Routine } from '@/lib/rotinas'
import { cookLabel } from '@/lib/jantar'
import { FaxinaoHomeCard } from '@/components/casa/Faxinao'
import { agendaEntries } from '@/lib/agenda'
import { firstName } from '@/components/AppModals'
import { NewsCard } from '@/components/Guia'
import { WeekPlanCard, showPlanToday } from '@/components/inicio/PlanoSemana'
import { planWeek } from '@/lib/planoSemana'
import { DayDone } from '@/components/ui/Festa'
import type { App } from '@/components/app/useNinhoApp'

export function InicioScreen({ a }: { a: App }) {
  const { modulos, tasks, approveWeekPlan, ownerOfTask, hItems, ownerOfItem, toggleTask, toggleDogItem, isPending, fx, adjustForgot, ajusteNotNow, stuckTasks, a11y, accidents, account, actionBtn, activeCh, ag, allToday, autoDistribute, buyFood, care, casa, challenge, chaos, ci, countFor, cx, dateLabel, dayPct, dogDaily, dogDone, dogName, dogs, doneToday, en, fxLive, game, go, goCasa, goMd, healthSoon, hello, helpReq, hiddenCount, homeView, householdId, itemTitle, lv, maintActions, mascot, md, mdAdd, me, names, newBag, nos, nowHM, nowSum, onb, openModal, person, personCard, pickHomeView, pickPerson, plan, rn, rnRun, saveCheckin, setA11y, setDayOpen, setNosView, setOnb, setShowAllToday, setSprintOpen, setTab, settings, setup, showAllToday, showCard, showError, showToast, sp, streak, today, todayIndex, toggleSurvival, week, weekInfo, weekStart, xp, xpPct } = a
  // módulos da casa (046): Sobrou só na casa que tem; Cães só com pets
  const show=(k:string)=>showCard(k)&&(k!=='sobrou'||modulos.sobrou)&&(k!=='caes'||modulos.pets)
  const [focus,setFocus]=useState(false)
  // Início "só o essencial" (F1): a sua lista, uma faixa com a casa hoje e avisos só quando importam.
  // Nino, check-in, semana, prioridades e energia ficam em Nós › Semana; o resto em Casa e Meu dia.
  const myLeft=me?hItems.filter(i=>ownerOfItem(i)===me&&!i.completed_today).length:0
  const sc=shoppingCounts(casa.shop)
  const din=cx.ready?cx.meals.find(m=>m.date===today&&m.meal==='jantar'):null
  const nextEv=ag.available?agendaEntries(ag.events,[],today,1).filter(e=>!e.late)[0]:null
  const maintDue=casa.maint.filter(i=>i.next_due<=today)
  return (
    <div className="scr hoje">
      {me&&<DayDone count={countFor(me)} today={today} name={firstName(names[me])}/>}
      <header className="hj-h">
        <h1>{hello}{me?`, ${firstName(names[me])}`:''}</h1>
        <p>{dateLabel}{me?` · ${myLeft===0?'nada pendente para você':`${myLeft} para hoje`}`:''}</p>
      </header>
      {setup?.available&&!setup.completed&&!onb&&!setupSnoozed(a11y,today)&&<div className="setup-cta">
        <span aria-hidden="true" style={{fontSize:24}}>🪺</span>
        <div><b>Configurar o Ninho</b><small>{(setup.progress?.step||1)>1?`Você parou na etapa ${setup.progress!.step} de ${LAST_STEP}. As respostas estão guardadas.`:'Uns 3 minutos para ajustar rotinas, essenciais e a aparência.'}</small></div>
        <button className="btn btn-p" onClick={()=>setOnb('open')}>{(setup.progress?.step||1)>1?'Continuar':'Começar'}</button>
        <button className="lnk-inline" onClick={()=>{setA11y({setupSnooze:addDays(today,14)});showToast('Ok! O aviso volta em 2 semanas. Dá para configurar a qualquer hora em Ajustes.')}}>Agora não</button>
      </div>}

      {settings.survival?(
        <div className="banner surv">🛡 <span>Modo sobrevivência — {showAllToday?'mostrando todas as tarefas':`só essenciais${hiddenCount>0?` · ${hiddenCount} ocultas`:''}`}</span>
          <button className="lnk" onClick={()=>setShowAllToday(v=>!v)}>{showAllToday?'Só essenciais':'Mostrar todas'}</button>
          <button className="lnk" style={{marginLeft:0}} onClick={toggleSurvival}>Desativar</button>
        </div>
      ):settings.energy==='low'&&(
        <div className="banner low">🌧 <span>Semana de baixa energia — {showAllToday?'mostrando todas':`foco no essencial${hiddenCount>0?` · ${hiddenCount} ocultas`:''}`}</span>
          <button className="lnk" onClick={()=>setShowAllToday(v=>!v)}>{showAllToday?'Só essenciais':'Mostrar todas'}</button>
        </div>
      )}

      {helpReq.length>0&&<button className="banner help" onClick={()=>openModal('taskmenu',helpReq[0])}>🙋 <span>{firstName(names[helpReq[0].help_by!])} pediu ajuda: <b>{helpReq[0].title}</b>{helpReq.length>1?` e mais ${helpReq.length-1}`:''}</span></button>}
      <div className={`today ${modulos.solo?'solo':''}`}>
        {personCard('g')}
        {!modulos.solo&&personCard('s')}
      </div>
      {/* a lista vem sempre primeiro; os cartões maiores ficam depois dela */}
      {setup?.available&&show('rotina')&&!!rn.now&&<RoutineNowCard now={rn.now} next={rn.next} countToday={rn.today.length} names={names}
            turnOf={r=>turnBy('routine:'+r.id,'daily',today,plan.slots)} progress={r=>rnRun(r as Routine)} onOpen={()=>go('rotinas')} onSetup={()=>setOnb(setup.completed?'redo':'open')}/>}
      {fxLive&&<FaxinaoHomeCard f={fxLive} me={me} names={names} onOpen={()=>goCasa('faxinao')}/>}
      {showPlanToday(today,tasks.some(t=>(t.plans||[]).some(p=>p.week_start===planWeek(today).start)))&&<WeekPlanCard tasks={tasks} events={ag.events||[]} today={today} names={names} ownerOf={ownerOfTask} onApprove={approveWeekPlan}/>}
      <nav className="faixa" aria-label="A casa hoje">
        {show('compras')&&<button className="fx-t" onClick={()=>goCasa('compras')}><span className="fx-i" aria-hidden="true">🛒</span><b>{sc.toBuy||'Lista'}</b><small>{sc.toBuy?`ite${sc.toBuy===1?'m':'ns'} para comprar`:'vazia'}</small></button>}
        {show('jantar')&&cx.ready&&<button className="fx-t" onClick={()=>goCasa('jantar')}><span className="fx-i" aria-hidden="true">🍲</span><b>{din?din.title:'Jantar'}</b><small>{din?`com ${cookLabel(din.cook,names)}`:'planejar'}</small></button>}
        {show('agenda')&&ag.available&&<button className="fx-t" onClick={()=>goCasa('agenda')}><span className="fx-i" aria-hidden="true">📅</span><b>{nextEv?nextEv.title:'Agenda'}</b><small>{nextEv?`${nextEv.date===today?'hoje':'amanhã'}${nextEv.time?` ${nextEv.time}`:''}`:'livre hoje'}</small></button>}
        {show('caes')&&dogs.length>0&&<button className="fx-t" onClick={()=>go('caes')}><span className="fx-i" aria-hidden="true">🐾</span><b>{dogDone}/{dogDaily.length}</b><small>cães hoje</small></button>}
      </nav>
      {show('manutencao')&&maintDue.length>0&&<button className="hj-note" onClick={()=>goCasa('manutencao')}>🔧 {maintDue.length===1?maintDue[0].title:`${maintDue.length} manutenções`} · {maintDue.some(i=>i.next_due<today)?'passou da data':'é hoje'} <span aria-hidden="true">›</span></button>}
      <NewsCard compact onGuide={()=>{go('ajustes');setTimeout(()=>document.getElementById('aj-ajuda')?.scrollIntoView({behavior:'smooth',block:'start'}),400)}}/>
    </div>
  )
}
