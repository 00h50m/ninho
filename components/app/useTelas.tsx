'use client'
// O que as telas mostram: ações rápidas, linhas de item, linha do tempo por pessoa e filtros das tarefas.
// Parte do estado do app (ver components/app/useNinhoApp.tsx, que junta as partes na ordem).
import { useState } from 'react'
import { EmptyNino } from '@/components/ui/Empty'
import type { Dog, DogItem, DogRoutine, HItem, Task, Who } from '@/lib/types'
import { SwipeRow } from '@/components/ui/Swipe'
import { CAT, FPT } from '@/lib/constants'
import { type QuickAction } from '@/components/shell/Shell'
import { dogKey } from '@/lib/rotation'
import { hhmm } from '@/lib/dates'
import { doneInPeriod, lastLabel, pausedToday } from '@/lib/frequency'
import { whyLabel } from '@/lib/split'
import { isLate, simpleGroups } from '@/lib/today'
import { metaOf } from '@/lib/linha'
import { completedByLabel } from '@/lib/completions'
import { toNinhoError } from '@/lib/errors'
import { routineOnDay } from '@/lib/rotinas'
import { dosesToday, type Dose } from '@/lib/meudia'
import { buildTimeline } from '@/lib/timeline'
import { type EventKind } from '@/lib/agenda'
import { fmtClock, remainingMs } from '@/lib/sprint'
import { firstName } from '@/components/AppModals'
import type { AppCore } from './useAppCore'
import type { Dia } from './useDia'
import type { Tarefas } from './useTarefas'
import type { RotinasSprint } from './useRotinasSprint'
import type { CaesAcoes } from './useCaesAcoes'
import type { NosAcoes } from './useNosAcoes'
import type { CasaAcoes } from './useCasaAcoes'

