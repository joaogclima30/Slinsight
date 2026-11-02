import { useEffect, useState } from 'react'
import {
    ErroOcorrencias,
    listarMinhasOcorrencias,
} from '../services/ocorrencias'
import type {
    Ocorrencia,
    Pagina,
    StatusOcorrencia,
} from '../services/ocorrencias'

type Props = {
    usuarioId: number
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
                                              aoSessaoExpirada,
                                          }: Props) {
    const [pagina, setPagina] = useState(0)
    const [tentativa, setTentativa] = useState(0)
    const [resultado, setResultado] = useState<Resultado | null>(null)

    const chave = `${usuarioId}:${pagina}:${tentativa}`
    const carregando = resultado?.chave !== chave
    const dados = carregando ? null : resultado?.dados
    const erro = carregando ? '' : resultado?.erro

    useEffect(() => {
        const controller = new AbortController()

        listarMinhasOcorrencias(usuarioId, pagina, controller.signal)
            .then((resposta) => {
                if (controller.signal.aborted) return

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
                        falha instanceof ErroOcorrencias
                            ? falha.message
                            : 'Não foi possível conectar à API. Tente novamente.',
                    status: falha instanceof ErroOcorrencias ? falha.status : null,
                })
            })

        return () => controller.abort()
    }, [usuarioId, pagina, chave])

    return (
        <section className="minhas-ocorrencias" aria-labelledby="titulo-ocorrencias">
            <div className="cabecalho-ocorrencias">
                <h3 id="titulo-ocorrencias">Minhas ocorrências</h3>

                <button
                    type="button"
                    className="botao-secundario"
                    disabled={carregando}
                    onClick={() => setTentativa((valor) => valor + 1)}
                >
                    Atualizar
                </button>
            </div>

            {carregando && (
                <p role="status">Carregando suas ocorrências…</p>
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
                    <p className="resumo-ocorrencias">
                        {dados.totalElementos} ocorrência(s) registrada(s).
                    </p>

                    {dados.content.length === 0 ? (
                        <p className="lista-vazia">
                            {dados.totalElementos === 0
                                ? 'Você ainda não registrou ocorrências.'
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
                                </li>
                            ))}
                        </ul>
                    )}

                    <nav className="paginacao" aria-label="Páginas das minhas ocorrências">
                        <button
                            type="button"
                            disabled={dados.primeira}
                            onClick={() => setPagina((valor) => Math.max(0, valor - 1))}
                        >
                            Anterior
                        </button>

                        <span>
              Página {dados.pagina + 1} de {Math.max(1, dados.totalPaginas)}
            </span>

                        <button
                            type="button"
                            disabled={dados.ultima}
                            onClick={() => setPagina((valor) => valor + 1)}
                        >
                            Próxima
                        </button>
                    </nav>
                </>
            )}
        </section>
    )
}