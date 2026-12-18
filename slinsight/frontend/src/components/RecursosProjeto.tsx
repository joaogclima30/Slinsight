const recursos = [
    { tipo: 'PARA O CIDADÃO', numero: '01', titulo: 'Registre e acompanhe',
        descricao: 'Informe o endereço, confira o ponto no mapa e mantenha suas solicitações em um só lugar.',
        itens: ['Busca por título, protocolo e status', 'Histórico de cada etapa do atendimento'] },
    { tipo: 'PARA A ADMINISTRAÇÃO', numero: '02', titulo: 'Organize o atendimento',
        descricao: 'Trabalhe com uma fila de ocorrências e registre as atualizações com observações.',
        itens: ['Gestão de categorias e administradores', 'Acesso aos detalhes para atender cada caso'] },
    { tipo: 'PARA ENTENDER A REGIÃO', numero: '03', titulo: 'Transforme registros em visão',
        descricao: 'Consulte mapas e indicadores administrativos para entender a distribuição das demandas.',
        itens: ['Gráficos por período, status e categoria', 'Mapas e filtros dos quatro municípios'] },
]

export default function RecursosProjeto() {
    return (
        <>
            <section className="recursos-projeto" id="funcionalidades-projeto" aria-labelledby="titulo-recursos">
                <div className="titulo-recursos"><div><p className="etiqueta">DO REGISTRO AO ACOMPANHAMENTO</p>
                    <h2 id="titulo-recursos">Cada ocorrência tem um caminho.</h2></div>
                    <p>O cidadão vê suas solicitações.<br />A administração conecta o atendimento à região.</p>
                </div>
                <div className="grade-recursos-projeto">{recursos.map((recurso) => (
                    <article key={recurso.numero}>
                        <div className="topo-recurso"><span>{recurso.tipo}</span><strong aria-hidden="true">{recurso.numero}</strong></div>
                        <h3>{recurso.titulo}</h3><p>{recurso.descricao}</p>
                        <ul>{recurso.itens.map((item) => <li key={item}>{item}</li>)}</ul>
                    </article>
                ))}</div>
                <section className="como-funciona-projeto" aria-labelledby="titulo-como-funciona">
                    <h3 id="titulo-como-funciona">Como funciona</h3>
                    <ol>
                        <li><strong>1. Conte o que aconteceu</strong><span>Escolha a categoria e descreva o problema.</span></li>
                        <li><strong>2. Confirme o lugar</strong><span>Busque o endereço e confira o ponto no mapa.</span></li>
                        <li><strong>3. Acompanhe a evolução</strong><span>Consulte o status e o histórico da ocorrência.</span></li>
                    </ol>
                </section>
            </section>
            <footer className="rodape-projeto">
                <p>SL Insight <span>· Desenvolvido por João Gabriel</span></p>
                <p>React · TypeScript · Spring Boot · PostgreSQL</p>
            </footer>
        </>
    )
}
