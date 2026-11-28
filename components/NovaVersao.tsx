'use client'
// Faixa "Nova versão do Ninho disponível · Atualizar" (no topo, acima de tudo).
import { useNovaVersao } from '@/hooks/useNovaVersao'

export function NovaVersao() {
  const { nova, atualizar, dispensar } = useNovaVersao()
  if (!nova) return null
  return (
    <div className="nv" role="status" aria-live="polite">
      <span>✨ Nova versão do Ninho disponível</span>
      <button className="nv-b" onClick={atualizar}>Atualizar</button>
      <button className="nv-x" onClick={dispensar} aria-label="Agora não">✕</button>
    </div>
  )
}
