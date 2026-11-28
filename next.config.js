/** @type {import('next').NextConfig} */
// A versão do app (para o aviso "Nova versão disponível"): o commit na Vercel; fora dela, a hora da montagem.
const version = (process.env.VERCEL_GIT_COMMIT_SHA || `local-${Date.now()}`).slice(0, 12)
const nextConfig = { env: { NEXT_PUBLIC_APP_VERSION: version } }
module.exports = nextConfig
