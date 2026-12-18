import type { PontoOcorrencia, StatusOcorrencia } from '../services/ocorrencias.ts'

export const NOMES_STATUS: Record<StatusOcorrencia, string> = {
    ABERTA: 'Aberta', EM_ANALISE: 'Em análise', EM_ANDAMENTO: 'Em andamento', RESOLVIDA: 'Resolvida', CANCELADA: 'Cancelada',
}
export const CORES_STATUS: Record<StatusOcorrencia, string> = {
    ABERTA: '#be7b1f', EM_ANALISE: '#4d78a5', EM_ANDAMENTO: '#8060a0', RESOLVIDA: '#237663', CANCELADA: '#7b8580',
}
export type Contagem = { nome: string; total: number }

export function resumirIndicadores(pontos: PontoOcorrencia[]) {
    const status = Object.entries(NOMES_STATUS).map(([id, nome]) => ({ id: id as StatusOcorrencia, nome, total: 0 }))
    const categorias = new Map<string, number>()
    const municipios = new Map<string, number>()
    for (const ponto of pontos) {
        status.find((item) => item.id === ponto.status)!.total++
        categorias.set(ponto.categoriaNome, (categorias.get(ponto.categoriaNome) ?? 0) + 1)
        municipios.set(ponto.cidade, (municipios.get(ponto.cidade) ?? 0) + 1)
    }
    const total = pontos.length
    const resolvidas = status.find((item) => item.id === 'RESOLVIDA')!.total
    const canceladas = status.find((item) => item.id === 'CANCELADA')!.total
    const ordenar = (valores: Map<string, number>): Contagem[] => [...valores].map(([nome, total]) => ({ nome, total }))
        .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'))
    return { total, resolvidas, pendentes: total - resolvidas - canceladas, taxaResolucao: total ? resolvidas * 100 / total : 0,
        status, categorias: ordenar(categorias), municipios: ordenar(municipios) }
}

const DIA = 86_400_000
const formatoDia = new Intl.DateTimeFormat('en', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
function calendario(ano: number, mes = 0, dia = 1) {
    const data = new Date(0)
    data.setUTCFullYear(ano, mes, dia)
    data.setUTCHours(0, 0, 0, 0)
    return data.getTime()
}
function diaBrasilia(instante: string): number | null {
    const data = new Date(instante)
    if (!Number.isFinite(data.getTime())) return null
    const partes = formatoDia.formatToParts(data)
    const valor = (tipo: string) => Number(partes.find((parte) => parte.type === tipo)?.value)
    return calendario(valor('year'), valor('month') - 1, valor('day'))
}
export type IntervaloRegistros = { inicio: string; fim: string; rotulo: string; total: number }

export function construirEvolucao(pontos: PontoOcorrencia[], inicio: string, fim: string) {
    const primeiro = Date.parse(inicio + 'T00:00:00Z'), ultimo = Date.parse(fim + 'T00:00:00Z')
    if (!Number.isFinite(primeiro) || !Number.isFinite(ultimo) || ultimo < primeiro) throw new Error('Período inválido.')
    const dias = (ultimo - primeiro) / DIA + 1
    const modo = dias <= 31 ? 'dia' : dias <= 180 ? 'semana' : dias <= 1096 ? 'mês' : 'ano'
    const passoAnos = Math.max(1, Math.ceil((new Date(ultimo).getUTCFullYear() - new Date(primeiro).getUTCFullYear() + 1) / 36))
    const unidade = modo === 'ano' && passoAnos > 1 ? `blocos de ${passoAnos} anos` : modo
    const intervalos: IntervaloRegistros[] = []
    const limites: { inicio: number; fim: number }[] = []
    const iso = (data: number) => new Date(data).toISOString().slice(0, 10)
    for (let atual = primeiro; atual <= ultimo;) {
        const data = new Date(atual)
        const proximo = modo === 'dia' ? atual + DIA : modo === 'semana' ? atual + 7 * DIA
            : modo === 'mês' ? calendario(data.getUTCFullYear(), data.getUTCMonth() + 1)
            : calendario(data.getUTCFullYear() + passoAnos)
        const fimIntervalo = Math.min(ultimo, proximo - DIA)
        const de = iso(atual), ate = iso(fimIntervalo)
        const rotulo = modo === 'ano' ? de.slice(0, 4) + (de.slice(0, 4) === ate.slice(0, 4) ? '' : '–' + ate.slice(0, 4))
            : modo === 'mês' ? de.slice(5, 7) + '/' + de.slice(0, 4) : de.slice(8) + '/' + de.slice(5, 7)
        intervalos.push({ inicio: de, fim: ate, rotulo, total: 0 })
        limites.push({ inicio: atual, fim: fimIntervalo })
        atual = proximo
    }
    let semData = 0
    for (const ponto of pontos) {
        const dia = diaBrasilia(ponto.criadoEm)
        if (dia === null) { semData++; continue }
        const indice = limites.findIndex((limite) => dia >= limite.inicio && dia <= limite.fim)
        if (indice >= 0) intervalos[indice].total++
    }
    return { intervalos, unidade, semData }
}
