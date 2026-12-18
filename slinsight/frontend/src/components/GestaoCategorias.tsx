import TituloPagina from './TituloPagina'
import { ErroApi, erroDeLeitura } from '../services/erros'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
    ativarCategoria,
    desativarCategoria,
    listarCategorias,
    salvarCategoria,
} from '../services/categorias'
import type { Categoria } from '../services/categorias'

export default function GestaoCategorias({ aoSessaoExpirada }: { aoSessaoExpirada: () => void }) {
    const campoNome = useRef<HTMLInputElement>(null)
    const [categorias, setCategorias] = useState<Categoria[] | null>(null)
    const [tentativa, setTentativa] = useState(0)
    const [erroLista, setErroLista] = useState<Error | null>(null)
    const [editando, setEditando] = useState<number | null>(null)
    const [nome, setNome] = useState('')
    const [descricao, setDescricao] = useState('')
    const [enviando, setEnviando] = useState(false)
    const [erro, setErro] = useState<Error | null>(null)
    const [aviso, setAviso] = useState('')

    useEffect(() => {
        const controller = new AbortController()

        listarCategorias(controller.signal)
            .then((dados) => {
                if (!controller.signal.aborted) setCategorias(dados)
            })
            .catch((falha: unknown) => {
                if (controller.signal.aborted) return

                setErroLista(erroDeLeitura(falha))
            })

        return () => controller.abort()
    }, [tentativa])

    function preencherFormulario(categoria?: Categoria) {
        setEditando(categoria?.id ?? null)
        setNome(categoria?.nome ?? '')
        setDescricao(categoria?.descricao ?? '')
        setErro(null)
        setAviso('')
    }

    function atualizarLista(categoria: Categoria) {
        setCategorias((anteriores) => [
            ...(anteriores ?? []).filter((item) => item.id !== categoria.id),
            categoria,
        ].sort((primeira, segunda) => primeira.nome.localeCompare(segunda.nome, 'pt-BR') || primeira.id - segunda.id))
    }

    async function executar(operacao: () => Promise<void>) {
        if (enviando) return

        setEnviando(true)
        setErro(null)
        setAviso('')

        try {
            await operacao()
        } catch (falha: unknown) {
            setErro(falha instanceof ErroApi
                ? falha
                : new Error('Não foi possível confirmar a alteração. Atualize a lista antes de tentar novamente.'))
        } finally {
            setEnviando(false)
        }
    }

    function salvar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault()
        if (!nome.trim()) return

        void executar(async () => {
            const categoria = await salvarCategoria(editando, {
                nome: nome.trim(),
                descricao: descricao.trim() || null,
            })
            atualizarLista(categoria)
            preencherFormulario()
            setAviso(editando === null ? 'Categoria criada.' : 'Categoria atualizada.')
        })
    }

    function alterarAtivacao(categoria: Categoria) {
        void executar(async () => {
            if (categoria.ativo) {
                await desativarCategoria(categoria.id)
                atualizarLista({ ...categoria, ativo: false })
                setAviso('Categoria desativada.')
            } else {
                atualizarLista(await ativarCategoria(categoria.id))
                setAviso('Categoria reativada.')
            }
        })
    }

    function atualizar() {
        setCategorias(null)
        setErroLista(null)
        setTentativa((valor) => valor + 1)
    }

    const falha = erro ?? erroLista

    return (
        <section className="minhas-ocorrencias" aria-labelledby="titulo-gestao-categorias">
            <div className="cabecalho-ocorrencias">
                <TituloPagina id="titulo-gestao-categorias">Gestão de categorias</TituloPagina>
                <button type="button" className="botao-secundario" disabled={enviando} onClick={atualizar}>
                    Atualizar lista
                </button>
            </div>

            {falha && <p className="mensagem-erro" role="alert">{falha.message}</p>}
            {falha instanceof ErroApi && falha.status === 401 && (
                <button type="button" onClick={aoSessaoExpirada}>Voltar ao login</button>
            )}
            {aviso && <p className="mensagem-sucesso" role="status">{aviso}</p>}

            <form onSubmit={salvar}>
                <h4>{editando === null ? 'Nova categoria' : 'Editar categoria'}</h4>
                <div className="campo">
                    <label htmlFor="categoria-nome">Nome</label>
                    <input
                        id="categoria-nome"
                        ref={campoNome}
                        value={nome}
                        maxLength={100}
                        required
                        disabled={enviando}
                        onChange={(evento) => setNome(evento.target.value)}
                    />
                </div>
                <div className="campo">
                    <label htmlFor="categoria-descricao">Descrição (opcional)</label>
                    <textarea
                        id="categoria-descricao"
                        value={descricao}
                        rows={3}
                        disabled={enviando}
                        onChange={(evento) => setDescricao(evento.target.value)}
                    />
                </div>
                <div className="acoes-conta">
                    <button type="submit" disabled={enviando || categorias === null || !nome.trim()}>
                        {editando === null ? 'Criar categoria' : 'Salvar categoria'}
                    </button>
                    {editando !== null && (
                        <button type="button" className="botao-secundario" disabled={enviando}
                            onClick={() => { preencherFormulario(); campoNome.current?.focus() }}>
                            Cancelar edição
                        </button>
                    )}
                </div>
            </form>

            {!categorias && !erroLista && <p role="status">Carregando categorias…</p>}
            {categorias?.length === 0 && <p>Nenhuma categoria cadastrada.</p>}

            {categorias && categorias.length > 0 && (
                <ul className="lista-ocorrencias" aria-label="Categorias cadastradas">
                    {categorias.map((categoria) => (
                        <li className="item-ocorrencia" key={categoria.id}>
                            <h4>{categoria.nome}</h4>
                            <p>{categoria.ativo ? 'Ativa' : 'Inativa'}</p>
                            {categoria.descricao && <p>{categoria.descricao}</p>}
                            <div className="acoes-conta">
                                <button type="button" className="botao-secundario" disabled={enviando}
                                    aria-label={`Editar ${categoria.nome}`}
                                    onClick={() => {
                                        preencherFormulario(categoria)
                                        campoNome.current?.focus()
                                    }}>
                                    Editar
                                </button>
                                <button type="button" className="botao-secundario" disabled={enviando}
                                    aria-label={`${categoria.ativo ? 'Desativar' : 'Reativar'} ${categoria.nome}`}
                                    onClick={() => alterarAtivacao(categoria)}>
                                    {categoria.ativo ? 'Desativar' : 'Reativar'}
                                </button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}
