import { useEffect, useRef, useState } from 'react'
import { latLng } from 'leaflet'
import {
    Circle,
    CircleMarker,
    MapContainer,
    TileLayer,
    Tooltip,
    useMap,
    useMapEvents,
} from 'react-leaflet'

export type PontoMapa = {
    latitude: number
    longitude: number
}

type Estimativa = PontoMapa & {
    precisao: number
}

type Props = {
    ponto: PontoMapa | null
    aoSelecionar: (ponto: PontoMapa | null) => void
    bloqueado?: boolean
    permitirGeolocalizacao?: boolean
}

type CapturarCliqueProps = {
    aoSelecionar: (ponto: PontoMapa) => void
    bloqueado: boolean
}

function CapturarClique({
                            aoSelecionar,
                            bloqueado,
                        }: CapturarCliqueProps) {
    useMapEvents({
        click(evento) {
            if (bloqueado) return

            aoSelecionar({
                latitude: Number(evento.latlng.lat.toFixed(6)),
                longitude: Number(evento.latlng.lng.toFixed(6)),
            })
        },
    })

    return null
}

function AjustarVisualizacao({
                                 ponto,
                                 estimativa,
                             }: {
    ponto: PontoMapa | null
    estimativa: Estimativa | null
}) {
    const mapa = useMap()

    useEffect(() => {
        if (estimativa) {
            const centro = latLng(
                estimativa.latitude,
                estimativa.longitude,
            )

            const limites = centro.toBounds(
                Math.max(estimativa.precisao * 2, 100),
            )

            mapa.fitBounds(limites, {
                padding: [24, 24],
                maxZoom: 17,
            })
        } else if (ponto) {
            mapa.setView(
                [ponto.latitude, ponto.longitude],
                Math.max(mapa.getZoom(), 18),
            )
        }
    }, [mapa, ponto, estimativa])

    return null
}

