import TituloPagina from './TituloPagina'
import FalhaCarregamento from './FalhaCarregamento'
import { ErroApi, erroDeLeitura } from '../services/erros'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { buscarCategoriaPorId, listarCategorias } from '../services/categorias'
import type { Categoria } from '../services/categorias'
import { buscarLocalizacaoPorId } from '../services/localizacoes'
import {
    alterarStatusOcorrencia,
    buscarAutorOcorrencia,
    buscarOcorrenciaPorId,
    listarFilaOcorrencias,
    listarHistoricoOcorrencia,
    listarMinhasOcorrencias,
} from '../services/ocorrencias'
import type {
    FiltrosMinhasOcorrencias,
    AutorOcorrencia,
    HistoricoStatus,
    Ocorrencia,
    Pagina,
    StatusOcorrencia,
} from '../services/ocorrencias'



type Props = {
    usuarioId: number
    administrativa?: boolean
    aoSessaoExpirada: () => void
}

type Resultado = {
    chave: string
    dados: Pagina<Ocorrencia> | null
    erro: string
    status: number | null
}

const nomesStatus: Record<StatusOcorrencia, string> = {
    ABERTA: 'Aberta',
    EM_ANALISE: 'Em análise',
    EM_ANDAMENTO: 'Em andamento',
    RESOLVIDA: 'Resolvida',
    CANCELADA: 'Cancelada',
}

const formatoData = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'medium',
    timeStyle: 'short',
})

