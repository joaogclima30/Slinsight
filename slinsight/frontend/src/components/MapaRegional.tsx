import AcessibilidadeMapa from './AcessibilidadeMapa'
import TituloPagina from './TituloPagina'
import FalhaCarregamento from './FalhaCarregamento'
import { erroDeLeitura } from '../services/erros'
import { useEffect, useState } from 'react'
import { Circle, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import { consultarMapaRegional } from '../services/ocorrencias'
import type { AreaMapa, RegiaoOcorrencia } from '../services/ocorrencias'

type ResultadoMapa = {
    area: AreaMapa
    tentativa: number
    grupos?: RegiaoOcorrencia[]
    erro?: Error
}

function ObservarArea({ aoMudarArea }: { aoMudarArea: (area: AreaMapa) => void }) {
    const mapa = useMap()

    useEffect(() => {
        function atualizarArea() {
            const limites = mapa.getBounds()

            aoMudarArea({
                latitudeMin: limites.getSouth(),
                latitudeMax: limites.getNorth(),
                longitudeMin: limites.getWest(),
                longitudeMax: limites.getEast(),
            })
        }

        atualizarArea()
        mapa.on('moveend resize', atualizarArea)

        return () => {
            mapa.off('moveend resize', atualizarArea)
        }
    }, [mapa, aoMudarArea])

    return null
}

export default function MapaRegional({
    aoSessaoExpirada,
}: {
    aoSessaoExpirada: () => void
}) {
    const [area, setArea] = useState<AreaMapa | null>(null)
    const [tentativa, setTentativa] = useState(0)
    const [resultado, setResultado] = useState<ResultadoMapa | null>(null)
    const [categoria, setCategoria] = useState<{ id: number; nome: string } | null>(null)
    const [status, setStatus] = useState('')

    useEffect(() => {
        if (!area) return

        const controller = new AbortController()

        consultarMapaRegional(area, controller.signal)
            .then((grupos) => {
                if (!controller.signal.aborted) setResultado({ area, tentativa, grupos })
            })
            .catch((falha: unknown) => {
                if (controller.signal.aborted) return

                setResultado({
                    area,
                    tentativa,
                    erro: erroDeLeitura(falha),
                })
            })

        return () => controller.abort()
    }, [area, tentativa])

    const atual = resultado?.area === area && resultado.tentativa === tentativa ? resultado : null
    const erro = atual?.erro
    const categorias = new Map(
        (resultado?.grupos ?? []).map((grupo) => [grupo.categoriaId, grupo.categoriaNome]),
    )

    if (categoria && !categorias.has(categoria.id)) {
        categorias.set(categoria.id, categoria.nome)
    }

    const opcoesCategoria = Array.from(categorias).sort(([, primeira], [, segunda]) =>
        primeira.localeCompare(segunda, 'pt-BR'),
    )

    const regioes = new Map<string, { centro: [number, number]; total: number }>()

    for (const grupo of atual?.grupos ?? []) {
        if (categoria && grupo.categoriaId !== categoria.id) continue
        if (status && grupo.status !== status) continue

        const regiao = regioes.get(grupo.regiaoId)

        if (regiao) {
            regiao.total += grupo.quantidade
        } else {
            regioes.set(grupo.regiaoId, {
                centro: [grupo.latitudeCentro, grupo.longitudeCentro],
                total: grupo.quantidade,
            })
        }
    }

    return (
        <section aria-labelledby="titulo-mapa-regional">
            <TituloPagina id="titulo-mapa-regional">Mapa regional de ocorrências</TituloPagina>
            <p>Clique em uma região aproximada para ver o total de ocorrências.</p>

            <div className="campo">
                <label htmlFor="mapa-categoria">Categoria</label>
                <select
                    id="mapa-categoria"
                    value={categoria?.id ?? ''}
                    onChange={(evento) => {
                        const id = Number(evento.target.value)
                        const nome = categorias.get(id)
                        setCategoria(nome === undefined ? null : { id, nome })
                    }}
                >
                    <option value="">Todas as categorias</option>
                    {opcoesCategoria.map(([id, nome]) => (
                        <option key={id} value={id}>{nome}</option>
                    ))}
                </select>
            </div>

            <div className="campo">
                <label htmlFor="mapa-status">Status</label>
                <select
                    id="mapa-status"
                    value={status}
                    onChange={(evento) => setStatus(evento.target.value)}
                >
                    <option value="">Todos os status</option>
                    <option value="ABERTA">Aberta</option>
                    <option value="EM_ANALISE">Em análise</option>
                    <option value="EM_ANDAMENTO">Em andamento</option>
                    <option value="RESOLVIDA">Resolvida</option>
                    <option value="CANCELADA">Cancelada</option>
                </select>
            </div>

            <p className="instrucao-mapa" id="instrucoes-mapa-regional">
                No mapa, use as setas para mover e + ou − para ajustar o zoom. Pressione Tab para sair.
                Os totais da área consultada também estão na lista abaixo.
            </p>
            <MapContainer
                className="mapa-localizacao"
                center={[-2.60, -44.20]}
                zoom={11}
                minZoom={9}
                maxZoom={19}
                maxBounds={[
                    [-2.7992347, -44.4135926],
                    [-2.4033421, -44.0227282],
                ]}
                scrollWheelZoom={false}
            >
                <TileLayer
                    url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    maxZoom={19}
                />
                <AcessibilidadeMapa nome="Mapa das regiões aproximadas" descricaoId="instrucoes-mapa-regional" />
                <ObservarArea aoMudarArea={setArea} />

                {Array.from(regioes, ([id, regiao]) => (
                    <Circle
                        key={id}
                        center={regiao.centro}
                        radius={250}
                        pathOptions={{ color: '#15584d', fillOpacity: 0.45 }}
                    >
                        <Popup maxWidth={220} maxHeight={260}>
                            {regiao.total} {regiao.total === 1 ? 'ocorrência' : 'ocorrências'}
                            {' nesta região aproximada'}
                        </Popup>
                    </Circle>
                ))}
            </MapContainer>

            {atual?.grupos && regioes.size > 0 && (
                <details className="alternativa-mapa">
                    <summary>Ver totais das regiões em lista ({regioes.size})</summary>
                    <ol>
                        {Array.from(regioes, ([id, regiao], indice) => (
                            <li key={id}>Região aproximada {indice + 1}: {regiao.total} ocorrência(s).</li>
                        ))}
                    </ol>
                </details>
            )}

            {!atual && <p role="status">Carregando regiões…</p>}
            {atual?.grupos && regioes.size === 0 && (
                <p role="status">
                    {categoria || status
                        ? 'Nenhuma ocorrência nesta área corresponde aos filtros.'
                        : 'Nenhuma ocorrência nesta área.'}
                </p>
            )}
            {erro && (
                <FalhaCarregamento erro={erro}
                    aoTentarNovamente={() => setTentativa((valor) => valor + 1)}
                    aoSessaoExpirada={aoSessaoExpirada} rotulo="Tentar carregar mapa novamente" />
            )}
        </section>
    )
}
