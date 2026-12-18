import TituloPagina from './TituloPagina'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { cadastrarUsuario } from '../services/auth'

type CadastroFormProps = {
    aoConcluir: (email: string) => void
    aoVoltar: () => void
}

export default function CadastroForm({
                                         aoConcluir,
                                         aoVoltar,
                                     }: CadastroFormProps) {
    const [enviando, setEnviando] = useState(false)
    const [erro, setErro] = useState('')
    const [erroConfirmacao, setErroConfirmacao] = useState(false)

    async function enviarCadastro(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault()

        if (enviando) return

        setErro('')
        setErroConfirmacao(false)

        const formulario = new FormData(evento.currentTarget)

        const nome = String(formulario.get('nome') ?? '').trim()
        const email = String(formulario.get('email') ?? '').trim()
        const senha = String(formulario.get('senha') ?? '')
        const confirmacao = String(formulario.get('confirmacao') ?? '')

        if (!nome) {
            setErro('Informe seu nome.')
            evento.currentTarget.querySelector<HTMLInputElement>('#cadastro-nome')?.focus()
            return
        }

        if (senha !== confirmacao) {
            setErro('As senhas não coincidem.')
            setErroConfirmacao(true)
            evento.currentTarget.querySelector<HTMLInputElement>('#cadastro-confirmacao')?.focus()
            return
        }

        setEnviando(true)

        try {
            await cadastrarUsuario({ nome, email, senha })
            aoConcluir(email)
        } catch (falha: unknown) {
            if (falha instanceof TypeError) {
                setErro('Não foi possível conectar à API. Tente novamente.')
            } else {
                setErro(
                    falha instanceof Error
                        ? falha.message
                        : 'Não foi possível criar sua conta.',
                )
            }
        } finally {
            setEnviando(false)
        }
    }

    return (
        <>
            <p className="etiqueta">PARTICIPE DA SUA REGIÃO</p>
            <TituloPagina nivel="h2">Crie sua conta</TituloPagina>
            <p className="texto-secundario">
                Cadastre-se para registrar e acompanhar suas ocorrências.
            </p>

            <form
                className="formulario-cadastro"
                onSubmit={enviarCadastro}
                aria-busy={enviando}
            >
                <fieldset disabled={enviando}>
                    <legend className="somente-leitura">Dados da nova conta</legend>

                    <div className="campo">
                        <label htmlFor="cadastro-nome">Nome</label>
                        <input
                            id="cadastro-nome"
                            name="nome"
                            type="text"
                            autoComplete="name"
                            maxLength={150}
                            required
                        />
                    </div>

                    <div className="campo">
                        <label htmlFor="cadastro-email">E-mail</label>
                        <input
                            id="cadastro-email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            maxLength={254}
                            required
                        />
                    </div>

                    <div className="campo">
                        <label htmlFor="cadastro-senha">Senha</label>
                        <input
                            id="cadastro-senha"
                            name="senha"
                            type="password"
                            autoComplete="new-password"
                            minLength={8}
                            maxLength={64}
                            aria-describedby="ajuda-senha"
                            required
                        />
                        <small id="ajuda-senha" className="ajuda-campo">
                            Use entre 8 e 64 caracteres.
                        </small>
                    </div>

                    <div className="campo">
                        <label htmlFor="cadastro-confirmacao">Confirme a senha</label>
                        <input
                            id="cadastro-confirmacao"
                            aria-invalid={erroConfirmacao}
                            aria-describedby={erroConfirmacao ? 'erro-cadastro' : undefined}
                            onChange={() => {
                                if (erroConfirmacao) { setErroConfirmacao(false); setErro('') }
                            }}
                            name="confirmacao"
                            type="password"
                            autoComplete="new-password"
                            minLength={8}
                            maxLength={64}
                            required
                        />
                    </div>

                    {erro && (
                        <p id="erro-cadastro" className="mensagem-erro" role="alert">
                            {erro}
                        </p>
                    )}

                    <button type="submit">
                        {enviando ? 'Criando conta…' : 'Criar conta'}
                    </button>
                </fieldset>
            </form>

            <button
                type="button"
                className="botao-secundario"
                disabled={enviando}
                onClick={aoVoltar}
            >
                Já tenho conta — entrar
            </button>
        </>
    )
}