export default function MinhasOcorrencias({
                                              usuarioId,
                                              administrativa = false,

                                              aoSessaoExpirada,
                                          }: Props) {
    const [pagina, setPagina] = useState(0)
    const [tentativa, setTentativa] = useState(0)
    const [resultado, setResultado] = useState<Resultado | null>(null)
    const [ocorrenciaId, setOcorrenciaId] = useState<number | null>(null)

    const [categoriaId, setCategoriaId] = useState<number | null>(null)
    const [status, setStatus] = useState<StatusOcorrencia | ''>('')
    const [buscaDigitada, setBuscaDigitada] = useState('')
    const [statusDigitado, setStatusDigitado] = useState<StatusOcorrencia | ''>('')
    const [filtrosMeus, setFiltrosMeus] = useState<FiltrosMinhasOcorrencias>({ busca: '', status: '' })
    const [categorias, setCategorias] = useState<Categoria[] | null>(null)
    const [erroCategorias, setErroCategorias] = useState<Error | null>(null)

    const titulo = administrativa ? 'Fila de ocorrências' : 'Minhas ocorrências'
    const chave = JSON.stringify([usuarioId, administrativa, pagina, tentativa, categoriaId, status, filtrosMeus])
    const temFiltrosMeus = Boolean(filtrosMeus.busca || filtrosMeus.status)
    const carregando = resultado?.chave !== chave
    const dados = carregando ? null : resultado?.dados
    const erro = carregando ? '' : resultado?.erro

    useEffect(() => {
        if (!administrativa) return

        const controller = new AbortController()

        listarCategorias(controller.signal)
            .then((dados) => {
                if (!controller.signal.aborted) { setCategorias(dados); setErroCategorias(null) }
            })
            .catch((falha: unknown) => {
                if (controller.signal.aborted) return

                setErroCategorias(erroDeLeitura(falha))
            })

        return () => controller.abort()
    }, [administrativa, tentativa])

    useEffect(() => {
        const controller = new AbortController()
        const consulta = administrativa
            ? listarFilaOcorrencias(categoriaId, status, pagina, controller.signal)
            : listarMinhasOcorrencias(usuarioId, pagina, controller.signal, filtrosMeus)

        consulta
            .then((resposta) => {
                if (controller.signal.aborted) return

                const ultimaPagina = Math.max(0, resposta.totalPaginas - 1)
                if (pagina > ultimaPagina) { setPagina(ultimaPagina); return }
                setResultado({
                    chave,
                    dados: resposta,
                    erro: '',
                    status: null,
                })
            })
            .catch((falha: unknown) => {
                if (controller.signal.aborted) return

                setResultado({
                    chave,
                    dados: null,
                    erro:
                        falha instanceof ErroApi
                            ? falha.message
                            : 'Não foi possível conectar à API. Tente novamente.',
                    status: falha instanceof ErroApi ? falha.status : null,
                })
            })
        return () => controller.abort()
    }, [usuarioId, administrativa, categoriaId, status, filtrosMeus, pagina, chave])

    if (ocorrenciaId !== null) {
        return (
            <DetalheOcorrencia
                id={ocorrenciaId}
                administrativa={administrativa}
                rotuloVoltar={administrativa ? 'Voltar à fila' : 'Voltar a minhas ocorrências'}
                aoAtualizarLista={() => setTentativa((valor) => valor + 1)}
                aoVoltar={() => setOcorrenciaId(null)}
                aoSessaoExpirada={aoSessaoExpirada}
            />
        )
    }

    return (
        <section className="minhas-ocorrencias" aria-labelledby="titulo-ocorrencias">
            <div className="cabecalho-ocorrencias">
                <TituloPagina id="titulo-ocorrencias">{titulo}</TituloPagina>

                <button
                    type="button"
                    className="botao-secundario"
                    disabled={carregando}
                    onClick={() => setTentativa((valor) => valor + 1)}
                >
                    Atualizar
                </button>
            </div>

            {!administrativa && (
                <form className="filtros-minhas" role="search" aria-label="Buscar minhas ocorrências"
                    onSubmit={(evento) => {
                        evento.preventDefault()
                        setFiltrosMeus({ busca: buscaDigitada.trim(), status: statusDigitado })
                        setPagina(0)
                        setTentativa((valor) => valor + 1)
                    }}>
                    <h4>Encontre uma ocorrência</h4>
                    <p id="ajuda-busca-minhas">Digite parte do título ou o protocolo, com ou sem #. A busca inclui todas as páginas.</p>
                    <div className="campos-busca-minhas">
                        <div className="campo">
                            <label htmlFor="busca-minhas">Título ou protocolo</label>
                            <input id="busca-minhas" type="search" maxLength={200} placeholder="Ex.: iluminação ou #12"
                                aria-describedby="ajuda-busca-minhas" value={buscaDigitada}
                                onChange={(evento) => setBuscaDigitada(evento.target.value)} />
                        </div>
                        <div className="campo">
                            <label htmlFor="status-minhas">Status</label>
                            <select id="status-minhas" value={statusDigitado}
                                onChange={(evento) => setStatusDigitado(evento.target.value as StatusOcorrencia | '')}>
                                <option value="">Todos os status</option>
                                {Object.entries(nomesStatus).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
                            </select>
                        </div>
                    </div>
                    <div className="acoes-busca-minhas">
                        <button type="submit">Buscar</button>
                        <button type="button" className="botao-secundario"
                            disabled={!temFiltrosMeus && !buscaDigitada && !statusDigitado}
                            onClick={() => {
                                setBuscaDigitada(''); setStatusDigitado('')
                                setFiltrosMeus({ busca: '', status: '' }); setPagina(0)
                                setTentativa((valor) => valor + 1)
                            }}>Limpar filtros</button>
                    </div>
                    {(buscaDigitada.trim() !== filtrosMeus.busca || statusDigitado !== filtrosMeus.status) && (
                        <p className="aviso-busca">Filtros alterados. Clique em Buscar para atualizar os resultados.</p>
                    )}
                </form>
            )}

            {administrativa && (
                <fieldset>
                    <legend>Filtrar ocorrências</legend>
                    <div className="campo">
                        <label htmlFor="fila-categoria">Categoria</label>
                        <select
                            id="fila-categoria"
                            value={categoriaId ?? ''}
                            disabled={categorias === null}
                            onChange={(evento) => {
                                const valor = evento.target.value
                                setCategoriaId(valor === '' ? null : Number(valor))
                                setPagina(0)
                            }}
                        >
                            <option value="">Todas as categorias</option>
                            {categorias?.map((categoria) => (
                                <option key={categoria.id} value={categoria.id}>
                                    {categoria.nome}{categoria.ativo ? '' : ' (inativa)'}
                                </option>
                            ))}
                        </select>
                        {erroCategorias && (
                            <FalhaCarregamento erro={erroCategorias}
                                aoTentarNovamente={() => setTentativa((valor) => valor + 1)}
                                aoSessaoExpirada={aoSessaoExpirada} rotulo="Tentar carregar categorias novamente" />
                        )}
                    </div>

                    <div className="campo">
                        <label htmlFor="fila-status">Status</label>
                        <select
                            id="fila-status"
                            value={status}
                            onChange={(evento) => {
                                setStatus(evento.target.value as StatusOcorrencia | '')
                                setPagina(0)
                            }}
                        >
                            <option value="">Todos os status</option>
                            {Object.entries(nomesStatus).map(([valor, nome]) => (
                                <option key={valor} value={valor}>{nome}</option>
                            ))}
                        </select>
                    </div>
                </fieldset>
            )}

            {carregando && (
                <p role="status">{administrativa ? 'Carregando a fila…' : 'Carregando suas ocorrências…'}</p>
            )}

            {erro && (
                <div>
                    <p className="mensagem-erro" role="alert">
                        {erro}
                    </p>

                    {resultado?.status === 401 && (
                        <button type="button" onClick={aoSessaoExpirada}>
                            Voltar ao login
                        </button>
                    )}
                </div>
            )}

            {dados && (
                <>
                    <p className="resumo-ocorrencias" role="status">
                        {dados.totalElementos} {temFiltrosMeus && !administrativa ? 'ocorrência(s) encontrada(s).' : 'ocorrência(s) registrada(s).'}
                    </p>
                    {!administrativa && temFiltrosMeus && (
                        <div className="filtros-aplicados" aria-label="Filtros aplicados">
                            {filtrosMeus.busca && <span>Busca: “{filtrosMeus.busca}”</span>}
                            {filtrosMeus.status && <span>Status: {nomesStatus[filtrosMeus.status]}</span>}
                        </div>
                    )}

                    {dados.content.length === 0 ? (
                        <p className="lista-vazia">
                            {dados.totalElementos === 0
                                ? (administrativa ? 'Nenhuma ocorrência corresponde à consulta.' : temFiltrosMeus
                                    ? 'Nenhuma ocorrência corresponde aos filtros. Altere a busca ou o status.' : 'Você ainda não registrou ocorrências.')
                                : 'Não há ocorrências nesta página. Volte à página anterior.'}
                        </p>
                    ) : (
                        <ul className="lista-ocorrencias">
                            {dados.content.map((ocorrencia) => (
                                <li key={ocorrencia.id} className="item-ocorrencia">
                                    <div className="topo-ocorrencia">
                    <span className="numero-ocorrencia">
                      #{ocorrencia.id}
                    </span>

                                        <span className={`status-ocorrencia status-${ocorrencia.status}`}>
                      {nomesStatus[ocorrencia.status]}
                    </span>
                                    </div>

                                    <h4>{ocorrencia.titulo}</h4>
                                    <p className="descricao-ocorrencia">
                                        {ocorrencia.descricao}
                                    </p>

                                    <time dateTime={ocorrencia.criadoEm}>
                                        Registrada em{' '}
                                        {formatoData.format(new Date(ocorrencia.criadoEm))}
                                    </time>

                                    <button
                                        type="button"
                                        className="botao-secundario"
                                        aria-label={'Ver detalhes da ocorrência #' + ocorrencia.id + ': ' + ocorrencia.titulo}
                                        onClick={() => setOcorrenciaId(ocorrencia.id)}
                                    >
                                        Ver detalhes
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    <nav className="paginacao" aria-label={`Páginas de ${titulo}`}>
                        <button
                            type="button"
                            disabled={dados.primeira}
                            onClick={() => {
                                setPagina((valor) => Math.max(0, valor - 1))
                                document.getElementById('titulo-ocorrencias')?.focus()
                            }}
                        >
                            Anterior
                        </button>

                        <span role="status" aria-atomic="true">
              Página {dados.pagina + 1} de {Math.max(1, dados.totalPaginas)}
            </span>

                        <button
                            type="button"
                            disabled={dados.ultima}
                            onClick={() => {
                                setPagina((valor) => valor + 1)
                                document.getElementById('titulo-ocorrencias')?.focus()
                            }}
                        >
                            Próxima
                        </button>
                    </nav>
                </>
            )}
        </section>
    )
}

type DetalheProps = {
    origem?: string
    rotuloVoltar?: string
    id: number
    administrativa: boolean
    aoVoltar: () => void
    aoAtualizarLista: () => void
    aoSessaoExpirada: () => void
}

export function DetalheOcorrencia({
    origem, rotuloVoltar = 'Voltar à lista', id, administrativa, aoVoltar, aoAtualizarLista, aoSessaoExpirada,
}: DetalheProps) {
    const [versaoDetalhe, setVersaoDetalhe] = useState(0)
    const [versaoHistorico, setVersaoHistorico] = useState(0)
    const [resultado, setResultado] = useState<{
        chave: string
        dados: Ocorrencia | null
        categoria: string | null
        endereco: string | null
        autor: AutorOcorrencia | null
        erro: Error | null
    } | null>(null)
    const chave = `${id}:${administrativa}:${versaoDetalhe}`
    const atual = resultado?.chave === chave ? resultado : null
    const ocorrencia = atual?.dados
    const erro = atual?.erro

    useEffect(() => {
        const controller = new AbortController()

        buscarOcorrenciaPorId(id, controller.signal)
            .then(async (dados) => {
                if (controller.signal.aborted) return

                const [categoria, localizacao, autor] = await Promise.allSettled([
                    buscarCategoriaPorId(dados.categoriaId, controller.signal),
                    buscarLocalizacaoPorId(dados.localizacaoId, controller.signal),
                    administrativa ? buscarAutorOcorrencia(dados.usuarioId, controller.signal) : null,
                ])
                if (controller.signal.aborted) return

                const falhas = [categoria, localizacao, autor].flatMap((resposta) =>
                    resposta.status === 'rejected' ? [erroDeLeitura(resposta.reason)] : [],
                )
                const erro = falhas.find((falha) => falha.status === 401)
                    ?? falhas.find((falha) => falha.status === 403)
                    ?? falhas[0]
                    ?? null
                let endereco: string | null = null
                if (localizacao.status === 'fulfilled') {
                    const { logradouro, numero, complemento, bairro, cidade, uf, cep } = localizacao.value
                    endereco = [
                        [logradouro, numero].filter(Boolean).join(', '), complemento, bairro,
                        `${cidade} - ${uf}`, cep && `CEP ${cep}`,
                    ].filter(Boolean).join(', ')
                }
                const acessoNegado = erro?.status === 401 || erro?.status === 403
                setResultado({
                    chave,
                    dados: acessoNegado ? null : dados,
                    categoria: categoria.status === 'fulfilled' ? categoria.value.nome : null,
                    endereco,
                    autor: autor.status === 'fulfilled' ? autor.value : null,
                    erro,
                })
            })
            .catch((falha: unknown) => {
                if (controller.signal.aborted) return
                setResultado({
                    chave, dados: null, categoria: null, endereco: null, autor: null, erro: erroDeLeitura(falha),
                })
            })

        return () => controller.abort()
    }, [id, administrativa, chave])

    function atualizarDetalhe(atualizada?: Ocorrencia) {
        if (atualizada) {
            setResultado((anterior) => anterior ? { ...anterior, dados: atualizada } : anterior)
        } else {
            setVersaoDetalhe((valor) => valor + 1)
        }
        setVersaoHistorico((valor) => valor + 1)
        aoAtualizarLista()
    }

    return (
        <section className="minhas-ocorrencias" aria-labelledby="titulo-detalhe">
            <p className="contexto-navegacao">
                {origem ?? (administrativa ? 'Fila administrativa' : 'Minhas ocorrências')} / Ocorrência #{id}
            </p>
            <div className="cabecalho-ocorrencias">
                <TituloPagina id="titulo-detalhe">Ocorrência #{id}</TituloPagina>
                <button type="button" className="botao-secundario" onClick={aoVoltar}>{rotuloVoltar}</button>
            </div>
            {!atual && <p role="status">Carregando ocorrência…</p>}
            {erro && (
                <FalhaCarregamento erro={erro}
                    aoTentarNovamente={() => setVersaoDetalhe((valor) => valor + 1)}
                    aoSessaoExpirada={aoSessaoExpirada} rotulo="Tentar carregar detalhe novamente" />
            )}
            {ocorrencia && (
                <article className="item-ocorrencia">
                    <h4>{ocorrencia.titulo}</h4>
                    <p className="descricao-ocorrencia">{ocorrencia.descricao}</p>
                    <p>Categoria: {atual.categoria ?? 'Indisponível'}</p>
                    <p>Status: {nomesStatus[ocorrencia.status]}</p>
                    <p>Localização: {atual.endereco ?? 'Indisponível'}</p>
                    {administrativa && (
                        <p>Autor: {atual.autor ? `${atual.autor.nome} (${atual.autor.email})` : 'Indisponível'}</p>
                    )}
                    <time dateTime={ocorrencia.criadoEm}>
                        Registrada em {formatoData.format(new Date(ocorrencia.criadoEm))}
                    </time>
                </article>
            )}
            {administrativa && ocorrencia && !erro && (
                <FormularioStatusOcorrencia ocorrencia={ocorrencia} aoAtualizar={atualizarDetalhe}
                    aoSessaoExpirada={aoSessaoExpirada} />
            )}
            {ocorrencia && (
                <HistoricoOcorrencia key={`${id}:${versaoHistorico}`} id={ocorrencia.id}
                    aoSessaoExpirada={aoSessaoExpirada} />
            )}
        </section>
    )
}


const transicoesStatus: Record<StatusOcorrencia, readonly StatusOcorrencia[]> = {
    ABERTA: ['EM_ANALISE', 'CANCELADA'],
    EM_ANALISE: ['EM_ANDAMENTO', 'CANCELADA'],
    EM_ANDAMENTO: ['RESOLVIDA', 'CANCELADA'],
    RESOLVIDA: [],
    CANCELADA: [],
}

function FormularioStatusOcorrencia({
    ocorrencia,
    aoAtualizar,
    aoSessaoExpirada,
}: {
    ocorrencia: Ocorrencia
    aoAtualizar: (atualizada?: Ocorrencia) => void
    aoSessaoExpirada: () => void
}) {
    const [novoStatus, setNovoStatus] = useState<StatusOcorrencia | ''>('')
    const [observacao, setObservacao] = useState('')
    const [enviando, setEnviando] = useState(false)
    const [erro, setErro] = useState<Error | null>(null)
    const [sucesso, setSucesso] = useState(false)
    const destinos = transicoesStatus[ocorrencia.status]
    const podeSalvar = !enviando && novoStatus !== '' && destinos.includes(novoStatus)

    async function salvar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault()
        if (!podeSalvar) return

        setEnviando(true)
        setErro(null)
        setSucesso(false)

        try {
            const atualizada = await alterarStatusOcorrencia(ocorrencia.id, novoStatus, observacao)
            setNovoStatus('')
            setObservacao('')
            setSucesso(true)
            aoAtualizar(atualizada)
        } catch (falha: unknown) {
            setErro(falha instanceof ErroApi
                ? falha
                : new Error('Não foi possível confirmar a alteração. Confira o status atual antes de tentar novamente.'))

            if (falha instanceof TypeError || (falha instanceof ErroApi && falha.status === 409)) {
                setNovoStatus('')
                aoAtualizar()
            }
        } finally {
            setEnviando(false)
        }
    }

    return (
        <section aria-labelledby="titulo-alterar-status">
            <h4 id="titulo-alterar-status">Alterar status</h4>

            {sucesso && <p className="mensagem-sucesso" role="status">Status atualizado.</p>}
            {erro && <p className="mensagem-erro" role="alert">{erro.message}</p>}
            {erro instanceof ErroApi && erro.status === 401 && (
                <button type="button" onClick={aoSessaoExpirada}>Voltar ao login</button>
            )}

            {destinos.length === 0 ? (
                <p>A ocorrência está em um status final.</p>
            ) : (
                <form onSubmit={(evento) => void salvar(evento)}>
                    <div className="campo">
                        <label htmlFor="ocorrencia-novo-status">Novo status</label>
                        <select
                            id="ocorrencia-novo-status"
                            value={novoStatus}
                            disabled={enviando}
                            required
                            onChange={(evento) => setNovoStatus(evento.target.value as StatusOcorrencia | '')}
                        >
                            <option value="">Selecione um status</option>
                            {destinos.map((destino) => (
                                <option key={destino} value={destino}>{nomesStatus[destino]}</option>
                            ))}
                        </select>
                    </div>

                    <div className="campo">
                        <label htmlFor="ocorrencia-observacao">Observação (opcional)</label>
                        <textarea
                            id="ocorrencia-observacao"
                            rows={3}
                            maxLength={2000}
                            value={observacao}
                            disabled={enviando}
                            onChange={(evento) => setObservacao(evento.target.value)}
                        />
                    </div>

                    <button type="submit" disabled={!podeSalvar}>
                        {enviando ? 'Salvando…' : 'Salvar alteração'}
                    </button>
                </form>
            )}
        </section>
    )
}

function HistoricoOcorrencia({
    id,
    aoSessaoExpirada,
}: Pick<DetalheProps, 'id' | 'aoSessaoExpirada'>) {
    const [pagina, setPagina] = useState(0)
    const [tentativa, setTentativa] = useState(0)
    const chave = `${id}:${pagina}:${tentativa}`
    const [resultado, setResultado] = useState<{
        chave: string
        dados?: Pagina<HistoricoStatus>
        erro?: Error
    } | null>(null)

    const atual = resultado?.chave === chave ? resultado : null
    const historico = atual?.dados
    const erro = atual?.erro

    useEffect(() => {
        const controller = new AbortController()

        listarHistoricoOcorrencia(id, pagina, controller.signal)
            .then((dados) => {
                if (!controller.signal.aborted) setResultado({ chave, dados })
            })
            .catch((falha: unknown) => {
                if (controller.signal.aborted) return

                setResultado({
                    chave,
                    erro: erroDeLeitura(falha),
                })
            })

        return () => controller.abort()
    }, [id, pagina, chave])

    return (
        <section aria-labelledby="titulo-historico">
            <h4 id="titulo-historico" tabIndex={-1}>Histórico de status</h4>

            {!atual && <p role="status">Carregando histórico…</p>}
            {erro && (
                <FalhaCarregamento erro={erro}
                    aoTentarNovamente={() => setTentativa((valor) => valor + 1)}
                    aoSessaoExpirada={aoSessaoExpirada} rotulo="Tentar carregar histórico novamente" />
            )}

            {historico?.content.length === 0 && <p>Nenhum registro no histórico.</p>}

            {historico && historico.content.length > 0 && (
                <ol className="lista-ocorrencias">
                    {historico.content.map((registro) => (
                        <li key={registro.id} className="item-ocorrencia">
                            <strong>
                                {registro.statusAnterior
                                    ? `${nomesStatus[registro.statusAnterior]} → ${nomesStatus[registro.statusNovo]}`
                                    : `Ocorrência registrada · ${nomesStatus[registro.statusNovo]}`}
                            </strong>
                            {registro.observacao && <p>{registro.observacao}</p>}
                            <p>
                                <time dateTime={registro.alteradoEm}>
                                    {formatoData.format(new Date(registro.alteradoEm))}
                                </time>
                            </p>
                        </li>
                    ))}
                </ol>
            )}

            {historico && historico.totalPaginas > 1 && (
                <nav className="paginacao" aria-label="Páginas do histórico">
                    <button
                        type="button"
                        disabled={historico.primeira}
                        onClick={() => {
                            setPagina(pagina - 1)
                            document.getElementById('titulo-historico')?.focus()
                        }}
                    >
                        Anterior
                    </button>
                    <span role="status" aria-atomic="true">Página {historico.pagina + 1} de {historico.totalPaginas}</span>
                    <button
                        type="button"
                        disabled={historico.ultima}
                        onClick={() => {
                            setPagina(pagina + 1)
                            document.getElementById('titulo-historico')?.focus()
                        }}
                    >
                        Próxima
                    </button>
                </nav>
            )}
        </section>
    )
}
