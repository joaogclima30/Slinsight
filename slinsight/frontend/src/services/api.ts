import { demonstracaoAtiva, geracaoDemo, SOMENTE_DEMONSTRACAO } from '../demo/estado.ts'

export const EVENTO_RESPOSTA_API = 'slinsight:resposta-api'

export async function requisitarApi(url: string, opcoes?: RequestInit): Promise<Response> {
    const usarDemonstracao = demonstracaoAtiva() || SOMENTE_DEMONSTRACAO
    const geracao = geracaoDemo()
    let resposta: Response
    if (usarDemonstracao) {
        const { responderDemo } = await import('../demo/api.ts')
        if (geracao !== geracaoDemo()) throw new DOMException('Demonstração alterada.', 'AbortError')
        resposta = responderDemo(url, opcoes)
    } else {
        resposta = await fetch(url, opcoes)
    }
    const caminho = url.split('?')[0]
    const naoRevalidar = [
        '/api/usuarios/me', '/api/csrf', '/api/auth/login', '/api/auth/logout', '/api/usuarios',
    ]
    if (!naoRevalidar.includes(caminho) || (caminho === '/api/csrf' && !resposta.ok)) {
        window.dispatchEvent(new Event(EVENTO_RESPOSTA_API))
    }
    return resposta
}
