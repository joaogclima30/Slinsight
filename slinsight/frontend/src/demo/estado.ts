import { criarDadosDemo } from './dados.ts'
import type { EstadoDemo } from './dados.ts'
import type { UsuarioAutenticado } from '../services/auth'

const CHAVE = 'slinsight:demonstracao:v1'
export const SOMENTE_DEMONSTRACAO = import.meta.env?.VITE_DEMO_ONLY === 'true'
let geracao = 0

function registro(valor: unknown): valor is Record<string, unknown> {
    return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function valido(valor: unknown): valor is EstadoDemo {
    if (!registro(valor) || valor.versao !== 1 || !(valor.usuarioId === null || Number.isInteger(valor.usuarioId))) return false
    const nomes = ['usuarios', 'categorias', 'localizacoes', 'ocorrencias', 'historico', 'idempotencias']
    if (!nomes.every((nome) => Array.isArray(valor[nome]) && valor[nome].every(registro))) return false
    const { usuarios, categorias, localizacoes, ocorrencias, historico, idempotencias } = valor as EstadoDemo
    const id = (item: { id: number }) => Number.isInteger(item.id) && item.id > 0
    const data = (texto: string) => typeof texto === 'string' && Number.isFinite(Date.parse(texto))
    return usuarios.some((item) => item.id === 101) && usuarios.some((item) => item.id === 102)
        && usuarios.every((item) => id(item) && typeof item.nome === 'string' && typeof item.email === 'string'
            && ['CIDADAO', 'ADMIN'].includes(item.perfil) && typeof item.ativo === 'boolean')
        && categorias.every((item) => id(item) && typeof item.nome === 'string' && typeof item.ativo === 'boolean')
        && localizacoes.every((item) => id(item) && typeof item.cidade === 'string' && typeof item.uf === 'string'
            && Number.isFinite(item.latitude) && Number.isFinite(item.longitude) && Number.isInteger(item.autorId))
        && ocorrencias.every((item) => id(item) && typeof item.titulo === 'string' && typeof item.descricao === 'string'
            && ['ABERTA', 'EM_ANALISE', 'EM_ANDAMENTO', 'RESOLVIDA', 'CANCELADA'].includes(item.status)
            && Number.isInteger(item.usuarioId) && Number.isInteger(item.categoriaId) && Number.isInteger(item.localizacaoId)
            && data(item.criadoEm) && data(item.atualizadoEm))
        && historico.every((item) => id(item) && data(item.alteradoEm) && Number.isInteger(item.ocorrenciaId))
        && idempotencias.every((item) => typeof item.chave === 'string' && typeof item.assinatura === 'string'
            && Number.isInteger(item.usuarioId) && Number.isInteger(item.ocorrenciaId))
}

function carregar(): EstadoDemo | null {
    if (typeof window === 'undefined') return null
    try {
        const salvo = window.sessionStorage.getItem(CHAVE)
        const valor: unknown = salvo ? JSON.parse(salvo) : null
        if (valido(valor)) return valor
        window.sessionStorage.removeItem(CHAVE)
    } catch { /* A demonstração também funciona quando o armazenamento está indisponível. */ }
    return null
}

let estado = carregar()
export function demonstracaoAtiva() { return estado !== null }
export function geracaoDemo() { return geracao }
export function obterEstadoDemo() { return estado }

export function salvarDemo() {
    if (typeof window === 'undefined') return
    try {
        if (estado) window.sessionStorage.setItem(CHAVE, JSON.stringify(estado))
        else window.sessionStorage.removeItem(CHAVE)
    } catch { /* Mantém os dados em memória nesta aba. */ }
}

export function usuarioAtualDemo(): UsuarioAutenticado | null {
    const atual = estado
    const usuario = atual?.usuarios.find((item) => item.id === atual.usuarioId)
    return usuario ? { id: usuario.id, nome: usuario.nome, email: usuario.email, perfil: usuario.perfil } : null
}

export function entrarDemonstracao(perfil: UsuarioAutenticado['perfil']): UsuarioAutenticado {
    estado ??= criarDadosDemo()
    estado.usuarioId = perfil === 'ADMIN' ? 102 : 101
    const usuario = estado.usuarios.find((item) => item.id === estado!.usuarioId)!
    // Os dois atores reservados voltam ao perfil escolhido explicitamente pelo visitante.
    usuario.perfil = perfil
    geracao++
    salvarDemo()
    return usuarioAtualDemo()!
}

export function reiniciarDemonstracao(perfil: UsuarioAutenticado['perfil']) {
    estado = criarDadosDemo()
    return entrarDemonstracao(perfil)
}

export function desconectarPerfilDemo() {
    if (estado) estado.usuarioId = null
    geracao++
    salvarDemo()
}

export function sairDemonstracao() {
    estado = null
    geracao++
    salvarDemo()
}
