import { buscarCsrf } from './auth'

export type NovaLocalizacao = {
    cidade: string
    uf: string
    latitude: number
    longitude: number
    logradouro?: string
    numero?: string
    complemento?: string
    bairro?: string
    cep?: string
}

export type LocalizacaoSalva = {
    id: number
    cidade: string
    uf: string
    latitude: number
    longitude: number
}

export class ErroLocalizacao extends Error {
    readonly status: number

    constructor(mensagem: string, status: number) {
        super(mensagem)
        this.name = 'ErroLocalizacao'
        this.status = status
    }
}

type ProblemaLocalizacao = {
    detail?: string
    campos?: Record<string, string>
}

export async function criarLocalizacao(
    dados: NovaLocalizacao,
): Promise<LocalizacaoSalva> {
    const csrf = await buscarCsrf()

    const resposta = await fetch('/api/localizacoes', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            [csrf.headerName]: csrf.token,
        },
        body: JSON.stringify(dados),
    })

    if (resposta.status === 401) {
        throw new ErroLocalizacao(
            'Sua sessão expirou. Entre novamente.',
            401,
        )
    }

    if (resposta.status === 403) {
        throw new ErroLocalizacao(
            'Não foi possível autorizar o cadastro da localização.',
            403,
        )
    }

    if (!resposta.ok) {
        const problema: ProblemaLocalizacao | null =
            await resposta.json().catch(() => null)

        const mensagens = problema?.campos
            ? Object.values(problema.campos)
            : []

        const mensagem = mensagens.length > 0
            ? mensagens.join(' ')
            : problema?.detail
            ?? 'Não foi possível salvar a localização. Tente novamente.'

        throw new ErroLocalizacao(mensagem, resposta.status)
    }

    return resposta.json()
}