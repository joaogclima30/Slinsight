import { useEffect } from 'react'
import { Path } from 'leaflet'
import type { Layer, LayerEvent } from 'leaflet'
import { useMap } from 'react-leaflet'

export default function AcessibilidadeMapa({ nome, descricaoId }: { nome: string; descricaoId: string }) {
    const mapa = useMap()

    useEffect(() => {
        const elemento = mapa.getContainer()
        elemento.setAttribute('role', 'region')
        elemento.setAttribute('aria-label', nome)
        elemento.setAttribute('aria-describedby', descricaoId)
        elemento.setAttribute('tabindex', '0')
        const ampliar = elemento.querySelector('.leaflet-control-zoom-in')
        const reduzir = elemento.querySelector('.leaflet-control-zoom-out')
        ampliar?.setAttribute('aria-label', 'Ampliar mapa')
        ampliar?.setAttribute('title', 'Ampliar mapa')
        reduzir?.setAttribute('aria-label', 'Reduzir mapa')
        reduzir?.setAttribute('title', 'Reduzir mapa')

        // As ações estão na lista equivalente ou no botão de selecionar o centro.
        // O desenho continua respondendo a cliques, sem criar paradas de Tab sem nome.
        function retirarFocoDoDesenho(camada: Layer) {
            if (camada instanceof Path) camada.getElement()?.setAttribute('tabindex', '-1')
        }
        function aoAdicionarCamada(evento: LayerEvent) {
            retirarFocoDoDesenho(evento.layer)
        }
        function traduzirFechar() {
            elemento.querySelector('.leaflet-popup-close-button')?.setAttribute('aria-label', 'Fechar detalhes do ponto')
        }
        mapa.eachLayer(retirarFocoDoDesenho)
        mapa.on('layeradd', aoAdicionarCamada)
        mapa.on('popupopen', traduzirFechar)
        return () => {
            mapa.off('layeradd', aoAdicionarCamada)
            mapa.off('popupopen', traduzirFechar)
        }
    }, [mapa, nome, descricaoId])

    return null
}
