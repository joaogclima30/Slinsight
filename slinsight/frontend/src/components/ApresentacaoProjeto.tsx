export const CODIGO_PROJETO = 'https://github.com/joaogclima30/Slinsight'

export default function ApresentacaoProjeto() {
    return (
        <>
            <header className="cabecalho-projeto">
                <div className="identidade-projeto"><span className="simbolo-projeto" aria-hidden="true">SL</span>
                    <div><strong>SL INSIGHT</strong><span>PROJETO DE PORTFÓLIO</span></div>
                </div>
                <nav aria-label="Navegação do projeto">
                    <a className="atalho-recursos" href="#funcionalidades-projeto">Funcionalidades</a>
                    <a className="link-codigo" href={CODIGO_PROJETO} target="_blank" rel="noopener noreferrer">
                        Ver código no GitHub <span aria-hidden="true">↗</span>
                    </a>
                </nav>
            </header>
            <section className="intro-projeto" aria-labelledby="titulo-projeto">
                <p className="etiqueta">TECNOLOGIA CÍVICA · SÃO LUÍS E REGIÃO</p>
                <h1 id="titulo-projeto">Uma cidade melhor começa com você.</h1>
                <p className="descricao-projeto">Da lâmpada apagada ao buraco na rua: registre o problema,
                    confirme o local no mapa e acompanhe cada etapa do atendimento.</p>
                <div className="destaques-projeto" aria-label="Sobre a plataforma">
                    <div><strong>4</strong><span>municípios atendidos</span></div>
                    <div><strong>2</strong><span>perfis de acesso</span></div>
                    <div><strong>1</strong><span>histórico para acompanhar</span></div>
                </div>
                <div className="cobertura-projeto">
                    <span className="ponto-cobertura" aria-hidden="true" />
                    <p>São Luís · São José de Ribamar<br />Paço do Lumiar · Raposa</p>
                </div>
            </section>
        </>
    )
}
