import { requisitarApi } from './api'
import { ErroApi } from './erros'

export type UsuarioAutenticado = {
    id: number
    nome: string
    email: string
    perfil: 'CIDADAO' | 'ADMIN'
}

type TokenCsrf = {
    token: string
    headerName: string
    parameterName: string
}

export async function buscarCsrf(): Promise<TokenCsrf> {
    const resposta = await requisitarApi('/api/csrf', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
            Accept: 'application/json',
        },
    })

    if (!resposta.ok) {
        throw new ErroApi(
            'Não foi possível preparar a conexão segura. Tente novamente.', resposta.status,
        )
    }

    return resposta.json()
}

export async function buscarUsuarioAtual():
    Promise<UsuarioAutenticado | null> {
    const resposta = await requisitarApi('/api/usuarios/me', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
            Accept: 'application/json',
        },
    })

    if (resposta.status === 401) {
        return null
    }

    if (resposta.status === 403) {
        throw new ErroApi('Sua conta não tem acesso à aplicação.', 403)
    }

    if (!resposta.ok) {
        throw new Error('Não foi possível consultar seu cadastro.')
    }

    return resposta.json()
}

export async function entrar(
    email: string,
    senha: string,
): Promise<UsuarioAutenticado> {
    const csrf = await buscarCsrf()

    const formulario = new URLSearchParams()
    formulario.set('email', email.trim())
    formulario.set('senha', senha)

    const resposta = await requisitarApi('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            [csrf.headerName]: csrf.token,
        },
        body: formulario,
    })

    if (resposta.status === 401) {
        throw new Error('E-mail ou senha inválidos, ou conta inativa.')
    }

    if (resposta.status === 403) {
        throw new Error(
            'Não foi possível validar a segurança do acesso. Tente novamente.',
        )
    }

    if (!resposta.ok) {
        throw new Error('Não foi possível entrar. Tente novamente.')
    }

    const usuario = await buscarUsuarioAtual()

    if (usuario === null) {
        throw new Error(
            'Não foi possível manter sua sessão. Tente entrar novamente.',
        )
    }

    return usuario
}

export async function sair(): Promise<void> {
    const csrf = await buscarCsrf()

    const resposta = await requisitarApi('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            [csrf.headerName]: csrf.token,
        },
    })

    if (!resposta.ok) {
        throw new Error('Não foi possível sair. Tente novamente.')
    }
}

export type CadastroUsuario = {
    nome: string
    email: string
    senha: string
}

type ProblemaCadastro = {
    detail?: string
    campos?: Record<string, string>
}

export async function cadastrarUsuario(
    dados: CadastroUsuario,
): Promise<void> {
    const csrf = await buscarCsrf()

    const resposta = await requisitarApi('/api/usuarios', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            [csrf.headerName]: csrf.token,
        },
        body: JSON.stringify({
            nome: dados.nome.trim(),
            email: dados.email.trim(),
            senha: dados.senha,
        }),
    })

    if (resposta.ok) {
        return
    }

    if (resposta.status === 409) {
        throw new Error('Já existe uma conta com esse e-mail.')
    }

    if (resposta.status === 403) {
        throw new Error(
            'Não foi possível validar a segurança do cadastro. Tente novamente.',
        )
    }

    if (resposta.status === 400) {
        const problema: ProblemaCadastro | null =
            await resposta.json().catch(() => null)

        const mensagens = problema?.campos
            ? Object.values(problema.campos)
            : []

        throw new Error(
            mensagens.length > 0
                ? mensagens.join(' ')
                : problema?.detail ?? 'Confira os dados do cadastro.',
        )
    }

    throw new Error(
        'Não foi possível criar sua conta. Tente novamente.',
    )
}
