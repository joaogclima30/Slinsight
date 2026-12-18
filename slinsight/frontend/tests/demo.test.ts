import { beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { criarDadosDemo, diaEmBrasilia, MUNICIPIOS_DEMO } from '../src/demo/dados.ts'
import { responderDemo } from '../src/demo/api.ts'
import { entrarDemonstracao, geracaoDemo, obterEstadoDemo, reiniciarDemonstracao, sairDemonstracao, usuarioAtualDemo } from '../src/demo/estado.ts'

beforeEach(() => sairDemonstracao())

function enviar(metodo: string, caminho: string, dados?: unknown, chave?: string) {
    return responderDemo('/api' + caminho, {
        method: metodo, headers: { 'X-CSRF-TOKEN': 'demonstracao-local', ...(chave ? { 'Idempotency-Key': chave } : {}) },
        body: dados ? JSON.stringify(dados) : undefined,
    })
}

test('a seleção de perfil mantém dados locais e restringe as consultas do cidadão', async () => {
    assert.equal(responderDemo('/api/usuarios/me').status, 401)
    const cidadao = entrarDemonstracao('CIDADAO')
    assert.equal(cidadao.perfil, 'CIDADAO')
    const lista = await responderDemo('/api/ocorrencias/listar?page=0&size=1').json()
    assert.equal(lista.totalElementos, 12)
    assert.equal(lista.content.length, 1)
    assert.equal(responderDemo('/api/ocorrencias/3').status, 403)
    assert.equal(responderDemo('/api/localizacoes/3').status, 403)
    assert.equal(responderDemo('/api/usuarios/103').status, 403)
    assert.equal(responderDemo('/api/ocorrencias/listar?usuarioId=103').status, 403)
    assert.equal(responderDemo('/api/ocorrencias/listar?page=-1').status, 400)
    assert.equal(responderDemo('/api/ocorrencias/administracao/pontos').status, 403)
    entrarDemonstracao('ADMIN')
    assert.equal(responderDemo('/api/ocorrencias/3').status, 200)
    const todos = await responderDemo('/api/ocorrencias/listar').json()
    assert.equal(todos.totalElementos, 20)
})

test('o reenvio mantém o mesmo ID, uma ocorrência e um evento inicial', async () => {
    entrarDemonstracao('CIDADAO')
    const dados = { titulo: 'Exemplo criado', descricao: 'Descrição fictícia.', categoriaId: 1, localizacaoId: 1 }
    const primeira = enviar('POST', '/ocorrencias/criar', dados, 'mesmo-envio')
    const segunda = enviar('POST', '/ocorrencias/criar', dados, 'mesmo-envio')
    assert.equal(primeira.status, 201)
    assert.equal(segunda.status, 201)
    const criada = await primeira.json()
    assert.deepEqual(await segunda.json(), criada)
    assert.equal(obterEstadoDemo()!.ocorrencias.length, 21)
    assert.equal(obterEstadoDemo()!.historico.filter((item) => item.ocorrenciaId === criada.id).length, 1)
    assert.equal(enviar('POST', '/ocorrencias/criar', { ...dados, titulo: 'Conteúdo diferente' }, 'mesmo-envio').status, 409)
    assert.equal(obterEstadoDemo()!.ocorrencias.length, 21)
})

test('transições inválidas e observação longa não alteram status ou histórico', async () => {
    entrarDemonstracao('CIDADAO')
    assert.equal(enviar('PATCH', '/ocorrencias/1/status', { status: 'EM_ANALISE' }).status, 403)
    entrarDemonstracao('ADMIN')
    const eventos = obterEstadoDemo()!.historico.length
    assert.equal(enviar('PATCH', '/ocorrencias/1/status', { status: 'RESOLVIDA' }).status, 409)
    assert.equal(enviar('PATCH', '/ocorrencias/1/status', { status: 'EM_ANALISE', observacao: 'x'.repeat(2001) }).status, 400)
    assert.equal(obterEstadoDemo()!.ocorrencias.find((item) => item.id === 1)!.status, 'ABERTA')
    assert.equal(obterEstadoDemo()!.historico.length, eventos)
    for (const status of ['EM_ANALISE', 'EM_ANDAMENTO', 'RESOLVIDA']) {
        assert.equal(enviar('PATCH', '/ocorrencias/1/status', { status, observacao: 'Atendimento fictício.' }).status, 200)
    }
    assert.equal(enviar('PATCH', '/ocorrencias/1/status', { status: 'ABERTA' }).status, 409)
    assert.equal(obterEstadoDemo()!.historico.length, eventos + 3)
})

test('categoria inativa rejeita criação e edições inválidas preservam a categoria', async () => {
    entrarDemonstracao('ADMIN')
    assert.equal(enviar('DELETE', '/categorias/1').status, 204)
    assert.equal(enviar('PUT', '/categorias/2', { nome: 'Nome que não deve ser salvo', descricao: 'x'.repeat(2001) }).status, 400)
    assert.equal(obterEstadoDemo()!.categorias.find((item) => item.id === 2)!.nome, 'Buracos e pavimentação')
    entrarDemonstracao('CIDADAO')
    const falha = enviar('POST', '/ocorrencias/criar', { titulo: 'Teste', descricao: 'Teste', categoriaId: 1, localizacaoId: 1 }, 'categoria-inativa')
    assert.equal(falha.status, 409)
    assert.equal((await falha.json()).detail, 'A categoria está inativa')
    assert.equal(obterEstadoDemo()!.ocorrencias.length, 20)
    entrarDemonstracao('ADMIN')
    assert.equal(enviar('PATCH', '/categorias/1/ativar').status, 200)
})

test('endereços de exemplo preservam a diferença entre rua e número', async () => {
    entrarDemonstracao('CIDADAO')
    const cep = await responderDemo('/api/localizacoes/cep/65000001').json()
    assert.equal(cep.logradouro, 'Rua de Exemplo')
    assert.equal(responderDemo('/api/localizacoes/cep/65051852').status, 404)
    const parametros = new URLSearchParams({ cep: '65000001', municipio: 'São Luís', logradouro: cep.logradouro, bairro: cep.bairro, numero: '99' })
    const rota = '/api/localizacoes/buscar-endereco-detalhado?'
    assert.equal((await responderDemo(rota + parametros).json())[0].numeroLocalizado, false)
    parametros.set('numero', '15')
    assert.equal((await responderDemo(rota + parametros).json())[0].numeroLocalizado, true)
    parametros.set('logradouro', 'Rua inexistente')
    assert.deepEqual(await responderDemo(rota + parametros).json(), [])
})

test('reiniciar restaura dados, perfis e idempotência; sair encerra somente a demonstração', async () => {
    entrarDemonstracao('ADMIN')
    const anterior = geracaoDemo()
    assert.equal(enviar('POST', '/categorias/criar', { nome: 'Categoria temporária' }).status, 201)
    assert.equal(enviar('PATCH', '/usuarios/administracao/103/promover').status, 200)
    assert.equal(obterEstadoDemo()!.usuarios.find((item) => item.id === 103)!.perfil, 'ADMIN')
    reiniciarDemonstracao('ADMIN')
    assert.ok(geracaoDemo() > anterior)
    assert.equal(usuarioAtualDemo()!.perfil, 'ADMIN')
    assert.equal(obterEstadoDemo()!.categorias.length, 6)
    assert.equal(obterEstadoDemo()!.usuarios.find((item) => item.id === 103)!.perfil, 'CIDADAO')
    assert.equal(obterEstadoDemo()!.idempotencias.length, 0)
    sairDemonstracao()
    assert.equal(usuarioAtualDemo(), null)
    assert.equal(obterEstadoDemo(), null)
})

test('cancelamento, CSRF e entrada inválida não gravam dados fictícios', () => {
    entrarDemonstracao('ADMIN')
    const controller = new AbortController()
    controller.abort()
    assert.throws(() => responderDemo('/api/categorias/listar', { signal: controller.signal }), { name: 'AbortError' })
    assert.equal(responderDemo('/api/categorias/criar', { method: 'POST', body: '{}' }).status, 403)
    assert.equal(responderDemo('/api/categorias/criar', { method: 'POST', headers: { 'X-CSRF-TOKEN': 'demonstracao-local' }, body: '{' }).status, 400)
    assert.equal(responderDemo('/api/usuarios', { method: 'POST' }).status, 400)
    assert.equal(obterEstadoDemo()!.categorias.length, 6)
    assert.equal(obterEstadoDemo()!.usuarios.length, 3)
})

test('os exemplos dos quatro municípios têm relações e históricos completos e coerentes', () => {
    const agora = new Date('2026-12-14T18:00:00-03:00')
    const dados = criarDadosDemo(agora)
    assert.equal(dados.ocorrencias.length, 20)
    assert.equal(dados.historico.length, 52)
    assert.equal(new Set(dados.ocorrencias.map((item) => item.id)).size, 20)
    assert.equal(new Set(dados.localizacoes.map((item) => item.id)).size, 20)
    assert.equal(new Set(dados.historico.map((item) => item.id)).size, 52)
    assert.equal(new Set(dados.ocorrencias.map((item) => item.categoriaId)).size, 6)
    const transicoes = new Set(['ABERTA:EM_ANALISE', 'EM_ANALISE:EM_ANDAMENTO', 'EM_ANDAMENTO:RESOLVIDA', 'EM_ANALISE:CANCELADA'])
    for (const municipio of MUNICIPIOS_DEMO) {
        const locais = dados.localizacoes.filter((item) => item.cidade === municipio.cidade)
        assert.equal(locais.length, 5)
        const registros = dados.ocorrencias.filter((item) => locais.some((local) => local.id === item.localizacaoId))
        assert.deepEqual(new Set(registros.map((item) => item.status)), new Set(['ABERTA', 'EM_ANALISE', 'EM_ANDAMENTO', 'RESOLVIDA', 'CANCELADA']))
        assert.ok(locais.some((item) => item.cep === municipio.cep && item.numero === '15'))
    }
    for (const item of dados.ocorrencias) {
        const local = dados.localizacoes.find((local) => local.id === item.localizacaoId)!
        assert.equal(local.autorId, item.usuarioId)
        assert.ok(dados.usuarios.some((usuario) => usuario.id === item.usuarioId))
        assert.ok(dados.categorias.some((categoria) => categoria.id === item.categoriaId))
        assert.match(item.descricao, /Demonstração fictícia/)
        const eventos = dados.historico.filter((evento) => evento.ocorrenciaId === item.id)
        assert.equal(eventos[0].statusAnterior, null)
        assert.equal(eventos[0].statusNovo, 'ABERTA')
        assert.equal(eventos[0].usuarioId, item.usuarioId)
        assert.equal(eventos[0].alteradoEm, item.criadoEm)
        assert.equal(eventos.at(-1)!.statusNovo, item.status)
        assert.equal(eventos.at(-1)!.alteradoEm, item.atualizadoEm)
        assert.ok(Date.parse(item.atualizadoEm) <= agora.getTime())
        eventos.slice(1).forEach((evento, indice) => {
            assert.equal(evento.statusAnterior, eventos[indice].statusNovo)
            assert.ok(transicoes.has(evento.statusAnterior + ':' + evento.statusNovo))
            assert.equal(evento.usuarioId, 102)
            assert.ok(Date.parse(evento.alteradoEm) >= Date.parse(eventos[indice].alteradoEm))
            assert.ok(evento.observacao)
        })
    }
})

test('as datas permanecem válidas no começo do mês, na virada do ano e em ano bissexto', () => {
    for (const instante of ['2027-01-01T00:00:00-03:00', '2028-03-01T00:00:01-03:00', '2026-12-31T23:59:59-03:00']) {
        const agora = new Date(instante)
        const mesAtual = diaEmBrasilia(agora).slice(0, 7)
        const dados = criarDadosDemo(agora)
        assert.equal(dados.ocorrencias.filter((item) => diaEmBrasilia(item.criadoEm).startsWith(mesAtual)).length, 12)
        const meses = [...new Set(dados.ocorrencias.map((item) => diaEmBrasilia(item.criadoEm).slice(0, 7)))].sort()
        assert.equal(meses.length, 2)
        assert.equal(meses[1], mesAtual)
        assert.equal(dados.ocorrencias.filter((item) => diaEmBrasilia(item.criadoEm).startsWith(meses[0])).length, 8)
        assert.ok(dados.historico.every((item) => Number.isFinite(Date.parse(item.alteradoEm)) && Date.parse(item.alteradoEm) <= agora.getTime()))
    }
})

test('indicadores e mapa incluem todos os municípios independentemente da paginação da fila', async () => {
    entrarDemonstracao('ADMIN')
    const fila = await responderDemo('/api/ocorrencias/listar?page=0&size=10').json()
    assert.equal(fila.content.length, 10)
    assert.equal(fila.totalElementos, 20)
    const pontos = await responderDemo('/api/ocorrencias/administracao/pontos?inicio=2000-01-01&fim=9998-12-31').json()
    assert.equal(pontos.length, 20)
    for (const municipio of MUNICIPIOS_DEMO) {
        assert.equal(pontos.filter((ponto: { cidade: string }) => ponto.cidade === municipio.cidade).length, 5)
        const cep = await responderDemo('/api/localizacoes/cep/' + municipio.cep).json()
        assert.equal(cep.municipio, municipio.cidade)
        const parametros = new URLSearchParams({ cep: municipio.cep, municipio: municipio.cidade, logradouro: cep.logradouro, bairro: cep.bairro, numero: '15' })
        const resultados = await responderDemo('/api/localizacoes/buscar-endereco-detalhado?' + parametros).json()
        assert.equal(resultados.length, 1)
        assert.equal(resultados[0].municipio, municipio.cidade)
        assert.equal(resultados[0].numeroLocalizado, true)
    }
    const regioes = await responderDemo('/api/ocorrencias/mapa?latitudeMin=-2.8&latitudeMax=-2.4&longitudeMin=-44.42&longitudeMax=-44.02').json()
    assert.equal(regioes.reduce((total: number, regiao: { quantidade: number }) => total + regiao.quantidade, 0), 20)
})

test('busca e status são aplicados antes da paginação sem expor ocorrências de outra pessoa', async () => {
    entrarDemonstracao('CIDADAO')
    const buscar = async (busca: string, status = '', pagina = 0) => {
        const parametros = new URLSearchParams({ busca, status, page: String(pagina), size: '1' })
        return responderDemo('/api/ocorrencias/listar?' + parametros).json()
    }
    assert.equal((await buscar('PODA', 'RESOLVIDA')).content[0].id, 17)
    assert.equal((await buscar('#17')).content[0].id, 17)
    assert.equal((await buscar('17')).content[0].id, 17)
    assert.equal((await buscar('#17', 'ABERTA')).totalElementos, 0)
    assert.equal((await buscar('#3')).totalElementos, 0)
    assert.equal((await buscar('Limpeza de ponto')).totalElementos, 0)
    assert.equal((await buscar('#99999999999999999999999')).totalElementos, 0)
    const dados = obterEstadoDemo()!
    dados.ocorrencias.filter((item) => item.usuarioId === 101).forEach((item) => { item.titulo = 'Iluminação de teste'; item.status = 'ABERTA' })
    const primeira = await buscar('ILUMINACAO', 'ABERTA')
    const ultima = await buscar('iluminação', 'ABERTA', 11)
    assert.equal(primeira.totalElementos, 12)
    assert.equal(ultima.totalElementos, 12)
    assert.notEqual(primeira.content[0].id, ultima.content[0].id)
    assert.equal(responderDemo('/api/ocorrencias/listar?busca=' + 'a'.repeat(201)).status, 400)
    dados.ocorrencias[0].titulo = '100%_! de iluminação'
    assert.equal((await buscar('%_!')).totalElementos, 1)
})
