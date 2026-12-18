import { requisitarApi } from './api'
import { ErroApi } from './erros'
export type EnderecoEncontrado = {
    identificador: string
    endereco: string
    municipio: string
    latitude: number
    longitude: number
    numeroLocalizado: boolean
}

export class ErroBuscaEndereco extends ErroApi {
    constructor(mensagem: string, status: number) {
        super(mensagem, status)
        this.name = 'ErroBuscaEndereco'
    }
}

type ProblemaBuscaEndereco = {
    detail?: string
    campos?: Record<string, string>
}

export type EnderecoPorCep = {
    cep: string
    logradouro: string
    bairro: string
    municipio: string
    uf: string
}

export async function consultarCep(cep: string, signal?: AbortSignal): Promise<EnderecoPorCep> {
    return consultar(`/api/localizacoes/cep/${encodeURIComponent(cep)}`, signal)
}

export type EnderecoPesquisa = {
    cep: string
    logradouro: string
    numero: string
    bairro: string
    municipio: string
}

export async function buscarEnderecoDetalhado(
    endereco: EnderecoPesquisa,
    signal?: AbortSignal,
): Promise<EnderecoEncontrado[]> {
    const parametros = new URLSearchParams({
        cep: endereco.cep.replace(/\D/g, ''),
        logradouro: endereco.logradouro.trim(),
        numero: endereco.numero.trim(),
        bairro: endereco.bairro.trim(),
        municipio: endereco.municipio.trim(),
    })
    return consultar(`/api/localizacoes/buscar-endereco-detalhado?${parametros}`, signal)
}

export async function buscarEnderecos(
    texto: string,
    municipio: string,
    signal?: AbortSignal,
): Promise<EnderecoEncontrado[]> {
    const parametros = new URLSearchParams({
        texto: texto.trim(),
        municipio: municipio.trim(),
    })

    return consultar(`/api/localizacoes/buscar-endereco?${parametros}`, signal)
}

async function consultar<T>(url: string, signal?: AbortSignal): Promise<T> {
    const resposta = await requisitarApi(
        url,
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
        throw new ErroBuscaEndereco(
            'Sua sessão expirou. Entre novamente.',
            401,
        )
    }

    if (resposta.status === 403) {
        throw new ErroBuscaEndereco(
            'Você não tem permissão para buscar endereços.',
            403,
        )
    }

    if (resposta.status === 429) {
        throw new ErroBuscaEndereco(
            'Aguarde um instante antes de fazer outra busca.',
            429,
        )
    }

    if (!resposta.ok) {
        const problema: ProblemaBuscaEndereco | null =
            await resposta.json().catch(() => null)

        const mensagens = problema?.campos
            ? Object.values(problema.campos)
            : []

        const mensagem = mensagens.length > 0
            ? mensagens.join(' ')
            : problema?.detail
            ?? 'Não foi possível buscar endereços. Tente novamente.'

        throw new ErroBuscaEndereco(mensagem, resposta.status)
    }

    return resposta.json()
}
