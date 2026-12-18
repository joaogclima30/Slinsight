import ResumoIndicadores from './ResumoIndicadores'
import { NOMES_STATUS as nomesStatus } from '../utils/indicadores'
import AcessibilidadeMapa from './AcessibilidadeMapa'
import TituloPagina from './TituloPagina'
import { ErroApi, erroDeLeitura } from '../services/erros'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import { consultarPontosAdministrativos } from '../services/ocorrencias'
import type { PontoOcorrencia } from '../services/ocorrencias'
import { DetalheOcorrencia } from './MinhasOcorrencias'

function dataLocal() {
    const partes = new Intl.DateTimeFormat('en', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date())
    const valor = (tipo: string) => partes.find((parte) => parte.type === tipo)?.value
    return `${valor('year')}-${valor('month')}-${valor('day')}`
}

function EnquadrarPontos({ pontos, consulta, visivel }: {
    pontos: PontoOcorrencia[]
    consulta: string
    visivel: boolean
}) {
    const mapa = useMap()
    const ultimaConsulta = useRef('')

    useEffect(() => {
        if (visivel) mapa.invalidateSize({ pan: false })
    }, [mapa, visivel])

    useEffect(() => {
        if (!visivel || ultimaConsulta.current === consulta) return
        ultimaConsulta.current = consulta
        if (pontos.length === 0) return

        mapa.fitBounds(pontos.map((ponto) => [ponto.latitude, ponto.longitude]), {
            padding: [24, 24],
            maxZoom: 16,
        })
    }, [mapa, pontos, consulta, visivel])

    return null
}

