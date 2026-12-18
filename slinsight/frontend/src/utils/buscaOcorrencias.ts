// Mesma semântica da Specification: título parcial e protocolo exato, com caracteres literais.
export function correspondeBusca(titulo: string, id: number, busca: string): boolean {
    const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase()
    const termo = normalizar(busca.trim())
    if (!termo) return true
    const protocolo = /^#?[0-9]+$/.test(termo) ? BigInt(termo.replace(/^#/, '')) : null
    return normalizar(titulo).includes(termo) || (protocolo !== null && protocolo === BigInt(id))
}
