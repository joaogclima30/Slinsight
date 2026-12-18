import TituloPagina from './TituloPagina'
import type { UsuarioAutenticado } from '../services/auth'

type Props = { aoEntrar: (perfil: UsuarioAutenticado['perfil']) => void; bloqueado?: boolean; somente?: boolean }

export default function EntradaDemonstracao({ aoEntrar, bloqueado = false, somente = false }: Props) {
    return (
        <section className={`entrada-demo${somente ? ' entrada-demo-principal' : ''}`} aria-labelledby="titulo-entrada-demo">
            {somente && <p className="selo-demonstracao">DEMONSTRAÇÃO INTERATIVA</p>}
            {somente
                ? <TituloPagina nivel="h2" id="titulo-entrada-demo" rolarAoFocar={false}>Conheça o SL Insight</TituloPagina>
                : <h3 id="titulo-entrada-demo">Conheça a demonstração</h3>}
            <p>Explore o registro e o atendimento de ocorrências com dados fictícios, sem cadastro.</p>
            {somente && <ul className="perfis-demonstracao">
                <li><strong>Cidadão</strong><span>Registre uma ocorrência e acompanhe o histórico.</span></li>
                <li><strong>Administrador</strong><span>Organize a fila, atualize status e explore os indicadores.</span></li>
            </ul>}
            <div className="acoes-conta">
                <button type="button" disabled={bloqueado} onClick={() => aoEntrar('CIDADAO')}>Explorar como cidadão</button>
                <button type="button" className="botao-secundario" disabled={bloqueado}
                    onClick={() => aoEntrar('ADMIN')}>Explorar como administrador</button>
            </div>
            <p className="ajuda-campo">Você pode trocar de perfil e reiniciar a experiência quando quiser.
                Use informações fictícias: esta é uma apresentação do projeto.</p>
        </section>
    )
}
