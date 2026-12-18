import { ErroApi, erroDeLeitura } from '../services/erros'
import { useEffect, useRef, useState } from 'react'
import { buscarEnderecoDetalhado } from '../services/enderecos'
import type { EnderecoEncontrado, EnderecoPesquisa } from '../services/enderecos'

type Props = {
    aoSessaoExpirada?: () => void
    endereco: EnderecoPesquisa
    bloqueado?: boolean
    aoSelecionar: (endereco: EnderecoEncontrado) => void
}

export default function BuscaEndereco({ endereco, bloqueado = false, aoSelecionar, aoSessaoExpirada }: Props) {
    const [buscando, setBuscando] = useState(false)
    const [resultados, setResultados] = useState<EnderecoEncontrado[] | null>(null)
    const [erro, setErro] = useState('')
    const [statusErro, setStatusErro] = useState<number | null>(null)
    const requisicao = useRef<AbortController | null>(null)
    const completo = !!(endereco.cep.length === 8 && endereco.municipio && endereco.logradouro.trim() && endereco.bairro.trim())

    useEffect(() => () => requisicao.current?.abort(), [])

    async function buscar() {
        if (bloqueado || requisicao.current || !completo) return
        const controller = new AbortController()
        requisicao.current = controller
        setBuscando(true)
        setErro('')
        setStatusErro(null)
        setResultados(null)
        try {
            const encontrados = await buscarEnderecoDetalhado(endereco, controller.signal)
            if (!controller.signal.aborted) setResultados(encontrados)
        } catch (falha: unknown) {
            if (!controller.signal.aborted) {
                setErro(erroDeLeitura(falha).message)
                setStatusErro(falha instanceof ErroApi ? falha.status : null)
            }
        } finally {
            if (!controller.signal.aborted) {
                requisicao.current = null
                setBuscando(false)
            }
        }
    }

    return (
        <section className="busca-endereco" aria-label="Localizar endereço">
            <button type="button" disabled={bloqueado || buscando || !completo}
                onClick={() => void buscar()}>
                {buscando ? 'Buscando endereço…' : 'Buscar endereço'}
            </button>
            {!completo && <p className="ajuda-campo">Consulte o CEP e confira a rua e o bairro antes de buscar no mapa.</p>}
            {erro && <p className="mensagem-erro" role="alert">{erro}</p>}
            {statusErro === 401 && aoSessaoExpirada && (
                <button type="button" onClick={aoSessaoExpirada}>Voltar ao login</button>
            )}
            {resultados?.length === 0 && (
                <p className="mensagem-erro" role="status">
                    Não encontramos essa rua nesse bairro. Confira a escrita e o município.
                    Nenhum ponto foi selecionado. O serviço pode não ter esse endereço cadastrado.
                </p>
            )}
            {!!resultados?.length && (
                <div className="resultados-endereco" aria-live="polite">
                    <h4>Este é o endereço da ocorrência?</h4>
                    <p>Confira a rua e o bairro antes de confirmar.</p>
                    {resultados.map((item) => (
                        <article className="resultado-endereco" key={item.identificador}>
                            <p>{item.endereco}</p>
                            {endereco.numero.trim() !== '' && item.numeroLocalizado === false && (
                                <p>
                                    Encontramos a rua, mas o número informado não foi localizado. Confira o ponto no mapa antes de confirmar.
                                </p>
                            )}
                            <button type="button" disabled={bloqueado || buscando}
                                onClick={() => aoSelecionar(item)}>
                                Confirmar endereço e ver no mapa
                            </button>
                        </article>
                    ))}
                </div>
            )}
            <p className="credito-endereco">Endereços: {' '}
                <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                    © OpenStreetMap contributors
                </a>
            </p>
        </section>
    )
}
