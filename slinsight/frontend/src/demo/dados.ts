import type { UsuarioAutenticado } from '../services/auth'
import type { Categoria } from '../services/categorias'
import type { LocalizacaoDetalhada } from '../services/localizacoes'
import type { HistoricoStatus, Ocorrencia, StatusOcorrencia } from '../services/ocorrencias'

export type UsuarioDemo = UsuarioAutenticado & { ativo: boolean }
export type LocalizacaoDemo = LocalizacaoDetalhada & { autorId: number }
export type EstadoDemo = {
    versao: 1
    usuarioId: number | null
    usuarios: UsuarioDemo[]
    categorias: Categoria[]
    localizacoes: LocalizacaoDemo[]
    ocorrencias: Ocorrencia[]
    historico: HistoricoStatus[]
    idempotencias: { usuarioId: number; chave: string; assinatura: string; ocorrenciaId: number }[]
}

export function diaEmBrasilia(instante: string | Date): string {
    const partes = new Intl.DateTimeFormat('en', {
        timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date(instante))
    const valor = (tipo: string) => partes.find((parte) => parte.type === tipo)?.value
    return valor('year') + '-' + valor('month') + '-' + valor('day')
}

// Endereços e CEPs inventados, exclusivos da demonstração local.
export const MUNICIPIOS_DEMO = [
    { cidade: 'São Luís', cep: '65000001', latitude: -2.636265, longitude: -44.272003 },
    { cidade: 'São José de Ribamar', cep: '65110001', latitude: -2.552, longitude: -44.069 },
    { cidade: 'Paço do Lumiar', cep: '65130001', latitude: -2.532, longitude: -44.108 },
    { cidade: 'Raposa', cep: '65138001', latitude: -2.425, longitude: -44.103 },
] as const

type Exemplo = { titulo: string; descricao: string; categoriaId: number }
const exemplos: Exemplo[][] = [
    [
        { titulo: 'Lâmpada apagada na rua', descricao: 'Um poste deixou de iluminar a passagem de pedestres à noite.', categoriaId: 1 },
        { titulo: 'Buraco reparado na avenida', descricao: 'O reparo do asfalto foi concluído e a passagem está liberada.', categoriaId: 2 },
        { titulo: 'Limpeza de ponto de descarte', descricao: 'Resíduos acumulados aguardam avaliação para retirada.', categoriaId: 3 },
        { titulo: 'Bueiro obstruído na rua', descricao: 'A equipe iniciou a desobstrução para melhorar o escoamento.', categoriaId: 4 },
        { titulo: 'Galho na calçada', descricao: 'A vistoria identificou que o galho já havia sido retirado.', categoriaId: 5 },
    ],
    [
        { titulo: 'Poste apagado na praça', descricao: 'A iluminação do espaço de convivência precisa de vistoria.', categoriaId: 1 },
        { titulo: 'Coleta de resíduos concluída', descricao: 'Os resíduos foram recolhidos e o espaço foi limpo.', categoriaId: 3 },
        { titulo: 'Buraco próximo ao cruzamento', descricao: 'Um trecho do pavimento está danificado e exige avaliação.', categoriaId: 2 },
        { titulo: 'Calçada com piso irregular', descricao: 'O nivelamento do passeio está sendo realizado pela equipe.', categoriaId: 6 },
        { titulo: 'Alagamento registrado em duplicidade', descricao: 'A solicitação repete outro atendimento já aberto para o mesmo ponto.', categoriaId: 4 },
    ],
    [
        { titulo: 'Lixo acumulado na travessa', descricao: 'Moradores solicitaram a retirada de resíduos do passeio.', categoriaId: 3 },
        { titulo: 'Drenagem da rua recuperada', descricao: 'O canal foi desobstruído e o escoamento foi restabelecido.', categoriaId: 4 },
        { titulo: 'Lâmpada piscando na avenida', descricao: 'A iluminação apresenta falhas e aguarda diagnóstico.', categoriaId: 1 },
        { titulo: 'Árvore precisando de poda', descricao: 'A poda preventiva foi programada e está em execução.', categoriaId: 5 },
        { titulo: 'Pedido repetido de reparo', descricao: 'Outro protocolo já acompanha o reparo desse trecho.', categoriaId: 2 },
    ],
    [
        { titulo: 'Calçada com passagem bloqueada', descricao: 'Um obstáculo dificulta a passagem de pessoas com mobilidade reduzida.', categoriaId: 6 },
        { titulo: 'Poda preventiva concluída', descricao: 'A equipe realizou a poda e retirou os galhos do passeio.', categoriaId: 5 },
        { titulo: 'Descarte de resíduos na via', descricao: 'Um ponto de descarte irregular está sob avaliação.', categoriaId: 3 },
        { titulo: 'Manutenção da iluminação', descricao: 'A equipe está substituindo componentes da iluminação.', categoriaId: 1 },
        { titulo: 'Reparo duplicado na via', descricao: 'O pedido foi associado a outro atendimento do mesmo trecho.', categoriaId: 2 },
    ],
]
const caminhos: StatusOcorrencia[][] = [
    ['ABERTA'], ['ABERTA', 'EM_ANALISE', 'EM_ANDAMENTO', 'RESOLVIDA'],
    ['ABERTA', 'EM_ANALISE'], ['ABERTA', 'EM_ANALISE', 'EM_ANDAMENTO'],
    ['ABERTA', 'EM_ANALISE', 'CANCELADA'],
]

export function criarDadosDemo(agora = new Date()): EstadoDemo {
    const dia = diaEmBrasilia(agora)
    const inicioMes = Date.parse(dia.slice(0, 7) + '-01T00:00:00-03:00')
    const decorrido = agora.getTime() - inicioMes
    const localizacoes: LocalizacaoDemo[] = []
    const ocorrencias: Ocorrencia[] = []
    const historico: HistoricoStatus[] = []
    const logradouros = ['Rua de Exemplo', 'Avenida de Exemplo', 'Travessa de Exemplo', 'Alameda de Exemplo', 'Rua da Demonstração']

    MUNICIPIOS_DEMO.forEach((municipio, cidadeIndice) => {
        exemplos[cidadeIndice].forEach((exemplo, indice) => {
            const id = cidadeIndice * 5 + indice + 1
            const autorId = indice === 2 || indice === 4 ? 103 : 101
            // Três registros por município no mês atual e dois no anterior, inclusive em janeiro.
            const criado = indice < 3
                ? inicioMes + decorrido * (0.1 + indice * 0.15 + cidadeIndice * 0.02)
                : Date.UTC(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)) - 2, indice === 3 ? 10 : 20, 15)
            const atualizado = indice === 0 ? criado : indice < 3
                ? inicioMes + decorrido * (0.75 + cidadeIndice * 0.02)
                : criado + 2 * 86_400_000
            const caminho = caminhos[indice]
            localizacoes.push({
                id, autorId, cidade: municipio.cidade, uf: 'MA',
                latitude: municipio.latitude + indice * 0.0003, longitude: municipio.longitude + indice * 0.0003,
                logradouro: logradouros[indice], numero: indice === 2 ? null : String(15 + indice * 5),
                complemento: null, bairro: 'Bairro Demonstrativo', cep: String(Number(municipio.cep) + indice),
            })
            ocorrencias.push({
                id, titulo: exemplo.titulo, descricao: `Demonstração fictícia em ${municipio.cidade}: ${exemplo.descricao}`,
                usuarioId: autorId, categoriaId: exemplo.categoriaId, localizacaoId: id,
                status: caminho[caminho.length - 1], criadoEm: new Date(criado).toISOString(), atualizadoEm: new Date(atualizado).toISOString(),
            })
            caminho.forEach((statusNovo, etapa) => {
                const observacao = etapa === 0 ? 'Ocorrência criada' : statusNovo === 'EM_ANALISE'
                    ? 'Solicitação recebida. Equipe avaliando o local fictício.'
                    : statusNovo === 'EM_ANDAMENTO' ? 'Atendimento iniciado pela equipe da demonstração.'
                    : statusNovo === 'RESOLVIDA' ? exemplo.descricao
                    : indice === 4 && cidadeIndice === 0 ? 'Vistoria fictícia: o problema já havia sido resolvido.'
                    : 'Pedido duplicado. Acompanhamento mantido no atendimento original fictício.'
                historico.push({
                    id: historico.length + 1, ocorrenciaId: id, usuarioId: etapa === 0 ? autorId : 102,
                    statusAnterior: etapa === 0 ? null : caminho[etapa - 1], statusNovo, observacao,
                    alteradoEm: new Date(criado + (atualizado - criado) * etapa / Math.max(1, caminho.length - 1)).toISOString(),
                })
            })
        })
    })
    return {
        versao: 1, usuarioId: null,
        usuarios: [
            { id: 101, nome: 'Ana Exemplo', email: 'ana@example.test', perfil: 'CIDADAO', ativo: true },
            { id: 102, nome: 'Rafael Exemplo', email: 'rafael@example.test', perfil: 'ADMIN', ativo: true },
            { id: 103, nome: 'Marina Exemplo', email: 'marina@example.test', perfil: 'CIDADAO', ativo: true },
        ],
        categorias: [
            { id: 1, nome: 'Iluminação pública', descricao: 'Postes e lâmpadas apagadas.', ativo: true },
            { id: 2, nome: 'Buracos e pavimentação', descricao: 'Problemas no asfalto e nas vias.', ativo: true },
            { id: 3, nome: 'Lixo e limpeza urbana', descricao: 'Descarte irregular e limpeza.', ativo: true },
            { id: 4, nome: 'Alagamentos e drenagem', descricao: 'Bueiros obstruídos e falhas no escoamento.', ativo: true },
            { id: 5, nome: 'Árvores e poda', descricao: 'Poda e manutenção da arborização.', ativo: true },
            { id: 6, nome: 'Calçadas e acessibilidade', descricao: 'Passeios danificados e barreiras à circulação.', ativo: true },
        ],
        localizacoes, ocorrencias, historico, idempotencias: [],
    }
}
