// Nova versão do app: compara a versão deste aparelho com a que está no ar. Puro, testado.
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || ''

/** Há versão nova? Só quando as duas são conhecidas e diferentes. */
export const isNewer = (mine: string, live: string | null | undefined) => !!mine && !!live && live !== mine

/** De quanto em quanto tempo conferir (e não conferir de novo antes disso ao voltar para a tela). */
export const CHECK_EVERY_MS = 10 * 60 * 1000
export const MIN_GAP_MS = 60 * 1000