export default function IndicadoresAdministrativos({ aoSessaoExpirada }: { aoSessaoExpirada: () => void }) {
    const [inicio, setInicio] = useState(() => dataLocal().slice(0, 7) + '-01')
    const [fim, setFim] = useState(dataLocal)
    const [resultado, setResultado] = useState<{ pontos: PontoOcorrencia[]; inicio: string; fim: string; categorias: [number, string][]; municipios: string[] } | null>(null)
    const [categoria, setCategoria] = useState('')
    const [status, setStatus] = useState('')
    const [municipio, setMunicipio] = useState('')
    const [carregando, setCarregando] = useState(false)
    const [erro, setErro] = useState<Error | null>(null)
    const [selecionada, setSelecionada] = useState<number | null>(null)
    const requisicao = useRef<AbortController | null>(null)
    const [precisaAtualizar, setPrecisaAtualizar] = useState(false)

    useEffect(() => () => requisicao.current?.abort(), [])

    const periodoInvalido = !inicio || !fim || fim < inicio
        || inicio < '0001-01-01' || fim > '9998-12-31'
    const periodoAlterado = resultado && (inicio !== resultado.inicio || fim !== resultado.fim)

    async function consultar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault()
        if (requisicao.current || periodoInvalido) return

        const controller = new AbortController()
        requisicao.current = controller
        setCarregando(true)
        setErro(null)
        setResultado(null)

        try {
            const pontos = await consultarPontosAdministrativos(inicio, fim, controller.signal)
            if (controller.signal.aborted) return

            setResultado({
                pontos, inicio, fim,
                categorias: [...new Map(pontos.map((ponto) => [ponto.categoriaId, ponto.categoriaNome]))],
                municipios: [...new Set(pontos.map((ponto) => ponto.cidade))],
            })
            setPrecisaAtualizar(false)
            setCategoria('')
            setStatus('')
            setMunicipio('')
        } catch (falha: unknown) {
            if (controller.signal.aborted) return

            setErro(erroDeLeitura(falha))
            if (falha instanceof ErroApi && (falha.status === 401 || falha.status === 403)) {
                setResultado(null)
            }
        } finally {
            if (!controller.signal.aborted) {
                requisicao.current = null
                setCarregando(false)
            }
        }
    }

    async function voltarAoMapa() {
        setSelecionada(null)
        if (!precisaAtualizar || !resultado || requisicao.current) return

        const controller = new AbortController()
        requisicao.current = controller
        setCarregando(true)
        setErro(null)

        try {
            const pontosAtualizados = await consultarPontosAdministrativos(
                resultado.inicio, resultado.fim, controller.signal,
            )
            if (controller.signal.aborted) return

            setResultado({
                ...resultado,
                pontos: pontosAtualizados,
                categorias: [...new Map([
                    ...resultado.categorias,
                    ...pontosAtualizados.map((ponto): [number, string] => [ponto.categoriaId, ponto.categoriaNome]),
                ])],
                municipios: [...new Set([...resultado.municipios, ...pontosAtualizados.map((ponto) => ponto.cidade)])],
            })
            setPrecisaAtualizar(false)
        } catch (falha: unknown) {
            if (controller.signal.aborted) return
            setErro(erroDeLeitura(falha))
            if (falha instanceof ErroApi && (falha.status === 401 || falha.status === 403)) {
                setResultado(null)
            }
        } finally {
            if (!controller.signal.aborted) {
                requisicao.current = null
                setCarregando(false)
            }
        }
    }

    const pontos = useMemo(() => (resultado?.pontos ?? []).filter((ponto) =>
        (!categoria || String(ponto.categoriaId) === categoria)
        && (!status || ponto.status === status)
        && (!municipio || ponto.cidade === municipio),
    ), [resultado, categoria, status, municipio])

    const categorias = new Map(resultado?.categorias ?? [])
    const opcoesCategoria = [...categorias].sort(([, primeiro], [, segundo]) => primeiro.localeCompare(segundo, 'pt-BR'))
    const municipios = [...(resultado?.municipios ?? [])].sort()
    const locais = new Map<string, { centro: [number, number]; ocorrencias: PontoOcorrencia[] }>()

    for (const ponto of pontos) {
        const chave = `${ponto.latitude}:${ponto.longitude}`
        const local = locais.get(chave)
        if (local) {
            local.ocorrencias.push(ponto)
        } else {
            locais.set(chave, { centro: [ponto.latitude, ponto.longitude], ocorrencias: [ponto] })
        }
    }

    return (
        <>
            {selecionada !== null && (
                <DetalheOcorrencia
                    key={selecionada}
                    id={selecionada}
                    administrativa
                    origem="Indicadores e pontos"
                    rotuloVoltar="Voltar ao mapa de pontos"
                    aoVoltar={() => void voltarAoMapa()}
                    aoAtualizarLista={() => { setPrecisaAtualizar(true) }}
                    aoSessaoExpirada={aoSessaoExpirada}
                />
            )}
            <div hidden={selecionada !== null}>
        <section className="minhas-ocorrencias painel-indicadores" aria-labelledby="titulo-indicadores">
            <TituloPagina id="titulo-indicadores" ativo={selecionada === null}>Mapa e indicadores administrativos</TituloPagina>
            <p>Consulte pela data de registro. O período inclui o primeiro e o último dia, no horário de Brasília.</p>
            <form className="filtros-periodo" onSubmit={(evento) => void consultar(evento)}>
                <div className="campo">
                    <label htmlFor="indicadores-inicio">Registro a partir de</label>
                    <input id="indicadores-inicio" type="date" required value={inicio}
                        min="0001-01-01" max="9998-12-31" disabled={carregando}
                        onChange={(evento) => setInicio(evento.target.value)} />
                </div>
                <div className="campo">
                    <label htmlFor="indicadores-fim">Registro até</label>
                    <input id="indicadores-fim" type="date" required value={fim}
                        aria-invalid={Boolean(inicio && fim && fim < inicio)}
                        aria-describedby={inicio && fim && fim < inicio ? 'erro-periodo' : undefined}
                        min="0001-01-01" max="9998-12-31" disabled={carregando}
                        onChange={(evento) => setFim(evento.target.value)} />
                </div>
                {inicio && fim && fim < inicio && (
                    <p id="erro-periodo" className="mensagem-erro" role="alert">A data final deve ser igual ou posterior à inicial.</p>
                )}
                <button type="submit" disabled={carregando || periodoInvalido}>
                    {carregando ? 'Consultando…' : 'Consultar período'}
                </button>
            </form>
            {carregando && <p role="status">Carregando indicadores…</p>}
            {erro && <p className="mensagem-erro" role="alert">{erro.message}</p>}
            {erro && precisaAtualizar && resultado && (
                <div>
                    <p role="status">Os indicadores exibidos são da consulta anterior à alteração de status.</p>
                    <button type="button" disabled={carregando} onClick={() => void voltarAoMapa()}>
                        Atualizar indicadores
                    </button>
                </div>
            )}
            {erro instanceof ErroApi && erro.status === 401 && (
                <button type="button" onClick={aoSessaoExpirada}>Voltar ao login</button>
            )}
            {resultado && (
                <>
                    <p>Período consultado de {resultado.inicio.split('-').reverse().join('/')} a {resultado.fim.split('-').reverse().join('/')}, horário de Brasília.</p>
                    {periodoAlterado && <p role="status">As datas foram alteradas. Clique em Consultar período para atualizar os resultados.</p>}
                    <div className="filtros-dashboard">
                    <div className="campo">
                        <label htmlFor="indicadores-categoria">Categoria</label>
                        <select id="indicadores-categoria" value={categoria} onChange={(evento) => setCategoria(evento.target.value)}>
                            <option value="">Todas</option>
                            {opcoesCategoria.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
                        </select>
                    </div>
                    <div className="campo">
                        <label htmlFor="indicadores-status">Status</label>
                        <select id="indicadores-status" value={status} onChange={(evento) => setStatus(evento.target.value)}>
                            <option value="">Todos</option>
                            {Object.entries(nomesStatus).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
                        </select>
                    </div>
                    <div className="campo">
                        <label htmlFor="indicadores-municipio">Município</label>
                        <select id="indicadores-municipio" value={municipio} onChange={(evento) => setMunicipio(evento.target.value)}>
                            <option value="">Todos</option>
                            {municipios.map((nome) => <option key={nome}>{nome}</option>)}
                        </select>
                    </div>
                    <button type="button" className="botao-secundario"
                        disabled={!categoria && !status && !municipio}
                        onClick={() => { setCategoria(''); setStatus(''); setMunicipio('') }}>
                        Limpar filtros
                    </button>
                    </div>
                    <p role="status">{pontos.length} ocorrência(s) no período e nos filtros selecionados.</p>
                    {pontos.length === 0 && (
                        <p role="status">
                            {resultado.pontos.length === 0
                                ? 'Nenhuma ocorrência foi registrada neste período.'
                                : 'Nenhuma ocorrência corresponde à combinação de filtros.'}
                        </p>
                    )}
                    <ResumoIndicadores pontos={pontos} inicio={resultado.inicio} fim={resultado.fim} />
                    <h4>Pontos no mapa</h4>
                    <p className="instrucao-mapa" id="instrucoes-mapa-pontos">
                        No mapa, use as setas para mover e + ou − para ajustar o zoom. Pressione Tab para sair.
                        Os mesmos registros estão disponíveis na lista abaixo.
                    </p>
                    <MapContainer className="mapa-localizacao" center={[-2.60, -44.20]} zoom={11} scrollWheelZoom={false}>
                        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
                        <AcessibilidadeMapa nome="Mapa de pontos das ocorrências" descricaoId="instrucoes-mapa-pontos" />
                        <EnquadrarPontos pontos={pontos}
                            consulta={JSON.stringify([resultado.inicio, resultado.fim, categoria, status, municipio])}
                            visivel={selecionada === null} />
                        {[...locais].map(([chave, local]) => (
                            <CircleMarker key={chave} center={local.centro}
                                radius={9} pathOptions={{ color: '#15584d', fillOpacity: 0.8 }}>
                                <Popup maxWidth={220} maxHeight={260}>
                                    <p>{local.ocorrencias.length} ocorrência(s) neste ponto.</p>
                                    {local.ocorrencias.map((ponto) => (
                                        <div key={ponto.ocorrenciaId}>
                                            <p>#{ponto.ocorrenciaId} · {ponto.categoriaNome} · {nomesStatus[ponto.status]}</p>
                                            <button type="button" onClick={() => setSelecionada(ponto.ocorrenciaId)}>
                                                Abrir ocorrência #{ponto.ocorrenciaId}
                                            </button>
                                        </div>
                                    ))}
                                </Popup>
                            </CircleMarker>
                        ))}
                    </MapContainer>
                    <details className="alternativa-mapa">
                        <summary>Ver ocorrências do mapa em lista ({pontos.length})</summary>
                        <ul className="lista-ocorrencias">
                            {pontos.map((ponto) => (
                                <li key={ponto.ocorrenciaId} className="item-ocorrencia">
                                    <p>#{ponto.ocorrenciaId} · {ponto.categoriaNome} · {nomesStatus[ponto.status]} · {ponto.cidade}</p>
                                    <button type="button" className="botao-secundario"
                                        onClick={() => setSelecionada(ponto.ocorrenciaId)}>
                                        Abrir ocorrência #{ponto.ocorrenciaId}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </details>
                </>
            )}
        </section>
            </div>
        </>
    )
}
