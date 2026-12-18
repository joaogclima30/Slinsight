import { requisitarApi } from './api'
import { ErroApi } from './erros'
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

export class ErroOcorrencias extends ErroApi {
    constructor(mensagem: string, status: number) {
        super(mensagem, status)
        this.name = 'ErroOcorrencias'
    }

    get categoriaInativa(): boolean {
        return this.status === 409 && this.message === 'A categoria está inativa'
    }
}

export type FiltrosMinhasOcorrencias = { busca: string; status: StatusOcorrencia | '' }

export async function listarMinhasOcorrencias(
    usuarioId: number,
    pagina = 0,
    signal?: AbortSignal,
    filtros: FiltrosMinhasOcorrencias = { busca: '', status: '' },
): Promise<Pagina<Ocorrencia>> {
    const parametros = new URLSearchParams({
        usuarioId: String(usuarioId),
        page: String(pagina),
        size: '10',
    })

    if (filtros.busca.trim()) parametros.set('busca', filtros.busca.trim())
    if (filtros.status) parametros.set('status', filtros.status)
    return consultarListaOcorrencias(parametros, 'suas ocorrências', signal)
}

export async function listarFilaOcorrencias(
    categoriaId: number | null,
    status: StatusOcorrencia | '',
    pagina = 0,
    signal?: AbortSignal,
): Promise<Pagina<Ocorrencia>> {
    const parametros = new URLSearchParams({ page: String(pagina), size: '10' })
    if (categoriaId !== null) parametros.set('categoriaId', String(categoriaId))
    if (status) parametros.set('status', status)

    return consultarListaOcorrencias(parametros, 'a fila de ocorrências', signal)
}

async function consultarListaOcorrencias(
    parametros: URLSearchParams,
    descricaoLista: string,
    signal?: AbortSignal,
): Promise<Pagina<Ocorrencia>> {

    const resposta = await requisitarApi(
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
            `Não foi possível carregar ${descricaoLista}. Tente novamente.`,
            resposta.status,
        )
    }

    return resposta.json()
}

export async function buscarOcorrenciaPorId(
    id: number,
    signal?: AbortSignal,
): Promise<Ocorrencia> {
    const resposta = await requisitarApi(`/api/ocorrencias/${id}`, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
            Accept: 'application/json',
        },
        signal,
    })

    if (resposta.status === 401) {
        throw new ErroOcorrencias('Sua sessão expirou. Entre novamente.', 401)
    }

    if (resposta.status === 403) {
        throw new ErroOcorrencias('Você não tem permissão para consultar esta ocorrência.', 403)
    }

    if (resposta.status === 404) {
        throw new ErroOcorrencias('Ocorrência não encontrada.', 404)
    }

    if (!resposta.ok) {
        throw new ErroOcorrencias(
            'Não foi possível carregar a ocorrência. Tente novamente.',
            resposta.status,
        )
    }

    return resposta.json()
}

export type HistoricoStatus = {
    id: number
    ocorrenciaId: number
    usuarioId: number
    statusAnterior: StatusOcorrencia | null
    statusNovo: StatusOcorrencia
    observacao: string | null
    alteradoEm: string
}

export async function listarHistoricoOcorrencia(
    ocorrenciaId: number,
    pagina = 0,
    signal?: AbortSignal,
): Promise<Pagina<HistoricoStatus>> {
    const resposta = await requisitarApi(
        `/api/ocorrencias/${ocorrenciaId}/historico?page=${pagina}&size=10`,
        {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' },
            signal,
        },
    )

    if (resposta.status === 401) {
        throw new ErroOcorrencias('Sua sessão expirou. Entre novamente.', 401)
    }

    if (!resposta.ok) {
        throw new ErroOcorrencias(
            'Não foi possível carregar o histórico da ocorrência.',
            resposta.status,
        )
    }

    return resposta.json()
}

export type AreaMapa = {
    latitudeMin: number
    latitudeMax: number
    longitudeMin: number
    longitudeMax: number
}

