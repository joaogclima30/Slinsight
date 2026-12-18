import { useMemo } from 'react'
import type { PontoOcorrencia } from '../services/ocorrencias'
import { CORES_STATUS, construirEvolucao, resumirIndicadores } from '../utils/indicadores'
import type { Contagem, IntervaloRegistros } from '../utils/indicadores'

const numero = new Intl.NumberFormat('pt-BR')
const percentual = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
function dataCurta(data: string) { return data.split('-').reverse().join('/') }

function Barras({ titulo, valores, classe = '' }: { titulo: string; valores: Contagem[]; classe?: string }) {
    const maior = Math.max(1, ...valores.map((item) => item.total))
    return (
        <section className={`grafico-cartao ${classe}`} aria-label={titulo}>
            <h5>{titulo}</h5>
            {valores.length === 0 ? <p className="texto-grafico">Nenhuma ocorrência nos filtros selecionados.</p> : (
                <ul className="grafico-barras">
                    {valores.map(({ nome, total }) => (
                        <li key={nome}>
                            <div><span>{nome}</span><strong>{numero.format(total)}</strong></div>
                            <div className="barra-trilho" aria-hidden="true"><span style={{ width: `${total * 100 / maior}%` }} /></div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

function Evolucao({ intervalos, unidade, semData }: { intervalos: IntervaloRegistros[]; unidade: string; semData: number }) {
    const maior = Math.max(1, ...intervalos.map((item) => item.total))
    const y = (total: number) => 180 - total * 160 / maior
    const x = (indice: number) => intervalos.length === 1 ? 320 : 12 + indice * 616 / (intervalos.length - 1)
    const linha = intervalos.map((item, indice) => `${x(indice)},${y(item.total)}`).join(' ')
    const rotulos = [...new Set([0, Math.floor((intervalos.length - 1) / 2), intervalos.length - 1])]
    return (
        <section className="grafico-cartao grafico-evolucao" aria-label="Evolução dos registros">
            <div className="cabecalho-grafico"><h5>Evolução dos registros</h5><span>Por {unidade}</span></div>
            <p className="texto-grafico">Novas ocorrências pela data de registro, no horário de Brasília. Intervalos sem registros aparecem com zero.</p>
            {semData > 0 ? <p role="alert">Não foi possível montar a evolução: há registros sem data válida. Atualize a consulta.</p> : (
                <>
                    <div className="desenho-evolucao" aria-hidden="true">
                        <div className="eixo-vertical"><span>{numero.format(maior)}</span><span>0</span></div>
                        <svg viewBox="0 0 640 200" preserveAspectRatio="none">
                            {[20, 100, 180].map((altura) => <line key={altura} x1="0" y1={altura} x2="640" y2={altura} className="linha-grade" />)}
                            <polygon points={`${x(0)},180 ${linha} ${x(intervalos.length - 1)},180`} className="area-serie" />
                            <polyline points={linha} className="linha-serie" vectorEffect="non-scaling-stroke" />
                            {intervalos.map((item, indice) => <circle key={item.inicio} cx={x(indice)} cy={y(item.total)} r="3.5" className="ponto-serie" />)}
                        </svg>
                    </div>
                    <div className="eixo-horizontal" aria-hidden="true">{rotulos.map((indice) => <span key={indice}>{intervalos[indice].rotulo}</span>)}</div>
                    <details className="dados-evolucao alternativa-mapa">
                        <summary>Ver dados da evolução em tabela</summary>
                        <table>
                            <caption>Novas ocorrências por {unidade}</caption>
                            <thead><tr><th scope="col">Intervalo</th><th scope="col">Registros</th></tr></thead>
                            <tbody>{intervalos.map((item) => <tr key={item.inicio}>
                                <th scope="row">{dataCurta(item.inicio)}{item.inicio !== item.fim && <> a {dataCurta(item.fim)}</>}</th>
                                <td>{numero.format(item.total)}</td>
                            </tr>)}</tbody>
                        </table>
                    </details>
                </>
            )}
        </section>
    )
}

export default function ResumoIndicadores({ pontos, inicio, fim }: { pontos: PontoOcorrencia[]; inicio: string; fim: string }) {
    const resumo = useMemo(() => resumirIndicadores(pontos), [pontos])
    const evolucao = useMemo(() => construirEvolucao(pontos, inicio, fim), [pontos, inicio, fim])
    const cartoes = [
        { titulo: 'Total de ocorrências', valor: numero.format(resumo.total), detalhe: 'No período e nos filtros', classe: 'cartao-total' },
        { titulo: 'Pendentes', valor: numero.format(resumo.pendentes), detalhe: 'Abertas, em análise ou em andamento', classe: 'cartao-pendentes' },
        { titulo: 'Resolvidas', valor: numero.format(resumo.resolvidas), detalhe: 'Atendimentos concluídos', classe: 'cartao-resolvidas' },
        { titulo: 'Taxa de resolução', valor: percentual.format(resumo.taxaResolucao) + '%', detalhe: 'Resolvidas sobre o total filtrado', classe: 'cartao-taxa' },
    ]
    const fatias = resumo.status.map((item, indice) => {
        const proporcao = resumo.total ? item.total * 100 / resumo.total : 0
        const inicio = resumo.total ? resumo.status.slice(0, indice).reduce((total, anterior) => total + anterior.total, 0) * 100 / resumo.total : 0
        return { ...item, proporcao, inicio }
    })
    return (
        <section className="painel-graficos" aria-labelledby="titulo-resumo-indicadores">
            <div className="resumo-cabecalho">
                <div><p className="etiqueta">PANORAMA DO ATENDIMENTO</p><h4 id="titulo-resumo-indicadores">Visão geral</h4></div>
                <p>{dataCurta(inicio)} a {dataCurta(fim)}<br /><span>{resumo.municipios.length} município(s) nos resultados</span></p>
            </div>
            <div className="grade-cartoes-indicadores">
                {cartoes.map((cartao) => <article className={`cartao-indicador ${cartao.classe}`} key={cartao.titulo} aria-label={cartao.titulo}>
                    <h5>{cartao.titulo}</h5><strong className="valor-indicador">{cartao.valor}</strong><p>{cartao.detalhe}</p>
                </article>)}
            </div>
            <div className="grade-graficos">
                <section className="grafico-cartao" aria-label="Distribuição por status">
                    <h5>Distribuição por status</h5>
                    <div className="distribuicao-status">
                        <div className="anel-status" aria-hidden="true">
                            <svg viewBox="0 0 120 120">
                                <circle cx="60" cy="60" r="46" pathLength="100" fill="none" stroke="#e5ece8" strokeWidth="14" />
                                {fatias.filter((item) => item.total > 0).map((item) => <circle key={item.id}
                                    cx="60" cy="60" r="46" pathLength="100" fill="none" strokeWidth="14" stroke={CORES_STATUS[item.id]}
                                    strokeDasharray={`${item.proporcao} ${100 - item.proporcao}`} strokeDashoffset={-item.inicio} transform="rotate(-90 60 60)" />)}
                            </svg>
                            <div><strong>{numero.format(resumo.total)}</strong><span>ocorrências</span></div>
                        </div>
                        <ul className="legenda-status">{fatias.map((item) => <li key={item.id}>
                            <span className="cor-legenda" style={{ background: CORES_STATUS[item.id] }} aria-hidden="true" />
                            <span>{item.nome}</span><strong>{numero.format(item.total)}</strong><small>{percentual.format(item.proporcao)}%</small>
                        </li>)}</ul>
                    </div>
                </section>
                <Barras titulo="Ocorrências por categoria" valores={resumo.categorias} />
                <Evolucao {...evolucao} />
                <Barras titulo="Ocorrências por município" valores={resumo.municipios} classe="grafico-municipios" />
            </div>
        </section>
    )
}
