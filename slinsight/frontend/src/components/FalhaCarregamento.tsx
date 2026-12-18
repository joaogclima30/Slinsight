import { ErroApi, podeRepetirLeitura } from '../services/erros'

type Props = {
    erro: Error
    aoTentarNovamente: () => void
    aoSessaoExpirada: () => void
    rotulo?: string
}

export default function FalhaCarregamento({
    erro, aoTentarNovamente, aoSessaoExpirada, rotulo = 'Tentar novamente',
}: Props) {
    return (
        <div>
            <p className="mensagem-erro" role="alert">{erro.message}</p>
            {erro instanceof ErroApi && erro.status === 401 && (
                <button type="button" onClick={aoSessaoExpirada}>Voltar ao login</button>
            )}
            {podeRepetirLeitura(erro) && (
                <button type="button" className="botao-secundario" onClick={aoTentarNovamente}>
                    {rotulo}
                </button>
            )}
        </div>
    )
}
