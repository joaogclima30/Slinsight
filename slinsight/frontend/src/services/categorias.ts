export type Categoria = {
    id: number
    nome: string
    descricao: string | null
    ativo: boolean
}

export class ErroCategorias extends Error {
    readonly status: number

    constructor(mensagem: string, status: number) {
        super(mensagem)
        this.name = 'ErroCategorias'
        this.status = status
    }
}

export async function listarCategoriasAtivas(
    signal?: AbortSignal,
): Promise<Categoria[]> {
    const resposta = await fetch('/api/categorias/listar', {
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
        .filter((categoria) => categoria.ativo === true)
        .sort(
            (primeira, segunda) =>
                primeira.nome.localeCompare(segunda.nome, 'pt-BR')
                || primeira.id - segunda.id,
        )
}