export function useTelas(c:AppCore&Dia&Tarefas&RotinasSprint&CaesAcoes&NosAcoes&CasaAcoes){
  const {modulos,pickPerson,SKIP_LABEL,pauseTask,skipDogs,unskipDogs,ag,busy,completeDog,dogs,en,fx,fxLive,go,goCasa,goMd,hItems,homeTasks,homeView,isPending,md,mdAdd,me,names,nowHM,openModal,ownerOfItem,ownerOfRoutine,ownerOfTask,person,plan,query,rn,rnRun,routineTurn,routines,setAskOpen,setDayOpen,setShowDone,setSprintOpen,settings,showDone,showError,showToast,sp,swapTask,taskFilter,tasks,today,toggleDogItem,toggleSurvival,toggleTask,unpauseTask,xpOfItem}=c
  // grupos recolhidos da lista do dia ("Mais tarde hoje", "Sem pressa"), por pessoa
  const [openGrp,setOpenGrp]=useState<Record<string,boolean>>({})
  // ── AÇÕES RÁPIDAS (botão + no celular, "Ação rápida" no menu lateral) ──
  // módulos da casa (046): sem IA, sem os atalhos de IA; sem pets, sem o dos cães
  const AI_QA=new Set(['dia','pergunta','faxinao'])
  const quickActions:QuickAction[]=([
    {id:'task',group:'registrar' as const,icon:'tarefa',label:'Nova tarefa',sub:'Algo com começo e fim',run:()=>openModal('task',null)},
    ...(me?[{id:'dia',group:'organizar' as const,icon:'reuniao',label:'Planejar o dia com IA',sub:'Fale tudo; a IA põe em ordem',run:()=>setDayOpen(true)},{id:'pergunta',group:'organizar' as const,icon:'nos',label:'Perguntar ao Ninho',sub:'Mancha, limpeza, cachorras…',run:()=>setAskOpen(true)}]:[]),
    ...(fx.available?[{id:'faxinao',group:'organizar' as const,icon:'casa',label:fxLive?'Faxinão em andamento':'Faxinão com IA',sub:fxLive?'Ver o que é seu agora':'Fale tudo; a IA organiza a ordem',run:()=>goCasa('faxinao')}]:[]),
    {id:'shop',group:'registrar' as const,icon:'compra',label:'Adicionar compra',sub:'Na lista do mercado',run:()=>{goCasa('compras');setTimeout(()=>(document.querySelector('.shop-add input') as HTMLInputElement|null)?.focus(),250)}},
    ...(sp.available?[{id:'sprint',group:'organizar' as const,icon:'sprint',label:'Sprint do Ninho',sub:sp.active?`Em andamento · ${fmtClock(remainingMs(sp.active,sp.now))}`:'Mutirão de 10, 15 ou 25 min',run:()=>setSprintOpen(true)}]:[]),
    {id:'routine',group:'organizar' as const,icon:'rotinas',label:'Iniciar rotina',sub:rn.now?rn.now.title:rn.next?`Próxima: ${rn.next.title}`:'Ver as rotinas',run:()=>go('rotinas')},
    ...(md.available&&me?[
      {id:'comi',group:'registrar' as const,icon:'tarefa',label:'Comi',sub:'Próxima refeição do plano',run:()=>goMd('comida','comi')},
      {id:'refeicao',group:'registrar' as const,icon:'compra',label:'Registrar refeição',sub:'Escrevendo ou pela foto do prato',run:()=>goMd('comida','refeicao')},
      {id:'meudia',group:'registrar' as const,icon:'agua',label:'Meu dia',sub:'Água, sono, remédios e treino',run:()=>goMd('hoje')},
      {id:'peso',group:'registrar' as const,icon:'energia',label:'Peso e medidas',sub:'Ou ler a bioimpedância',run:()=>goMd('corpo','peso')},
      {id:'foto',group:'registrar' as const,icon:'eu',label:'Foto de evolução',sub:'Frente, lado ou costas',run:()=>goMd('corpo','foto')},
    ]:[]),
    {id:'dogs',group:'casa' as const,icon:'caes',label:'Cuidado dos cães',sub:'Comida, passeio, acidente',run:()=>go('caes')},
    {id:'checkin',group:'semana' as const,icon:'nos',label:'Check-in do dia',sub:'Humor e energia',run:()=>{go('inicio');setTimeout(()=>document.getElementById('checkin')?.scrollIntoView({behavior:'smooth',block:'center'}),250)}},
    ...(ag.available?[{id:'event',group:'casa' as const,icon:'reuniao',label:'Agenda da casa',sub:'Consulta, visita, entrega, vencimento',run:()=>{goCasa('agenda');openModal('event',{event:null,kind:'compromisso' as EventKind})}}]:[]),
    {id:'maint',group:'casa' as const,icon:'ferramenta',label:'Nova manutenção',sub:'Filtro, vacina, revisão…',run:()=>openModal('maint',null)},
    {id:'meeting',group:'semana' as const,icon:'reuniao',label:'Reunião semanal',sub:'15 minutos, sem cobranças',run:()=>openModal('meeting')},
    {id:'energy',group:'semana' as const,icon:'energia',label:'Energia da semana',sub:en.l,run:()=>openModal('energy')},
    {id:'survival',group:'semana' as const,icon:'escudo',label:settings.survival?'Sair do modo sobrevivência':'Modo sobrevivência',sub:settings.survival?'Ativo · só essenciais':'Só o essencial por um tempo',run:toggleSurvival},
  ] as QuickAction[]).filter(a=>(modulos.ai||!AI_QA.has(a.id))&&(modulos.pets||a.id!=='dogs'))
  // Rotinas que já existem (rotinas dos cães, agrupadas como em Início)
  const routineGroups=(()=>{
    const m=new Map<string,{title:string,time:string|null,frequency:string,dogs:string[],r:DogRoutine}>()
    dogs.forEach(d=>d.routines.forEach(r=>{const k=dogKey(r);const g=m.get(k)||{title:r.title,time:r.scheduled_time,frequency:r.frequency,dogs:[],r};g.dogs.push(d.name);m.set(k,g)}))
    return Array.from(m.values()).sort((a,b)=>(hhmm(a.time)||'99').localeCompare(hhmm(b.time)||'99'))
  })()
  // ── RENDER HELPERS ────────────────────────────────────
  /** Compromisso no horário (⚠) ou tarefa que veio da outra hoje (↪), pela Agenda. */
  const dayTag=(id:string)=>{
    const cf=plan.conflictOf(id),w=plan.whyOf(id)
    if(cf)return <span className="tag-cf" title="Compromisso no mesmo horário">⚠ {cf.title} {cf.start}–{cf.end}</span>
    if(w?.why.kind==='day')return <span className="tag-day" title={whyLabel(w,names,today)}>↪ hoje com {firstName(names[w.who])}</span>
    return null
  }
  // Linha da tarefa (F1): o nome e no máximo UMA informação; o resto fica no ⋯ e no deslizar
  const metaLine=(m:ReturnType<typeof metaOf>,extra:React.ReactNode)=>(extra||m)&&<div className="trm">{extra||<span className={`tm tm-${m!.tone}`}>{m!.text}</span>}</div>
  const taskRow=(t:Task,o:{actions?:boolean,next?:boolean}={})=>{
    const actions=o.actions!==false
    const busy=isPending('task:'+t.id)
    const hi:HItem={id:t.id,frequency:t.frequency,scheduled_time:t.scheduled_time,completed_today:t.completed_today,essential:t.essential,category:t.category,task:t}
    const m=metaOf(hi,{nowHM,today,names,me,doneBy:t.completed_today?completedByLabel(t.completed_by_today,names):undefined})
    const row=(
      <div className={`tr ${t.completed_today?'done':''}`}>
        <button className={`chk ${t.essential?'ess':''} ${busy?'busy':''}`} onClick={()=>toggleTask(t)} disabled={busy} aria-busy={busy} aria-label={t.completed_today?`Desmarcar ${t.title}`:`Concluir ${t.title}`}>✓</button>
        <div className="trb" onClick={()=>toggleTask(t)}>
          <div className="trt">{t.title}</div>
          {metaLine(m,!t.completed_today?dayTag(t.id):null)}
        </div>
        {actions&&<button className="ib tr-more" onClick={()=>openModal('taskmenu',t)} aria-label={`Opções de ${t.title}`}>⋯</button>}
      </div>
    )
    return actions?<SwipeRow key={t.id} onRight={()=>toggleTask(t)} onLeft={()=>openModal('taskmenu',t)} rightLabel={t.completed_today?'Desmarcar':'Concluir'} leftLabel="Opções" disabled={busy}>{row}</SwipeRow>:<div key={t.id}>{row}</div>
  }
  const dogItemRow=(it:DogItem,o:{next?:boolean}={})=>{
    const late=isLate(it,nowHM)
    const busy=it.parts.some(p=>isPending('dog:'+p.r.id))
    const by=Array.from(new Set(it.parts.filter(p=>p.r.completed_today).map(p=>completedByLabel(p.r.completed_by_today,names)))).join(' e ')
    const hi:HItem={id:'dog:'+it.key,frequency:it.frequency,scheduled_time:it.scheduled_time,completed_today:it.completed_today,essential:false,category:'dogs',dog:it}
    const m=metaOf(hi,{nowHM,today,names,me,doneBy:it.completed_today?by:undefined})
    const row=(
      <div className={`tr ${it.completed_today?'done':''}`}>
        <button className={`chk ${busy?'busy':''}`} disabled={busy} aria-busy={busy} onClick={()=>toggleDogItem(it)} aria-label={it.completed_today?`Desmarcar ${it.title}`:`Concluir ${it.title}`}>✓</button>
        <div className="trb" onClick={()=>toggleDogItem(it)}>
          <div className="trt">{it.title}</div>
          {metaLine(m,!it.completed_today?dayTag('dog:'+it.key):null)}
        </div>
        {late&&!it.completed_today&&<button className="ib tr-more nd-b" onClick={()=>skipDogs(it.parts.map(p=>p.r),it.title)} aria-label={`Não deu: ${it.title}`} title="Não deu hoje: sai da lista, sem XP">⤼</button>}
      </div>
    )
    return <SwipeRow key={'dog:'+it.key} onRight={()=>toggleDogItem(it)} onLeft={()=>{if(!it.completed_today)skipDogs(it.parts.map(p=>p.r),it.title)}} rightLabel={it.completed_today?'Desmarcar':'Concluir'} leftLabel="Não deu" disabled={busy}>{row}</SwipeRow>
  }
  const itemRow=(i:HItem,o:{actions?:boolean,next?:boolean}={})=>i.task?taskRow(i.task,o):dogItemRow(i.dog!,o)
  /** Linha do tempo de uma pessoa: tarefas e cães dela, agenda de hoje, rotinas com passos e (só para quem usa o aparelho) remédios. */
  const timelineOf=(who:Who,items:HItem[])=>buildTimeline({who,nowHM,items,
    events:ag.available?ag.events.filter(e=>e.date===today):[],
    routines:routines.filter(r=>routineOnDay(r,today)).filter(r=>r.assign_mode==='shared'||(r.assign_mode==='rotation'?routineTurn(r):r.assign_mode)===who)
      .map(r=>{const pr=rnRun(r)!;return{r,done:pr.complete,steps:pr.total?`${pr.done}/${pr.total} passos`:null}}),
    doses:md.available&&who===me?dosesToday(md.meds,md.logs,who,today,nowHM):[]})
  const toggleDose=(d:Dose)=>{if(!me)return;(d.taken?md.remove(d.taken):mdAdd(me,'remedio',null,{med_id:d.med.id,name:d.med.name,time:d.time})).then(()=>showToast(d.taken?'Desmarcado':`💊 ${d.med.name} tomado`)).catch(e=>showError(toNinhoError(e,'registrar remédio')))}
  const personCard=(who:Who)=>{
    const all=hItems.filter(i=>ownerOfItem(i)===who)
    const pend=all.filter(i=>!i.completed_today)
    const done=all.filter(i=>i.completed_today)
    const other:Who=who==='g'?'s':'g'
    const mine=me===who
    const groups=simpleGroups(pend,nowHM,today)
    const agora=groups.find(g=>g.k==='agora')
    return(
      <section key={who} id={mine?'minhas':undefined} className="card pcard" data-hide={person!==who?'1':'0'} aria-labelledby={`pc-${who}`}>
        <div className="ph2">
          <h2 id={`pc-${who}`}>{mine?'Sua lista':`Lista ${who==='g'?'da':'da'} ${firstName(names[who])}`}</h2>
          <span className="mono ph2-n">{done.length}/{all.length}</span>
          {!modulos.solo&&<button className="lnk-inline ph2-sw" onClick={()=>pickPerson(other)}>{other===me?'Ver a sua':`Ver a de ${firstName(names[other])}`} →</button>}
        </div>
        {all.length===0?(homeTasks.some(t=>ownerOfTask(t)===who)||dogs.length>0?(
          <div className="alldone">🎉 Nada para hoje<small>O que é do período já está em dia</small></div>
        ):(
          <div className="empty"><EmptyNino icon="📋"/>{who==='g'?'Nenhuma tarefa ainda':'Nenhuma tarefa atribuída'}
            <div><button className="btn btn-s" onClick={()=>goCasa('sugestoes')}>✦ Ver sugestões</button></div>
          </div>
        )):<>
          {pend.length===0&&<div className="alldone">🎉 Tudo feito por hoje!</div>}
          {pend.length>0&&!agora&&<div className="calm">Nada para agora. 🌿</div>}
          {agora&&<div className="grp-agora">{agora.items.map(i=>itemRow(i))}</div>}
          {groups.filter(g=>g.k!=='agora').map(g=>{const key=`${who}:${g.k}`,open=!!openGrp[key];return(
            <div key={g.k}>
              <button className="dtog" onClick={()=>setOpenGrp(p=>({...p,[key]:!p[key]}))} aria-expanded={open}>
                <span style={{width:12}}>{open?'▾':'▸'}</span>{g.label} ({g.items.length})
              </button>
              {open&&g.items.map(i=>itemRow(i))}
            </div>)})}
          {done.length>0&&<>
            <button className="dtog" onClick={()=>setShowDone(p=>({...p,[who]:!p[who]}))} aria-expanded={showDone[who]}>
              <span style={{width:12}}>{showDone[who]?'▾':'▸'}</span>Feitas ({done.length})
            </button>
            {showDone[who]&&done.map(i=>itemRow(i,{actions:false}))}
          </>}
          {(()=>{const paused=homeTasks.filter(t=>pausedToday(t,today)&&ownerOfTask(t)===who)
            // rotinas dos cães puladas hoje (as mesmas de vários cães viram uma linha)
            const dp=new Map<string,DogRoutine[]>();dogs.forEach(d=>d.routines.forEach(r=>{if(pausedToday(r,today)&&ownerOfRoutine(r)===who){const k=dogKey(r);dp.set(k,[...(dp.get(k)||[]),r])}}))
            const dogPaused=Array.from(dp.values())
            return (paused.length>0||dogPaused.length>0)&&<div className="paused">
            <div className="paused-h">⏸ Não deu ou para amanhã ({paused.length+dogPaused.length})</div>
            {paused.map(t=><div key={t.id} className="paused-r">
              <span className="paused-t">{t.title}</span>
              <span className="paused-k">{t.skip!.kind==='snooze'?'amanhã':t.frequency==='daily'?'não deu hoje':'pulada no período'}</span>
              <button className="lnk" disabled={isPending('task:'+t.id)} onClick={()=>unpauseTask(t)}>↺ Voltar</button>
            </div>)}
            {dogPaused.map(rs=><div key={'dog:'+rs[0].id} className="paused-r">
              <span className="paused-t">🐾 {rs[0].title}</span>
              <span className="paused-k">não deu hoje</span>
              <button className="lnk" disabled={rs.some(r=>isPending('dog:'+r.id))} onClick={()=>unskipDogs(rs)}>↺ Voltar</button>
            </div>)}
          </div>})()}
        </>}
      </section>
    )
  }
  const dogRow=(r:DogRoutine,o:{dogName?:string,dog?:Dog}={})=>{
    // "sat" = já feita neste período (ex.: banho semanal feito na segunda)
    const sat=!r.completed_today&&doneInPeriod(r,today)
    const late=isLate(r,nowHM)
    const busy=isPending('dog:'+r.id)
    return(
      <div key={r.id} className={`dr ${r.completed_today||sat?'done':''} ${sat?'sat':''}`}>
        <button className={`chk ${r.completed_today||sat?'ok':''} ${busy?'busy':''}`} disabled={sat||busy} aria-busy={busy} onClick={()=>completeDog(r)} aria-label={r.completed_today?`Desmarcar ${r.title}`:`Concluir ${r.title}`}>✓</button>
        <span className="dr-t" onClick={()=>!sat&&completeDog(r)}>{r.title}</span>
        {o.dogName&&<span className="dr-m">{o.dogName}</span>}
        {r.completed_today&&<span className="dr-m" title="Quem concluiu">{completedByLabel(r.completed_by_today,names)}</span>}
        {sat?<span className="dr-m">✓ {lastLabel(r.prev_done||null,today)}</span>
          :r.frequency!=='daily'&&<span className="bdg bdg-n">{FPT[r.frequency]||r.frequency}</span>}
        {r.scheduled_time&&<span className={`dr-m ${late?'late':''}`}>{hhmm(r.scheduled_time)}</span>}
        {!sat&&!r.completed_today&&(()=>{const w=ownerOfRoutine(r);return <span className={`mini av-${w}`} title={`Vez de ${firstName(names[w])}`}>{names[w].slice(0,1).toUpperCase()}</span>})()}
        {o.dog&&<button className="ib" onClick={()=>openModal('routine',{dog:o.dog,routine:r})} title="Editar rotina" aria-label={`Editar ${r.title}`}>✎</button>}
      </div>
    )
  }
  const actionBtn=(ic:string,t:string,s:string,onClick:()=>void,tint?:string)=>(
    <button className="act" onClick={onClick}>
      <span className="act-ic" style={tint?{background:tint}:undefined}>{ic}</span>
      <span style={{minWidth:0}}><div className="act-t">{t}</div><div className="act-s">{s}</div></span>
      <span className="chev">›</span>
    </button>
  )
  // ── TAREFAS: filtros ──────────────────────────────────
  const q=query.trim().toLowerCase()
  const filtered=tasks.filter(t=>{
    if(taskFilter==='essential'&&!t.essential)return false
    if(taskFilter==='alta'&&t.priority!=='alta')return false
    if(taskFilter==='help'&&!t.help_by)return false
    if(taskFilter==='g'&&t.assigned_to!=='g')return false
    if(taskFilter==='s'&&t.assigned_to!=='s')return false
    if(taskFilter==='r'&&t.assigned_to)return false
    if(taskFilter==='notime'&&t.scheduled_time)return false
    if(CAT[taskFilter]&&t.category!==taskFilter)return false
    if(q&&!t.title.toLowerCase().includes(q))return false
    return true
  })
  const usedCats=Object.keys(CAT).filter(k=>tasks.some(t=>t.category===k))

  return {
    actionBtn,dayTag,dogItemRow,dogRow,filtered,itemRow,personCard,q,quickActions,routineGroups,taskRow,timelineOf,
    toggleDose,usedCats,
  }
}

export type Telas = ReturnType<typeof useTelas>