export type RegiaoOcorrencia = {
    regiaoId: string
    latitudeCentro: number
    longitudeCentro: number
    categoriaId: number
    categoriaNome: string
    status: StatusOcorrencia
    quantidade: number
}

export async function consultarMapaRegional(
    area: AreaMapa,
    signal?: AbortSignal,
): Promise<RegiaoOcorrencia[]> {
    const parametros = new URLSearchParams({
        latitudeMin: String(area.latitudeMin),
        latitudeMax: String(area.latitudeMax),
        longitudeMin: String(area.longitudeMin),
        longitudeMax: String(area.longitudeMax),
    })

    const resposta = await requisitarApi(`/api/ocorrencias/mapa?${parametros}`, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal,
    })

    if (resposta.status === 401) {
        throw new ErroOcorrencias('Sua sessão expirou. Entre novamente.', 401)
    }

    if (!resposta.ok) {
        throw new ErroOcorrencias(
            'Não foi possível carregar o mapa regional de ocorrências.',
            resposta.status,
        )
    }

    return resposta.json()
}

export type AutorOcorrencia = {
    id: number
    nome: string
    email: string
}

export async function buscarAutorOcorrencia(
    id: number,
    signal?: AbortSignal,
): Promise<AutorOcorrencia> {
    const resposta = await requisitarApi(`/api/usuarios/${id}`, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal,
    })

    if (resposta.status === 401) {
        throw new ErroOcorrencias('Sua sessão expirou. Entre novamente.', 401)
    }

    if (!resposta.ok) {
        throw new ErroOcorrencias('Não foi possível consultar o autor da ocorrência.', resposta.status)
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

export async function alterarStatusOcorrencia(
    id: number,
    status: StatusOcorrencia,
    observacao: string,
): Promise<Ocorrencia> {
    const csrf = await buscarCsrf()
    const resposta = await requisitarApi(`/api/ocorrencias/${id}/status`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            [csrf.headerName]: csrf.token,
        },
        body: JSON.stringify({ status, observacao: observacao.trim() || null }),
    })

    if (resposta.status === 401) {
        throw new ErroOcorrencias('Sua sessão expirou. Entre novamente.', 401)
    }

    if (resposta.status === 403) {
        throw new ErroOcorrencias('Você não tem permissão para alterar este status.', 403)
    }

    if (!resposta.ok) {
        const problema: ProblemaOcorrencia | null = await resposta.json().catch(() => null)
        const mensagens = Object.values(problema?.campos ?? {})
        throw new ErroOcorrencias(
            mensagens.join(' ') || problema?.detail || 'Não foi possível alterar o status da ocorrência.',
            resposta.status,
        )
    }

    return resposta.json()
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

    const resposta = await requisitarApi('/api/ocorrencias/criar', {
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

export type PontoOcorrencia = {
    ocorrenciaId: number
    latitude: number
    longitude: number
    cidade: string
    categoriaId: number
    categoriaNome: string
    status: StatusOcorrencia
    criadoEm: string
}

export async function consultarPontosAdministrativos(
    inicio: string,
    fim: string,
    signal?: AbortSignal,
): Promise<PontoOcorrencia[]> {
    const parametros = new URLSearchParams({ inicio, fim })
    const resposta = await requisitarApi(`/api/ocorrencias/administracao/pontos?${parametros}`, {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal,
    })

    if (resposta.status === 401) {
        throw new ErroOcorrencias('Sua sessão expirou. Entre novamente.', 401)
    }
    if (resposta.status === 403) {
        throw new ErroOcorrencias('Acesso restrito a administradores.', 403)
    }
    if (!resposta.ok) {
        const problema: { detail?: string } | null = await resposta.json().catch(() => null)
        throw new ErroOcorrencias(
            problema?.detail || 'Não foi possível consultar os indicadores. Tente novamente.',
            resposta.status,
        )
    }
    return resposta.json()
}
