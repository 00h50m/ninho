'use client'
// Perfil › Sua conta: "Buscar atualização". Confere a versão no ar; se houver uma nova, atualiza na hora.
// Se já estiver na mais nova, diz isso e deixa recarregar mesmo assim.
import { useState } from 'react'
import { APP_VERSION, isNewer } from '@/lib/versao'
import { recarregarApp, versaoNoAr } from '@/hooks/useNovaVersao'

type St = 'idle' | 'busy' | 'nova' | 'ok' | 'off'

export function BuscarAtualizacao() {
  const [st, setSt] = useState<St>('idle')
  async function buscar() {
    setSt('busy')
    const v = await versaoNoAr()
    if (!v) { setSt('off'); return }
    if (isNewer(APP_VERSION, v)) { setSt('nova'); await recarregarApp(); return }
    setSt('ok')
  }
  const msg: Record<St, string> = {
    idle: '', busy: 'Procurando…', nova: 'Versão nova encontrada. Atualizando…',
    ok: 'Você já está na versão mais nova.', off: 'Sem conexão agora. Tente de novo daqui a pouco.',
  }
  return (
    <div className="upd">
      <div style={{ minWidth: 0 }}>
        <div className="row-t">Atualização do app</div>
        <div className="row-s" role="status" aria-live="polite">{msg[st] || `Versão ${APP_VERSION.replace(/^local-/, 'local ').slice(0, 12)}`}</div>
        {st === 'ok' && <button className="lnk-inline upd-r" onClick={() => recarregarApp()}>Recarregar mesmo assim</button>}
      </div>
      <button className="btn btn-g upd-b" disabled={st === 'busy' || st === 'nova'} onClick={buscar}>Buscar atualização</button>
    </div>
  )
}
