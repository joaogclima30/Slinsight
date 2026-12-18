import { requisitarApi } from './api'
import { ErroApi } from './erros'
import { buscarCsrf } from './auth'
import type { UsuarioAutenticado } from './auth'

export type UsuarioAdministracao = UsuarioAutenticado & {
    ativo: boolean
}

export class ErroAdministracaoUsuario extends ErroApi {
    constructor(mensagem: string, status: number) {
        super(mensagem, status)
        this.name = 'ErroAdministracaoUsuario'
    }
}

export function buscarUsuarioParaAdministracao(email: string): Promise<UsuarioAdministracao> {
    return consultarAdministracao('/buscar', 'POST', { email: email.trim() })
}

export function promoverAdministrador(id: number): Promise<UsuarioAdministracao> {
    return consultarAdministracao(`/${id}/promover`, 'PATCH')
}

async function consultarAdministracao(
    caminho: string,
    method: 'POST' | 'PATCH',
    dados?: { email: string },
): Promise<UsuarioAdministracao> {
    const csrf = await buscarCsrf()
    const resposta = await requisitarApi(`/api/usuarios/administracao${caminho}`, {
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
        throw new ErroAdministracaoUsuario('Sua sessão expirou. Entre novamente.', 401)
    }

    if (resposta.status === 403) {
        throw new ErroAdministracaoUsuario('Acesso restrito a administradores.', 403)
    }

    if (!resposta.ok) {
        const problema: { detail?: string; campos?: Record<string, string> } | null =
            await resposta.json().catch(() => null)
        throw new ErroAdministracaoUsuario(
            Object.values(problema?.campos ?? {}).join(' ')
                || problema?.detail
                || 'Não foi possível concluir a operação.',
            resposta.status,
        )
    }

    return resposta.json()
}
