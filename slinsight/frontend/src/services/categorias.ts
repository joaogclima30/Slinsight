import { requisitarApi } from './api'
import { ErroApi } from './erros'
import { buscarCsrf } from './auth'

export type Categoria = {
    id: number
    nome: string
    descricao: string | null
    ativo: boolean
}

export class ErroCategorias extends ErroApi {
    constructor(mensagem: string, status: number) {
        super(mensagem, status)
        this.name = 'ErroCategorias'
    }
}

export async function listarCategorias(

    signal?: AbortSignal,
): Promise<Categoria[]> {
    const resposta = await requisitarApi('/api/categorias/listar', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
            Accept: 'application/json',
        },
        signal,
    })

    if (resposta.status === 401) {
        throw new ErroCategorias(
            'Sua sessão expirou. Entre novamente.',
            401,
        )
    }

    if (resposta.status === 403) {
        throw new ErroCategorias(
            'Você não tem permissão para consultar as categorias.',
            403,
        )
    }

    if (!resposta.ok) {
        throw new ErroCategorias(
            'Não foi possível carregar as categorias. Tente novamente.',
            resposta.status,
        )
    }

    const categorias: Categoria[] = await resposta.json()

    return categorias
        .sort(
            (primeira, segunda) =>
                primeira.nome.localeCompare(segunda.nome, 'pt-BR')
                || primeira.id - segunda.id,
        )
}

export async function listarCategoriasAtivas(signal?: AbortSignal): Promise<Categoria[]> {
    const categorias = await listarCategorias(signal)
    return categorias.filter((categoria) => categoria.ativo === true)
}

export async function buscarCategoriaPorId(
    id: number,
    signal?: AbortSignal,
): Promise<Categoria> {
    const resposta = await requisitarApi(`/api/categorias/${id}`, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
            Accept: 'application/json',
        },
        signal,
    })

    if (resposta.status === 401) {
        throw new ErroCategorias('Sua sessão expirou. Entre novamente.', 401)
    }

    if (!resposta.ok) {
        throw new ErroCategorias(
            'Não foi possível carregar a categoria da ocorrência.',
            resposta.status,
        )
    }

    return resposta.json()
}

type DadosCategoria = {
    nome: string
    descricao: string | null
}

export async function salvarCategoria(id: number | null, dados: DadosCategoria): Promise<Categoria> {
    const resposta = await enviarCategoria(
        id === null ? '/criar' : `/${id}`,
        id === null ? 'POST' : 'PUT',
        dados,
    )
    return resposta.json()
}

export async function ativarCategoria(id: number): Promise<Categoria> {
    const resposta = await enviarCategoria(`/${id}/ativar`, 'PATCH')
    return resposta.json()
}

export async function desativarCategoria(id: number): Promise<void> {
    await enviarCategoria(`/${id}`, 'DELETE')
}

async function enviarCategoria(
    caminho: string,
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    dados?: DadosCategoria,
): Promise<Response> {
    const csrf = await buscarCsrf()
    const resposta = await requisitarApi(`/api/categorias${caminho}`, {
        method,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            [csrf.headerName]: csrf.token,
        },
        body: dados ? JSON.stringify(dados) : undefined,
    })

    if (resposta.status === 401) {
        throw new ErroCategorias('Sua sessão expirou. Entre novamente.', 401)
    }

    if (resposta.status === 403) {
        throw new ErroCategorias('Você não tem permissão para gerenciar categorias.', 403)
    }

    if (!resposta.ok) {
        const problema: { detail?: string; campos?: Record<string, string> } | null =
            await resposta.json().catch(() => null)
        throw new ErroCategorias(
            Object.values(problema?.campos ?? {}).join(' ')
                || problema?.detail
                || 'Não foi possível salvar a alteração da categoria.',
            resposta.status,
        )
    }

    return resposta
}
