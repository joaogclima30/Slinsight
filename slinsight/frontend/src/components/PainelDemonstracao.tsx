import { useEffect, useRef, useState } from 'react'
import type { UsuarioAutenticado } from '../services/auth'

type Props = {
    perfil?: UsuarioAutenticado['perfil']
    aoTrocar: (perfil: UsuarioAutenticado['perfil']) => void
    aoReiniciar: () => void
    aoSair: () => void
}

export default function PainelDemonstracao({ perfil, aoTrocar, aoReiniciar, aoSair }: Props) {
    const [confirmando, setConfirmando] = useState(false)
    const confirmacao = useRef<HTMLDivElement>(null)
    const botaoReiniciar = useRef<HTMLButtonElement>(null)
    useEffect(() => { if (confirmando) confirmacao.current?.focus() }, [confirmando])

    return (
        <aside className="painel-demo" aria-label="Controles da demonstração">
            <strong>Demonstração · dados fictícios</strong>
            <p>As alterações ficam apenas nesta aba e são descartadas ao sair da demonstração.</p>
            <div className="acoes-conta">
                <button type="button" className="botao-secundario" disabled={perfil === 'CIDADAO'}
                    onClick={() => { setConfirmando(false); aoTrocar('CIDADAO') }}>Usar perfil cidadão</button>
                <button type="button" className="botao-secundario" disabled={perfil === 'ADMIN'}
                    onClick={() => { setConfirmando(false); aoTrocar('ADMIN') }}>Usar perfil administrador</button>
            </div>
            {perfil === 'ADMIN' && <p className="ajuda-campo">
                Para testar uma promoção, procure <strong>marina@example.test</strong> na seção Administradores.
            </p>}
            <div className="acoes-conta">
                <button ref={botaoReiniciar} type="button" className="botao-secundario"
                    onClick={() => setConfirmando(true)}>Reiniciar demonstração</button>
                <button type="button" className="botao-secundario" onClick={aoSair}>Sair da demonstração</button>
            </div>
            {confirmando && (
                <div ref={confirmacao} className="confirmacao-local" role="group"
                    aria-label="Confirmar reinício da demonstração" tabIndex={-1}>
                    <p>Voltar aos dados de exemplo? As alterações feitas nesta demonstração serão descartadas.</p>
                    <div className="acoes-conta">
                        <button type="button" onClick={() => { setConfirmando(false); aoReiniciar() }}>Reiniciar dados fictícios</button>
                        <button type="button" className="botao-secundario"
                            onClick={() => { setConfirmando(false); botaoReiniciar.current?.focus() }}>Cancelar</button>
                    </div>
                </div>
            )}
        </aside>
    )
}
