import { MUNICIPIOS_DEMO } from '../demo/dados.ts'
import { demonstracaoAtiva } from '../demo/estado.ts'
import TituloPagina from './TituloPagina'
import { ErroApi, erroDeLeitura } from '../services/erros'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import MapaLocalizacao from './MapaLocalizacao'
import type { PontoMapa } from './MapaLocalizacao'
import { listarCategoriasAtivas } from '../services/categorias'
import type { Categoria } from '../services/categorias'
import { criarLocalizacao, ErroLocalizacao } from '../services/localizacoes'
import type { NovaLocalizacao } from '../services/localizacoes'
import { criarOcorrencia, ErroOcorrencias } from '../services/ocorrencias'
import BuscaEndereco from './BuscaEndereco'
import { consultarCep } from '../services/enderecos'

type Props = {
    aoConcluir: () => void
    aoCancelar: () => void
    aoSessaoExpirada: () => void
}

type Operacao = {
    chave: string
    titulo: string
    descricao: string
    categoriaId: number
    localizacao: NovaLocalizacao
    localizacaoId?: number
}

const municipios = [
    'São Luís',
    'São José de Ribamar',
    'Paço do Lumiar',
    'Raposa',
]

export default function NovaOcorrenciaForm({ aoConcluir, aoCancelar, aoSessaoExpirada }: Props) {
    const [categorias, setCategorias] = useState<Categoria[]>([])
    const [carregando, setCarregando] = useState(true)
    const [enviando, setEnviando] = useState(false)
    const [preparado, setPreparado] = useState(false)
    const [ponto, setPonto] = useState<PontoMapa | null>(null)
    const [erro, setErro] = useState('')
    const [statusErro, setStatusErro] = useState<number | null>(null)
    const [localConfirmado, setLocalConfirmado] = useState(false)
    const [municipioSelecionado, setMunicipioSelecionado] = useState('')
    const [versaoMapa, setVersaoMapa] = useState(0)
    const [logradouro, setLogradouro] = useState('')
    const [bairro, setBairro] = useState('')
    const [numero, setNumero] = useState('')
    const [cep, setCep] = useState('')
    const [cepValidado, setCepValidado] = useState('')
    const [consultandoCep, setConsultandoCep] = useState(false)
    const [avisoCep, setAvisoCep] = useState('')
    const [erroCep, setErroCep] = useState('')
    const consultaCep = useRef<AbortController | null>(null)

    useEffect(() => () => consultaCep.current?.abort(), [])

    function alterarCep(valor: string) {
        consultaCep.current?.abort()
        consultaCep.current = null
        setConsultandoCep(false)
        setCep(valor.replace(/\D/g, '').slice(0, 8))
        setCepValidado('')
        setAvisoCep('')
        setErroCep('')
        setLogradouro('')
        setBairro('')
        setMunicipioSelecionado('')
        invalidarEndereco()
    }

    async function preencherPorCep() {
        if (consultaCep.current || enviando || preparado || cep === cepValidado) return
        if (!/^[0-9]{8}$/.test(cep)) {
            setErroCep('Informe o CEP com oito números.')
            return
        }
        const controller = new AbortController()
        consultaCep.current = controller
        setConsultandoCep(true)
        setErroCep('')
        setErro('')
        try {
            const endereco = await consultarCep(cep, controller.signal)
            if (controller.signal.aborted) return
            setLogradouro(endereco.logradouro)
            setBairro(endereco.bairro)
            setMunicipioSelecionado(endereco.municipio)
            setCepValidado(endereco.cep)
            invalidarEndereco()
            setAvisoCep(endereco.logradouro && endereco.bairro
                ? 'Endereço preenchido pelo CEP. Informe o número, se houver, e clique em Buscar endereço.'
                : 'CEP encontrado. Complete a rua e o bairro que não vieram na consulta.')
        } catch (falha: unknown) {
            if (!controller.signal.aborted) {
                setCepValidado('')
                setErroCep(erroDeLeitura(falha).message)
                setStatusErro(falha instanceof ErroApi ? falha.status : null)
            }
        } finally {
            if (!controller.signal.aborted) {
                consultaCep.current = null
                setConsultandoCep(false)
            }
        }
    }

    function invalidarEndereco() {
        setPonto(null)
        setLocalConfirmado(false)
        setErro('')
        setVersaoMapa((versao) => versao + 1)
    }


    const operacao = useRef<Operacao | null>(null)
    const envioEmAndamento = useRef(false)

    useEffect(() => {
        const controller = new AbortController()

        listarCategoriasAtivas(controller.signal)
            .then((resultado) => {
                if (!controller.signal.aborted) {
                    setCategorias(resultado)
                }
            })
            .catch((falha: unknown) => {
                if (controller.signal.aborted) return

                setStatusErro(falha instanceof ErroApi ? falha.status : null)
                setErro(
                    erroDeLeitura(falha).message,
                )
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setCarregando(false)
                }
            })

        return () => controller.abort()
    }, [])

    async function enviar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault()

        if (envioEmAndamento.current || carregando || consultandoCep) return

        setErro('')
        setStatusErro(null)

        if (!operacao.current) {
            if (cep.length !== 8 || cepValidado !== cep) {
                setErro('Consulte e confirme um CEP válido antes de registrar a ocorrência.')
                return
            }
            if (!logradouro.trim() || !bairro.trim()) {
                setErro('Informe a rua e o bairro da ocorrência.')
                return
            }
            if (!ponto) {
                setErro('Marque o local do problema no mapa.')
                return
            }

            if (!localConfirmado) {
                setErro('Confira o ponto no mapa e confirme o local do problema.')
                return
            }

            const formulario = new FormData(evento.currentTarget)
            const titulo = String(formulario.get('titulo') ?? '').trim()
            const descricao = String(formulario.get('descricao') ?? '').trim()
            const categoriaId = Number(formulario.get('categoriaId'))
            const cidade = String(formulario.get('cidade') ?? '')

            if (!titulo || !descricao) {
                setErro('Preencha o título e a descrição.')
                return
            }

            if (!categorias.some((categoria) => categoria.id === categoriaId)) {
                setErro('Selecione uma categoria disponível.')
                return
            }

            if (!municipios.includes(cidade)) {
                setErro('Selecione um município atendido.')
                return
            }

            operacao.current = {
                chave: crypto.randomUUID(),
                titulo,
                descricao,
                categoriaId,
                localizacao: {
                    cidade,
                    uf: 'MA',
                    latitude: ponto.latitude,
                    longitude: ponto.longitude,
                    logradouro: logradouro.trim(),
                    numero: numero.trim(),
                    bairro: bairro.trim(),
                    cep,
                },
            }

            setPreparado(true)
        }

        const atual = operacao.current

        envioEmAndamento.current = true
        setEnviando(true)

        try {
            if (atual.localizacaoId === undefined) {
                const localizacao = await criarLocalizacao(atual.localizacao)
                atual.localizacaoId = localizacao.id
            }

            await criarOcorrencia(
                {
                    titulo: atual.titulo,
                    descricao: atual.descricao,
                    categoriaId: atual.categoriaId,
                    localizacaoId: atual.localizacaoId,
                },
                atual.chave,
            )

            aoConcluir()
        } catch (falha: unknown) {
            setStatusErro(falha instanceof ErroApi ? falha.status : null)
            const categoriaInativa = falha instanceof ErroOcorrencias && falha.categoriaInativa
            if (categoriaInativa) {
                // Este 409 rejeitou a criação antes de gravar a ocorrência.
                operacao.current = null
                setPreparado(false)
                setCategorias((anteriores) => anteriores.filter((item) => item.id !== atual.categoriaId))
                try {
                    setCategorias(await listarCategoriasAtivas())
                } catch {
                    // A categoria rejeitada já foi removida; as demais continuam disponíveis.
                }
            }
            // A localização foi rejeitada antes de criar a ocorrência.
            // Permite corrigir os dados e escolher outro ponto.
            if (
                falha instanceof ErroLocalizacao
                && falha.status === 400
                && atual.localizacaoId === undefined
            ) {
                operacao.current = null
                setPreparado(false)
                setLocalConfirmado(false)
            }

            setErro(
                categoriaInativa
                    ? 'A categoria escolhida foi desativada. Selecione outra categoria para continuar.'
                    : falha instanceof TypeError
                    ? 'Não foi possível confirmar o envio. Tente novamente.'
                    : falha instanceof Error
                        ? falha.message
                        : 'Não foi possível registrar a ocorrência.',
            )
        } finally {
            envioEmAndamento.current = false
            setEnviando(false)
        }
    }

    return (
        <section className="nova-ocorrencia" aria-labelledby="titulo-nova-ocorrencia">
            <TituloPagina id="titulo-nova-ocorrencia">Nova ocorrência</TituloPagina>
            <p className="texto-secundario">
                Conte o que aconteceu, informe o endereço e confirme o resultado no mapa.
            </p>

            {demonstracaoAtiva() && (
                <details className="alternativa-mapa">
                    <summary>CEPs fictícios para testar os quatro municípios</summary>
                    <ul>
                        {MUNICIPIOS_DEMO.map(({ cidade, cep }) => (
                            <li key={cep}>{cidade}: <strong>{cep.slice(0, 5)}-{cep.slice(5)}</strong> (número 15, opcional)</li>
                        ))}
                    </ul>
                </details>
            )}

            {carregando && (
                <p role="status">Carregando categorias…</p>
            )}

            {!carregando && categorias.length === 0 && (
                <p className="mensagem-erro" role="alert">
                    Não há categorias disponíveis para selecionar.
                    Volte à lista e tente novamente mais tarde.
                </p>
            )}

            <form onSubmit={enviar} aria-busy={enviando}>
                <fieldset disabled={enviando || preparado || carregando}>
                    <legend className="somente-leitura">
                        Dados da ocorrência
                    </legend>

                    <div className="campo">
                        <label htmlFor="nova-titulo">Título</label>
                        <input
                            id="nova-titulo"
                            name="titulo"
                            maxLength={200}
                            placeholder="Ex.: Poste com lâmpada apagada"
                            required
                        />
                    </div>

                    <fieldset className="categorias-opcoes">
                        <legend>Qual é o problema?</legend>
                        <div className="grade-categorias">
                            {categorias.map((categoria) => (
                                <label className="opcao-categoria" key={categoria.id}>
                                    <input type="radio" name="categoriaId" value={categoria.id} required />
                                    <span><strong>{categoria.nome}</strong>
                                        {categoria.descricao && <small>{categoria.descricao}</small>}
                                    </span>
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    <div className="campo">
                        <label htmlFor="nova-descricao">Descrição</label>
                        <textarea
                            id="nova-descricao"
                            name="descricao"
                            rows={4}
                            placeholder="Descreva o problema e uma referência para encontrá-lo."
                            required
                        />
                    </div>

                    <div className="campo">
                        <label htmlFor="novo-cep">CEP da ocorrência *</label>
                        <div className="linha-cep">
                            <input id="novo-cep" name="cep" required inputMode="numeric"
                                autoComplete="postal-code" placeholder="00000-000" maxLength={9}
                                aria-invalid={Boolean(erroCep)}
                                aria-describedby={erroCep ? 'erro-cep' : avisoCep ? 'aviso-cep' : undefined}
                                value={cep.length > 5 ? `${cep.slice(0, 5)}-${cep.slice(5)}` : cep}
                                onChange={(evento) => alterarCep(evento.target.value)}
                                onBlur={() => { if (cep.length === 8) void preencherPorCep() }} />
                            <button type="button" className="botao-secundario"
                                disabled={consultandoCep || cep.length !== 8 || cep === cepValidado}
                                onClick={() => void preencherPorCep()}>
                                {consultandoCep ? 'Consultando…' : cep === cepValidado ? 'CEP consultado' : 'Consultar CEP'}
                            </button>
                        </div>
                        {erroCep && <span id="erro-cep" className="mensagem-erro" role="alert">{erroCep}</span>}
                        {avisoCep && <span id="aviso-cep" className="ajuda-campo" role="status">{avisoCep}</span>}
                    </div>

                    <div className="campo">
                        <label htmlFor="nova-cidade">Município do problema</label>

                        <select
                            id="nova-cidade"
                            name="cidade"
                            disabled={consultandoCep || !cepValidado}
                            value={municipioSelecionado}
                            required
                            onChange={(evento) => {
                                setMunicipioSelecionado(evento.target.value)
                                setPonto(null)
                                setLocalConfirmado(false)
                                setErro('')
                                setVersaoMapa((versao) => versao + 1)
                            }}
                        >
                            <option value="" disabled>Selecione o município</option>

                            {municipios.map((municipio) => (
                                <option key={municipio} value={municipio}>
                                    {municipio}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="campo">
                        <label htmlFor="nova-rua">Rua ou avenida *</label>
                        <input
                            id="nova-rua"
                            name="logradouro"
                            disabled={consultandoCep || !cepValidado}
                            value={logradouro}
                            required
                            maxLength={100}
                            placeholder="Ex.: Rua Mil e Novecentos"
                            onChange={(evento) => {
                                setLogradouro(evento.target.value)
                                invalidarEndereco()
                            }}
                        />
                    </div>

                    <div className="campo">
                        <label htmlFor="nova-numero">Número — opcional</label>
                        <input id="nova-numero" name="numero" maxLength={20} value={numero}
                            disabled={consultandoCep || !cepValidado}
                            onChange={(evento) => {
                                setNumero(evento.target.value)
                                invalidarEndereco()
                            }} />
                    </div>
                    <div className="campo">
                        <label htmlFor="novo-bairro">Bairro *</label>
                        <input id="novo-bairro" name="bairro" required maxLength={60}
                            disabled={consultandoCep || !cepValidado}
                            value={bairro} placeholder="Ex.: Parque Aurora"
                            onChange={(evento) => {
                                setBairro(evento.target.value)
                                invalidarEndereco()
                            }} />
                    </div>
                </fieldset>

                <BuscaEndereco
                    aoSessaoExpirada={aoSessaoExpirada}
                    key={JSON.stringify([cepValidado, municipioSelecionado, logradouro, numero, bairro])}
                    endereco={{ cep: cepValidado, municipio: municipioSelecionado, logradouro, numero, bairro }}
                    bloqueado={enviando || preparado || carregando || consultandoCep || cepValidado !== cep}
                    aoSelecionar={(endereco) => {
                        setPonto({
                            latitude: Number(endereco.latitude.toFixed(6)),
                            longitude: Number(endereco.longitude.toFixed(6)),
                        })
                        setLocalConfirmado(true)
                        setErro('')
                        setVersaoMapa((versao) => versao + 1)
                    }}
                />

                {ponto && <MapaLocalizacao
                    permitirGeolocalizacao={false}
                    key={`${municipioSelecionado}:${versaoMapa}`}
                    ponto={ponto}
                    aoSelecionar={(novoPonto) => {
                        setPonto(novoPonto)
                        setLocalConfirmado(false)
                        setErro('')
                    }}
                    bloqueado={enviando || preparado || carregando}
                />}

                {ponto && !localConfirmado && (
                    <div className="confirmacao-local">
                        <p role="status">
                            {localConfirmado
                                ? 'Local confirmado. Você pode registrar a ocorrência.'
                                : 'Confira se o marcador está no local do problema antes de confirmar.'}
                        </p>

                        <button
                            type="button"
                            disabled={enviando || preparado || localConfirmado}
                            onClick={() => setLocalConfirmado(true)}
                        >
                            {localConfirmado
                                ? 'Local confirmado'
                                : 'Confirmar este local'}
                        </button>
                    </div>
                )}

                {erro && (
                    <p className="mensagem-erro" role="alert">{erro}</p>
                )}

                {statusErro === 401 && (
                    <button type="button" onClick={aoSessaoExpirada}>Voltar ao login</button>
                )}

                {preparado && !enviando && (
                    <p className="texto-secundario">
                        Os dados deste envio foram preservados. Tente novamente
                        antes de iniciar outra denúncia para o mesmo problema.
                    </p>
                )}

                <button
                    type="submit"
                    disabled={
                        enviando
                        || carregando
                        || consultandoCep
                        || cepValidado !== cep
                        || cep.length !== 8
                        || categorias.length === 0
                        || (!preparado && !localConfirmado)
                    }
                >
                    {enviando
                        ? 'Registrando…'
                        : preparado
                            ? 'Tentar novamente'
                            : 'Registrar ocorrência'}
                </button>
            </form>

            <button
                type="button"
                className="botao-secundario"
                disabled={enviando}
                onClick={aoCancelar}
            >
                Voltar à tela anterior
            </button>
        </section>
    )
}
