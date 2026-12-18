import { correspondeBusca } from '../utils/buscaOcorrencias.ts'
import { obterEstadoDemo, salvarDemo, usuarioAtualDemo, desconectarPerfilDemo } from './estado.ts'
import { diaEmBrasilia } from './dados.ts'
import type { Ocorrencia, StatusOcorrencia, PontoOcorrencia, RegiaoOcorrencia } from '../services/ocorrencias'

class FalhaDemo extends Error {
    readonly status: number
    constructor(status: number, mensagem: string) { super(mensagem); this.status = status }
}
function falhar(status: number, mensagem: string): never { throw new FalhaDemo(status, mensagem) }
function resposta(dados: unknown, status = 200) {
    return new Response(status === 204 ? null : JSON.stringify(dados), {
        status, headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
}
function objeto(opcoes?: RequestInit): Record<string, unknown> {
    try {
        const valor: unknown = JSON.parse(typeof opcoes?.body === 'string' ? opcoes.body : '{}')
        if (typeof valor === 'object' && valor !== null && !Array.isArray(valor)) return valor as Record<string, unknown>
    } catch { /* Responde com o mesmo formato de erro dos demais campos inválidos. */ }
    return falhar(400, 'Confira os dados informados.')
}
function texto(valor: unknown, maximo: number, obrigatorio = false): string {
    const resultado = typeof valor === 'string' ? valor.trim() : ''
    if ((obrigatorio && !resultado) || resultado.length > maximo) falhar(400, 'Confira os campos informados.')
    return resultado
}
function inteiro(valor: unknown): number {
    const numero = Number(valor)
    if (!Number.isInteger(numero) || numero <= 0) falhar(400, 'Identificador inválido.')
    return numero
}
function proximo(itens: { id: number }[]) { return Math.max(0, ...itens.map((item) => item.id)) + 1 }

const transicoes: Record<StatusOcorrencia, StatusOcorrencia[]> = {
    ABERTA: ['EM_ANALISE', 'CANCELADA'], EM_ANALISE: ['EM_ANDAMENTO', 'CANCELADA'],
    EM_ANDAMENTO: ['RESOLVIDA', 'CANCELADA'], RESOLVIDA: [], CANCELADA: [],
}

export function responderDemo(endereco: string, opcoes?: RequestInit): Response {
    if (opcoes?.signal?.aborted) throw new DOMException('Consulta cancelada.', 'AbortError')
    try {
        const url = new URL(endereco, 'https://demonstracao.local')
        const caminho = url.pathname
        const metodo = (opcoes?.method ?? 'GET').toUpperCase()
        if (caminho === '/api/csrf') return resposta({ token: 'demonstracao-local', headerName: 'X-CSRF-TOKEN', parameterName: '_csrf' })
        if (caminho === '/api/auth/login' || (caminho === '/api/usuarios' && metodo === 'POST')) {
            return resposta({ detail: 'Na demonstração, escolha um dos perfis prontos.' }, 400)
        }
        if (caminho === '/api/usuarios/me') {
            const usuario = usuarioAtualDemo()
            return usuario ? resposta(usuario) : resposta({ detail: 'Escolha um perfil para explorar.' }, 401)
        }
        const estado = obterEstadoDemo()
        const usuario = usuarioAtualDemo()
        if (!estado || !usuario) return resposta({ detail: 'Escolha um perfil para explorar.' }, 401)
        const administrador = usuario.perfil === 'ADMIN'
        const exigirAdmin = () => { if (!administrador) falhar(403, 'Acesso restrito ao perfil administrador.') }
        if (!['GET', 'HEAD'].includes(metodo) && new Headers(opcoes?.headers).get('X-CSRF-TOKEN') !== 'demonstracao-local') {
            falhar(403, 'Não foi possível validar esta operação de demonstração.')
        }
        if (caminho === '/api/auth/logout' && metodo === 'POST') { desconectarPerfilDemo(); return resposta(null, 204) }
        const ocorrencia = (id: number) => {
            const item = estado.ocorrencias.find((registro) => registro.id === id)
            if (!item) return falhar(404, 'Ocorrência não encontrada.')
            if (!administrador && item.usuarioId !== usuario.id) falhar(403, 'Você só pode consultar suas ocorrências.')
            return item
        }
        const paginar = <T,>(itens: T[]) => {
            const pagina = Number(url.searchParams.get('page') ?? 0)
            const tamanho = Number(url.searchParams.get('size') ?? 10)
            if (!Number.isInteger(pagina) || pagina < 0 || !Number.isInteger(tamanho) || tamanho < 1 || tamanho > 100) {
                falhar(400, 'Página ou tamanho inválidos.')
            }
            const totalPaginas = Math.ceil(itens.length / tamanho)
            return { content: itens.slice(pagina * tamanho, (pagina + 1) * tamanho), pagina, tamanho,
                totalElementos: itens.length, totalPaginas, primeira: pagina === 0, ultima: pagina >= totalPaginas - 1 }
        }
        if (caminho === '/api/categorias/listar' && metodo === 'GET') return resposta(estado.categorias)
        const categoriaRota = /^\/api\/categorias\/(\d+)(\/ativar)?$/.exec(caminho)
        if (caminho === '/api/categorias/criar' || categoriaRota) {
            const categoria = categoriaRota ? estado.categorias.find((item) => item.id === Number(categoriaRota[1])) : undefined
            if (categoriaRota && !categoria) falhar(404, 'Categoria não encontrada.')
            if (metodo === 'GET' && categoria) return resposta(categoria)
            exigirAdmin()
            if (metodo === 'DELETE' && categoria) { categoria.ativo = false; salvarDemo(); return resposta(null, 204) }
            if (metodo === 'PATCH' && categoria && categoriaRota?.[2]) { categoria.ativo = true; salvarDemo(); return resposta(categoria) }
            if ((metodo === 'POST' && caminho.endsWith('/criar')) || (metodo === 'PUT' && categoria)) {
                const dados = objeto(opcoes)
                const nome = texto(dados.nome, 100, true)
                if (estado.categorias.some((item) => item.id !== categoria?.id && item.nome.toLocaleLowerCase() === nome.toLocaleLowerCase())) {
                    falhar(409, 'Já existe uma categoria com esse nome.')
                }
                const descricao = texto(dados.descricao, 2000) || null
                const atualizada = categoria ?? { id: proximo(estado.categorias), nome, descricao: null, ativo: true }
                atualizada.nome = nome
                atualizada.descricao = descricao
                if (!categoria) estado.categorias.push(atualizada)
                salvarDemo()
                return resposta(atualizada, categoria ? 200 : 201)
            }
        }
        if (caminho === '/api/usuarios/administracao/buscar' && metodo === 'POST') {
            exigirAdmin()
            const email = texto(objeto(opcoes).email, 254, true).toLowerCase()
            const pessoa = estado.usuarios.find((item) => item.email.toLowerCase() === email)
            return pessoa ? resposta(pessoa) : resposta({ detail: 'Pessoa não encontrada nos dados fictícios. Experimente marina@example.test.' }, 404)
        }
        const promocao = /^\/api\/usuarios\/administracao\/(\d+)\/promover$/.exec(caminho)
        if (promocao && metodo === 'PATCH') {
            exigirAdmin()
            const pessoa = estado.usuarios.find((item) => item.id === Number(promocao[1]))
            if (!pessoa) falhar(404, 'Pessoa não encontrada.')
            if (!pessoa.ativo) falhar(409, 'A conta está inativa.')
            pessoa.perfil = 'ADMIN'
            salvarDemo()
            return resposta(pessoa)
        }
        const pessoaRota = /^\/api\/usuarios\/(\d+)$/.exec(caminho)
        if (pessoaRota && metodo === 'GET') {
            const id = Number(pessoaRota[1])
            if (!administrador && id !== usuario.id) falhar(403, 'Você só pode consultar seu próprio cadastro.')
            const pessoa = estado.usuarios.find((item) => item.id === id)
            return pessoa ? resposta({ id: pessoa.id, nome: pessoa.nome, email: pessoa.email }) : resposta({ detail: 'Pessoa não encontrada.' }, 404)
        }
        const cepRota = /^\/api\/localizacoes\/cep\/(\d{8})$/.exec(caminho)
        if (cepRota && metodo === 'GET') {
            const local = estado.localizacoes.find((item) => item.cep === cepRota[1])
            if (!local) falhar(404, 'Na demonstração, use o CEP de exemplo 65000-001.')
            return resposta({ cep: local.cep, logradouro: local.logradouro, bairro: local.bairro, municipio: local.cidade, uf: local.uf })
        }
        if (caminho === '/api/localizacoes/buscar-endereco-detalhado' && metodo === 'GET') {
            const local = estado.localizacoes.find((item) => item.cep === url.searchParams.get('cep'))
            if (!local) return resposta([])
            const igual = (a: string | null, b: string | null) => (a ?? '').localeCompare(b ?? '', 'pt-BR', { sensitivity: 'base' }) === 0
            if (!igual(local.cidade, url.searchParams.get('municipio')) || !igual(local.logradouro, url.searchParams.get('logradouro'))
                || !igual(local.bairro, url.searchParams.get('bairro'))) return resposta([])
            const numero = url.searchParams.get('numero')?.trim() ?? ''
            const numeroLocalizado = Boolean(numero && numero === local.numero)
            return resposta([{ identificador: 'demo:' + local.id, municipio: local.cidade, latitude: local.latitude, longitude: local.longitude,
                numeroLocalizado, endereco: [local.logradouro, numeroLocalizado ? numero : '', local.bairro, local.cidade + ' - MA', 'CEP ' + local.cep].filter(Boolean).join(', ') }])
        }
        if (caminho === '/api/localizacoes' && metodo === 'POST') {
            const dados = objeto(opcoes)
            const latitude = Number(dados.latitude), longitude = Number(dados.longitude)
            if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -2.7992347 || latitude > -2.4033421
                || longitude < -44.4135926 || longitude > -44.0227282) falhar(400, 'Escolha um ponto na região do mapa.')
            const local = { id: proximo(estado.localizacoes), autorId: usuario.id, cidade: texto(dados.cidade, 100, true), uf: 'MA',
                latitude, longitude, logradouro: texto(dados.logradouro, 200) || null, numero: texto(dados.numero, 20) || null,
                complemento: texto(dados.complemento, 150) || null, bairro: texto(dados.bairro, 100) || null, cep: texto(dados.cep, 8) || null }
            estado.localizacoes.push(local)
            salvarDemo()
            return resposta({ id: local.id, cidade: local.cidade, uf: local.uf, latitude, longitude }, 201)
        }
        const localRota = /^\/api\/localizacoes\/(\d+)$/.exec(caminho)
        if (localRota && metodo === 'GET') {
            const local = estado.localizacoes.find((item) => item.id === Number(localRota[1]))
            if (!local) falhar(404, 'Localização não encontrada.')
            if (!administrador && local.autorId !== usuario.id) falhar(403, 'Localização restrita ao autor.')
            return resposta({ id: local.id, cidade: local.cidade, uf: local.uf, latitude: local.latitude, longitude: local.longitude,
                logradouro: local.logradouro, numero: local.numero, complemento: local.complemento, bairro: local.bairro, cep: local.cep })
        }
        if (caminho === '/api/ocorrencias/listar' && metodo === 'GET') {
            const busca = url.searchParams.get('busca') ?? ''
            if (busca.length > 200) falhar(400, 'A busca deve ter até 200 caracteres.')
            const autor = url.searchParams.get('usuarioId')
            if (!administrador && autor && Number(autor) !== usuario.id) falhar(403, 'Você só pode consultar suas ocorrências.')
            const itens = estado.ocorrencias.filter((item) => (administrador || item.usuarioId === usuario.id)
                && (!autor || item.usuarioId === Number(autor))
                && correspondeBusca(item.titulo, item.id, busca)
                && (!url.searchParams.get('categoriaId') || item.categoriaId === Number(url.searchParams.get('categoriaId')))
                && (!url.searchParams.get('status') || item.status === url.searchParams.get('status')))
                .sort((a, b) => Date.parse(b.criadoEm) - Date.parse(a.criadoEm) || b.id - a.id)
            return resposta(paginar(itens))
        }
        if (caminho === '/api/ocorrencias/criar' && metodo === 'POST') {
            const dados = objeto(opcoes)
            const conteudo = { titulo: texto(dados.titulo, 200, true), descricao: texto(dados.descricao, 10000, true),
                categoriaId: inteiro(dados.categoriaId), localizacaoId: inteiro(dados.localizacaoId) }
            const chave = new Headers(opcoes?.headers).get('Idempotency-Key')
            if (!chave?.trim() || chave.length > 100) falhar(400, 'Não foi possível identificar o envio.')
            const assinatura = JSON.stringify(conteudo)
            const anterior = estado.idempotencias.find((item) => item.usuarioId === usuario.id && item.chave === chave)
            if (anterior) {
                if (anterior.assinatura !== assinatura) falhar(409, 'Esta chave de idempotência já foi usada com outros dados')
                return resposta(ocorrencia(anterior.ocorrenciaId), 201)
            }
            const categoria = estado.categorias.find((item) => item.id === conteudo.categoriaId)
            if (!categoria) falhar(404, 'Categoria não encontrada.')
            if (!categoria.ativo) falhar(409, 'A categoria está inativa')
            const local = estado.localizacoes.find((item) => item.id === conteudo.localizacaoId)
            if (!local) falhar(404, 'Localização não encontrada.')
            if (!administrador && local.autorId !== usuario.id) falhar(403, 'Você não pode usar esta localização.')
            const agora = new Date().toISOString()
            const criada: Ocorrencia = { ...conteudo, id: proximo(estado.ocorrencias), usuarioId: usuario.id,
                status: 'ABERTA', criadoEm: agora, atualizadoEm: agora }
            estado.ocorrencias.push(criada)
            estado.historico.push({ id: proximo(estado.historico), ocorrenciaId: criada.id, usuarioId: usuario.id,
                statusAnterior: null, statusNovo: 'ABERTA', observacao: 'Ocorrência criada', alteradoEm: agora })
            estado.idempotencias.push({ usuarioId: usuario.id, chave, assinatura, ocorrenciaId: criada.id })
            salvarDemo()
            return resposta(criada, 201)
        }
        const historicoRota = /^\/api\/ocorrencias\/(\d+)\/historico$/.exec(caminho)
        if (historicoRota && metodo === 'GET') {
            const item = ocorrencia(Number(historicoRota[1]))
            return resposta(paginar(estado.historico.filter((registro) => registro.ocorrenciaId === item.id)))
        }
        const statusRota = /^\/api\/ocorrencias\/(\d+)\/status$/.exec(caminho)
        if (statusRota && metodo === 'PATCH') {
            exigirAdmin()
            const item = ocorrencia(Number(statusRota[1]))
            const dados = objeto(opcoes)
            const destino = String(dados.status) as StatusOcorrencia
            if (!Object.hasOwn(transicoes, destino)) falhar(400, 'Status inválido.')
            if (!transicoes[item.status].includes(destino)) falhar(409, 'Esta transição de status não é permitida.')
            const observacao = texto(dados.observacao, 2000) || null
            const anterior = item.status
            item.status = destino
            item.atualizadoEm = new Date().toISOString()
            estado.historico.push({ id: proximo(estado.historico), ocorrenciaId: item.id, usuarioId: usuario.id,
                statusAnterior: anterior, statusNovo: destino, observacao, alteradoEm: item.atualizadoEm })
            salvarDemo()
            return resposta(item)
        }
        if (caminho === '/api/ocorrencias/administracao/pontos' && metodo === 'GET') {
            exigirAdmin()
            const inicio = url.searchParams.get('inicio') ?? '', fim = url.searchParams.get('fim') ?? ''
            if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio) || !/^\d{4}-\d{2}-\d{2}$/.test(fim) || inicio > fim) falhar(400, 'Período inválido.')
            const pontos: PontoOcorrencia[] = estado.ocorrencias.filter((item) => {
                const dia = diaEmBrasilia(item.criadoEm)
                return dia >= inicio && dia <= fim
            }).map((item) => {
                const local = estado.localizacoes.find((l) => l.id === item.localizacaoId)!
                return { ocorrenciaId: item.id, latitude: local.latitude, longitude: local.longitude, cidade: local.cidade,
                    categoriaId: item.categoriaId, categoriaNome: estado.categorias.find((c) => c.id === item.categoriaId)!.nome, status: item.status, criadoEm: item.criadoEm }
            })
            return resposta(pontos)
        }
        if (caminho === '/api/ocorrencias/mapa' && metodo === 'GET') {
            exigirAdmin()
            const limites = ['latitudeMin', 'latitudeMax', 'longitudeMin', 'longitudeMax'].map((nome) => Number(url.searchParams.get(nome)))
            if (!limites.every(Number.isFinite) || limites[0] > limites[1] || limites[2] > limites[3]) falhar(400, 'Área inválida.')
            const grupos = new Map<string, RegiaoOcorrencia>()
            for (const item of estado.ocorrencias) {
                const local = estado.localizacoes.find((l) => l.id === item.localizacaoId)!
                if (local.latitude < limites[0] || local.latitude > limites[1] || local.longitude < limites[2] || local.longitude > limites[3]) continue
                const lat = Math.floor(local.latitude / 0.0045), lon = Math.floor(local.longitude / 0.0045)
                const regiaoId = lat + ':' + lon, chave = regiaoId + ':' + item.categoriaId + ':' + item.status
                const grupo = grupos.get(chave)
                if (grupo) grupo.quantidade++
                else grupos.set(chave, { regiaoId, latitudeCentro: (lat + 0.5) * 0.0045, longitudeCentro: (lon + 0.5) * 0.0045,
                    categoriaId: item.categoriaId, categoriaNome: estado.categorias.find((c) => c.id === item.categoriaId)!.nome,
                    status: item.status, quantidade: 1 })
            }
            return resposta([...grupos.values()])
        }
        const detalheRota = /^\/api\/ocorrencias\/(\d+)$/.exec(caminho)
        if (detalheRota && metodo === 'GET') return resposta(ocorrencia(Number(detalheRota[1])))
        return resposta({ detail: 'Esta operação não está disponível na demonstração.' }, 404)
    } catch (erro) {
        if (erro instanceof FalhaDemo) return resposta({ detail: erro.message }, erro.status)
        throw erro
    }
}
