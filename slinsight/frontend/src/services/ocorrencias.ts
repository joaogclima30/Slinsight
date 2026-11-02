import { buscarCsrf } from './auth'

export type StatusOcorrencia =
    | 'ABERTA'
    | 'EM_ANALISE'
    | 'EM_ANDAMENTO'
    | 'RESOLVIDA'
    | 'CANCELADA'

export type Ocorrencia = {
    id: number
    titulo: string
    descricao: string
    usuarioId: number
    categoriaId: number
    localizacaoId: number
    status: StatusOcorrencia
    criadoEm: string
    atualizadoEm: string
}

export type Pagina<T> = {
    content: T[]
    pagina: number
    tamanho: number
    totalElementos: number
    totalPaginas: number
    primeira: boolean
    ultima: boolean
}

export class ErroOcorrencias extends Error {
    readonly status: number

    constructor(mensagem: string, status: number) {
        super(mensagem)
        this.name = 'ErroOcorrencias'
        this.status = status
    }
}

export async function listarMinhasOcorrencias(
    usuarioId: number,
    pagina = 0,
    signal?: AbortSignal,
): Promise<Pagina<Ocorrencia>> {
    const parametros = new URLSearchParams({
        usuarioId: String(usuarioId),
        page: String(pagina),
        size: '10',
    })

    const resposta = await fetch(
        `/api/ocorrencias/listar?${parametros.toString()}`,
        {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: {
                Accept: 'application/json',
            },
            signal,
        },
    )

    if (resposta.status === 401) {
        throw new ErroOcorrencias(
            'Sua sessão expirou. Entre novamente.',
            401,
        )
    }

    if (resposta.status === 403) {
        throw new ErroOcorrencias(
            'Você não tem permissão para consultar estas ocorrências.',
            403,
        )
    }

    if (!resposta.ok) {
        throw new ErroOcorrencias(
            'Não foi possível carregar suas ocorrências. Tente novamente.',
            resposta.status,
        )
    }

    return resposta.json()
}

export type NovaOcorrencia = {
    titulo: string
    descricao: string
    categoriaId: number
    localizacaoId: number
}

type ProblemaOcorrencia = {
    detail?: string
    campos?: Record<string, string>
}

export async function criarOcorrencia(
    dados: NovaOcorrencia,
    chaveIdempotencia: string,
): Promise<Ocorrencia> {
    if (
        chaveIdempotencia.trim().length === 0
        || chaveIdempotencia.length > 100
    ) {
        throw new ErroOcorrencias(
            'Não foi possível identificar o envio. Abra um novo formulário.',
            400,
        )
    }

    const csrf = await buscarCsrf()

    const resposta = await fetch('/api/ocorrencias/criar', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': chaveIdempotencia,
            [csrf.headerName]: csrf.token,
        },
        body: JSON.stringify({
            titulo: dados.titulo.trim(),
            descricao: dados.descricao.trim(),
            categoriaId: dados.categoriaId,
            localizacaoId: dados.localizacaoId,
        }),
    })

    if (resposta.status === 401) {
        throw new ErroOcorrencias(
            'Sua sessão expirou. Entre novamente.',
            401,
        )
    }

    if (resposta.status === 403) {
        throw new ErroOcorrencias(
            'Não foi possível autorizar o envio. Confira sua sessão e a localização.',
            403,
        )
    }

    if (!resposta.ok) {
        const problema: ProblemaOcorrencia | null =
            await resposta.json().catch(() => null)

        const mensagens = problema?.campos
            ? Object.values(problema.campos)
            : []

        const mensagem = mensagens.length > 0
            ? mensagens.join(' ')
            : problema?.detail
            ?? 'Não foi possível registrar a ocorrência. Tente novamente.'

        throw new ErroOcorrencias(mensagem, resposta.status)
    }

    return resposta.json()
}