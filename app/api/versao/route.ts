// A versão que está no ar (para o aviso "Nova versão disponível" no app). Pública, sem dados.
import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const fetchCache = 'force-no-store'

export async function GET() {
  return NextResponse.json({ version: process.env.NEXT_PUBLIC_APP_VERSION || '' }, { headers: { 'cache-control': 'no-store, max-age=0' } })
}
