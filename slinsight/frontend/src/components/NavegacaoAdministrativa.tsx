export type TelaPainel =
    | 'lista'
    | 'fila'
    | 'indicadores'
    | 'mapa'
    | 'categorias'
    | 'administradores'

const secoes: { tela: TelaPainel; rotulo: string }[] = [
    { tela: 'lista', rotulo: 'Minhas ocorrências' },
    { tela: 'fila', rotulo: 'Fila administrativa' },
    { tela: 'indicadores', rotulo: 'Indicadores e pontos' },
    { tela: 'mapa', rotulo: 'Mapa regional' },
    { tela: 'categorias', rotulo: 'Categorias' },
    { tela: 'administradores', rotulo: 'Administradores' },
]

type Props = {
    atual: TelaPainel
    bloqueado: boolean
    aoSelecionar: (tela: TelaPainel) => void
}

export default function NavegacaoAdministrativa({ atual, bloqueado, aoSelecionar }: Props) {
    return (
        <nav className="navegacao-administrativa" aria-label="Navegação administrativa">
            <p className="titulo-menu">Painel administrativo</p>
            <ul>
                {secoes.map(({ tela, rotulo }) => (
                    <li key={tela}>
                        <button type="button" className="botao-secundario"
                            aria-current={atual === tela ? 'page' : undefined}
                            disabled={bloqueado} onClick={() => aoSelecionar(tela)}>
                            <span>{rotulo}</span>
                            {atual === tela && <span className="indicacao-atual" aria-hidden="true">Atual</span>}
                        </button>
                    </li>
                ))}
            </ul>
        </nav>
    )
}
