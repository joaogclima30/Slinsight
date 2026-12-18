import { test } from 'node:test'
import assert from 'node:assert/strict'
import { construirEvolucao, resumirIndicadores } from '../src/utils/indicadores.ts'
import { criarDadosDemo } from '../src/demo/dados.ts'
import type { PontoOcorrencia } from '../src/services/ocorrencias.ts'

function exemplo(criadoEm: string): PontoOcorrencia {
    return { ocorrenciaId: 1, latitude: -2.6, longitude: -44.2, cidade: 'São Luís', categoriaId: 1, categoriaNome: 'Iluminação', status: 'ABERTA', criadoEm }
}
function pontosDemo() {
    const dados = criarDadosDemo(new Date('2026-12-14T18:00:00-03:00'))
    return dados.ocorrencias.map((item): PontoOcorrencia => {
        const local = dados.localizacoes.find((local) => local.id === item.localizacaoId)!
        return { ocorrenciaId: item.id, latitude: local.latitude, longitude: local.longitude, cidade: local.cidade,
            categoriaId: item.categoriaId, categoriaNome: dados.categorias.find((categoria) => categoria.id === item.categoriaId)!.nome,
            status: item.status, criadoEm: item.criadoEm }
    })
}
test('os cartões e distribuições usam todos os registros filtrados, inclusive cancelados no denominador', () => {
    const pontos = pontosDemo()
    const resumo = resumirIndicadores(pontos)
    assert.equal(resumo.total, 20)
    assert.equal(resumo.pendentes, 12)
    assert.equal(resumo.resolvidas, 4)
    assert.equal(resumo.taxaResolucao, 20)
    assert.deepEqual(resumo.status.map((item) => item.total), [4, 4, 4, 4, 4])
    assert.equal(resumo.categorias.reduce((soma, item) => soma + item.total, 0), 20)
    assert.equal(resumo.municipios.length, 4)
    const cidade = resumirIndicadores(pontos.filter((ponto) => ponto.cidade === 'Raposa'))
    assert.equal(cidade.total, 5)
    assert.equal(cidade.resolvidas, 1)
    assert.equal(cidade.municipios.length, 1)
    const vazio = resumirIndicadores([])
    assert.equal(vazio.taxaResolucao, 0)
    assert.equal(vazio.pendentes, 0)
    assert.ok(vazio.status.every((item) => item.total === 0))
})

test('evolução respeita Brasília e inclui o dia final completo, sem contar os instantes adjacentes', () => {
    const pontos = ['2026-12-01T02:59:59.999Z', '2026-12-01T03:00:00Z', '2026-12-02T02:59:59.999Z', '2026-12-02T03:00:00Z'].map(exemplo)
    const serie = construirEvolucao(pontos, '2026-12-01', '2026-12-01')
    assert.equal(serie.unidade, 'dia')
    assert.equal(serie.intervalos.length, 1)
    assert.equal(serie.intervalos[0].total, 2)
})

test('dias sem registro são zero e a soma coincide com os totais do período', () => {
    const serie = construirEvolucao(['2026-01-01T12:00:00Z', '2026-01-01T15:00:00Z', '2026-01-04T12:00:00Z'].map(exemplo), '2026-01-01', '2026-01-04')
    assert.deepEqual(serie.intervalos.map((item) => item.total), [2, 0, 0, 1])
    const completa = construirEvolucao(pontosDemo(), '2026-11-01', '2026-12-31')
    assert.equal(completa.intervalos.reduce((soma, item) => soma + item.total, 0), 20)
    assert.equal(completa.unidade, 'semana')
})

test('intervalos longos têm até 36 grupos, sem perder registros ou criar datas fora do período', () => {
    for (const [inicio, fim, unidade] of [['2026-01-01', '2026-03-31', 'semana'], ['2024-01-01', '2026-12-31', 'mês'], ['2000-01-01', '2099-12-31', 'blocos de 3 anos'], ['0001-01-01', '9998-12-31', 'blocos de 278 anos']]) {
        const serie = construirEvolucao(pontosDemo(), inicio, fim)
        assert.equal(serie.unidade, unidade)
        assert.ok(serie.intervalos.length <= 36)
        assert.equal(serie.intervalos[0].inicio, inicio)
        assert.equal(serie.intervalos.at(-1)!.fim, fim)
        assert.ok(serie.intervalos.every((item) => item.inicio <= item.fim))
        const esperados = pontosDemo().filter((ponto) => ponto.criadoEm >= inicio && ponto.criadoEm < fim + 'T23:59:59Z').length
        assert.equal(serie.intervalos.reduce((soma, item) => soma + item.total, 0), esperados)
    }
})

test('dados sem data são identificados e um intervalo invertido é rejeitado', () => {
    const serie = construirEvolucao([exemplo('inválido')], '2026-12-01', '2026-12-31')
    assert.equal(serie.semData, 1)
    assert.throws(() => construirEvolucao([], '2026-12-31', '2026-12-01'), /Período inválido/)
})
