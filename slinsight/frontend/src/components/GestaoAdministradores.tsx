import TituloPagina from './TituloPagina'
import { ErroApi, erroDeLeitura } from '../services/erros'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
    buscarUsuarioParaAdministracao,
    promoverAdministrador,
} from '../services/usuarios'
import type { UsuarioAdministracao } from '../services/usuarios'

export default function GestaoAdministradores({ aoSessaoExpirada }: { aoSessaoExpirada: () => void }) {
    const botaoPromover = useRef<HTMLButtonElement>(null)
    const confirmacao = useRef<HTMLDivElement>(null)
    const [email, setEmail] = useState('')
    const [usuario, setUsuario] = useState<UsuarioAdministracao | null>(null)
    const [confirmando, setConfirmando] = useState(false)
    const [ocupado, setOcupado] = useState(false)
    const [erro, setErro] = useState<Error | null>(null)
    const [aviso, setAviso] = useState('')

    const podePromover = usuario?.ativo && usuario.perfil === 'CIDADAO'

    useEffect(() => {
        if (confirmando) confirmacao.current?.focus()
        else botaoPromover.current?.focus()
    }, [confirmando])

    async function executar(operacao: () => Promise<void>, leitura = false) {
        if (ocupado) return

        setOcupado(true)
        setErro(null)
        setAviso('')

        try {
            await operacao()
        } catch (falha: unknown) {
            setErro(falha instanceof ErroApi
                ? falha
                : leitura ? erroDeLeitura(falha) : new Error('Não foi possível confirmar a operação. Consulte o e-mail novamente.'))
        } finally {
            setOcupado(false)
        }
    }

    function buscar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault()
        if (ocupado || !email.trim()) return

        setUsuario(null)
        setConfirmando(false)
        void executar(async () => setUsuario(await buscarUsuarioParaAdministracao(email)), true)
    }

    function confirmarPromocao() {
        if (ocupado || !confirmando || !usuario || !podePromover) return

        setConfirmando(false)
        void executar(async () => {
            const promovido = await promoverAdministrador(usuario.id)
            setUsuario(promovido)
            setAviso(`${promovido.nome} agora tem perfil de administrador.`)
        })
    }

    return (
        <section className="minhas-ocorrencias" aria-labelledby="titulo-gestao-administradores">
            <TituloPagina id="titulo-gestao-administradores">Administradores</TituloPagina>
            <p>Localize uma conta cidadã pelo e-mail cadastrado.</p>

            <form onSubmit={buscar}>
                <div className="campo">
                    <label htmlFor="email-conta-administracao">E-mail da conta</label>
                    <input
                        id="email-conta-administracao"
                        type="email"
                        maxLength={254}
                        value={email}
                        required
                        disabled={ocupado}
                        onChange={(evento) => {
                            setEmail(evento.target.value)
                            setUsuario(null)
                            setConfirmando(false)
                            setErro(null)
                            setAviso('')
                        }}
                    />
                </div>
                <button type="submit" disabled={ocupado || !email.trim()}>Buscar usuário</button>
            </form>

            {ocupado && <p role="status">Processando…</p>}
            {erro && <p className="mensagem-erro" role="alert">{erro.message}</p>}
            {erro instanceof ErroApi && erro.status === 401 && (
                <button type="button" onClick={aoSessaoExpirada}>Voltar ao login</button>
            )}
            {aviso && <p className="mensagem-sucesso" role="status">{aviso}</p>}

            {usuario && (
                <article className="item-ocorrencia" aria-label="Usuário encontrado">
                    <h4>{usuario.nome}</h4>
                    <p>{usuario.email}</p>
                    <p>Perfil atual: {usuario.perfil === 'ADMIN' ? 'Administrador' : 'Cidadão'}</p>
                    {!usuario.ativo && <p>Conta inativa.</p>}

                    {podePromover && !confirmando && (
                        <button type="button" className="botao-secundario" disabled={ocupado}
                            ref={botaoPromover} onClick={() => setConfirmando(true)}>
                            Tornar administrador
                        </button>
                    )}

                    {confirmando && (
                        <div className="confirmacao-local" ref={confirmacao} tabIndex={-1}
                            role="group" aria-label="Confirmação de promoção a administrador">
                            <p>Confirme que deseja conceder acesso administrativo a {usuario.email}.</p>
                            <div className="acoes-conta">
                                <button type="button" disabled={ocupado} onClick={confirmarPromocao}>
                                    Confirmar promoção
                                </button>
                                <button type="button" className="botao-secundario" disabled={ocupado}
                                    onClick={() => setConfirmando(false)}>
                                    Cancelar
                                </button>
                            </div>
                        </div>
                    )}
                </article>
            )}
        </section>
    )
}