export default function MapaLocalizacao({
                                            ponto,
                                            aoSelecionar,
                                            bloqueado = false,
                                            permitirGeolocalizacao = true,
                                        }: Props) {
    const [localizando, setLocalizando] = useState(false)
    const [erro, setErro] = useState('')
    const [estimativa, setEstimativa] = useState<Estimativa | null>(null)

    const observador = useRef<number | null>(null)
    const temporizador = useRef<number | null>(null)
    const buscaAtiva = useRef(false)
    const bloqueadoAtual = useRef(bloqueado)

    useEffect(() => {
        bloqueadoAtual.current = bloqueado
    }, [bloqueado])

    useEffect(() => {
        return () => {
            buscaAtiva.current = false

            if (observador.current !== null) {
                navigator.geolocation.clearWatch(observador.current)
                observador.current = null
            }

            if (temporizador.current !== null) {
                window.clearTimeout(temporizador.current)
                temporizador.current = null
            }
        }
    }, [])

    function selecionarNoMapa(novoPonto: PontoMapa) {
        setErro('')
        setEstimativa(null)
        aoSelecionar(novoPonto)
    }

    function usarMinhaLocalizacao() {
        if (bloqueado || buscaAtiva.current) return

        setErro('')

        if (!navigator.geolocation) {
            setErro(
                'Seu navegador não oferece localização. Escolha o ponto no mapa.',
            )
            return
        }

        // Remove a seleção anterior para não enviar um ponto antigo.
        aoSelecionar(null)
        setEstimativa(null)
        setLocalizando(true)
        buscaAtiva.current = true

        let melhor: GeolocationPosition | null = null

        function finalizar(mensagem?: string) {
            if (!buscaAtiva.current) return

            buscaAtiva.current = false

            if (observador.current !== null) {
                navigator.geolocation.clearWatch(observador.current)
                observador.current = null
            }

            if (temporizador.current !== null) {
                window.clearTimeout(temporizador.current)
                temporizador.current = null
            }

            setLocalizando(false)

            if (bloqueadoAtual.current) return

            if (!melhor) {
                setErro(
                    mensagem
                    ?? 'Não foi possível obter sua posição. Escolha o ponto no mapa.',
                )
                return
            }

            const { latitude, longitude, accuracy } = melhor.coords

            const dentroDoRetangulo =
                latitude >= -2.7992347
                && latitude <= -2.4033421
                && longitude >= -44.4135926
                && longitude <= -44.0227282

            if (!dentroDoRetangulo) {
                setErro(
                    'A posição estimada está fora da região do mapa. Escolha manualmente o local do problema.',
                )
                return
            }

            setEstimativa({
                latitude,
                longitude,
                precisao: accuracy,
            })
        }

        observador.current = navigator.geolocation.watchPosition(
            (posicao) => {
                if (!buscaAtiva.current) return

                const { latitude, longitude, accuracy } = posicao.coords

                if (
                    !Number.isFinite(latitude)
                    || !Number.isFinite(longitude)
                    || !Number.isFinite(accuracy)
                    || accuracy <= 0
                ) {
                    return
                }

                if (!melhor || accuracy < melhor.coords.accuracy) {
                    melhor = posicao
                }
            },
            (falha) => {
                if (!buscaAtiva.current) return

                if (falha.code === 1) {
                    finalizar(
                        'Permissão de localização negada. Escolha o ponto no mapa.',
                    )
                }
                // Para indisponibilidade ou demora, mantém a observação
                // até terminar o período de busca.
            },
            {
                enableHighAccuracy: true,
                maximumAge: 0,
                timeout: 15000,
            },
        )

        temporizador.current = window.setTimeout(
            () => finalizar(),
            15000,
        )
    }

    return (
        <section
            className="seletor-localizacao"
            aria-label="Escolha da localização do problema"
        >
            <p className="instrucao-mapa">
                {permitirGeolocalizacao
                    ? 'Sua posição atual pode ajudar a encontrar a região.'
                    : 'Endereço selecionado. Confira o marcador; se necessário, ajuste o ponto na rua.'}
            </p>

            {permitirGeolocalizacao && <button
                type="button"
                className="botao-secundario botao-localizacao"
                disabled={bloqueado || localizando}
                onClick={usarMinhaLocalizacao}
            >
                {localizando
                    ? 'Buscando a melhor posição por até 15 segundos…'
                    : 'Usar minha localização'}
            </button>}

            {erro && (
                <p className="mensagem-erro" role="alert">
                    {erro}
                </p>
            )}

            {estimativa && (
                <p className="instrucao-mapa">
                    Margem de precisão informada pelo dispositivo:
                    aproximadamente {Math.ceil(estimativa.precisao)} metros.
                    O círculo mostra essa estimativa. Clique no local real
                    do problema para selecioná-lo.
                </p>
            )}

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

                <CapturarClique
                    aoSelecionar={selecionarNoMapa}
                    bloqueado={bloqueado || localizando}
                />

                <AjustarVisualizacao
                    ponto={ponto}
                    estimativa={estimativa}
                />

                {estimativa && (
                    <Circle
                        center={[estimativa.latitude, estimativa.longitude]}
                        radius={estimativa.precisao}
                        pathOptions={{
                            color: '#946b1b',
                            fillColor: '#d7b65c',
                            fillOpacity: 0.15,
                            weight: 2,
                        }}
                    >
                        <Tooltip>Área aproximada informada pelo dispositivo</Tooltip>
                    </Circle>
                )}

                {ponto && (
                    <CircleMarker
                        center={[ponto.latitude, ponto.longitude]}
                        radius={10}
                        pathOptions={{
                            color: '#123c36',
                            fillColor: '#27836b',
                            fillOpacity: 0.9,
                            weight: 3,
                        }}
                    >
                        <Tooltip direction="top">Local do problema</Tooltip>
                    </CircleMarker>
                )}
            </MapContainer>

            <p className="situacao-mapa" role="status">
                {bloqueado
                    ? 'Aguarde o envio para alterar a localização.'
                    : localizando
                        ? 'Aguardando novas leituras do dispositivo…'
                        : ponto
                            ? 'Ponto selecionado. Clique em outro local para ajustar.'
                            : estimativa
                                ? 'Estimativa exibida. Clique no mapa para selecionar o problema.'
                                : 'Nenhum local selecionado.'}
            </p>
        </section>
    )
}