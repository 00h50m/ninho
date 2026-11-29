'use client'
// Avisa quando há uma versão nova do Ninho no ar: confere ao abrir, ao voltar para a tela, a cada
// 10 minutos e quando a internet volta. "Atualizar" pede a versão nova ao service worker e recarrega.
import { useCallback, useEffect, useRef, useState } from 'react'
import { APP_VERSION, CHECK_EVERY_MS, MIN_GAP_MS, isNewer } from '@/lib/versao'

/** A versão que está no ar agora (null sem internet ou se o servidor não respondeu). */
export async function versaoNoAr(): Promise<string | null> {
  try {
    const r = await fetch('/api/versao', { cache: 'no-store' })
    if (!r.ok) return null
    const j = await r.json()
    return typeof j?.version === 'string' && j.version ? j.version : null
  } catch { return null }
}

/** Pede a versão nova ao service worker e recarrega a página. */
export async function recarregarApp() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    await reg?.update()
  } catch { /* sem service worker: só recarrega */ }
  window.location.reload()
}

export function useNovaVersao() {
  const [nova, setNova] = useState(false)
  const last = useRef(0)
  const check = useCallback(async (force = false) => {
    if (!force && Date.now() - last.current < MIN_GAP_MS) return
    last.current = Date.now()
    const v = await versaoNoAr()
    if (isNewer(APP_VERSION, v)) setNova(true)
  }, [])
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return
    check(true)
    const t = setInterval(() => check(true), CHECK_EVERY_MS)
    const onVis = () => { if (document.visibilityState === 'visible') check() }
    const onOnline = () => check(true)
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('online', onOnline)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('online', onOnline) }
  }, [check])
  return { nova, atualizar: recarregarApp, dispensar: () => setNova(false) }
}
