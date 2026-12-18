export class ErroApi extends Error {
    readonly status: number

    constructor(mensagem: string, status: number) {
        super(status === 401
            ? 'Sua sessão expirou. Entre novamente.'
            : status === 403
                ? 'Você não tem permissão para realizar esta operação.'
                : mensagem)
        this.name = 'ErroApi'
        this.status = status
    }
}

export function erroDeLeitura(falha: unknown): ErroApi {
    if (falha instanceof ErroApi) return falha
    return new ErroApi(
        falha instanceof TypeError
            ? 'Não foi possível conectar à API. Tente novamente.'
            : 'Não foi possível carregar os dados. Tente novamente.',
        0,
    )
}

export function podeRepetirLeitura(erro: Error): boolean {
    return !(erro instanceof ErroApi) || erro.status === 0 || erro.status === 429 || erro.status >= 500
}
