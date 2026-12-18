import { test as base, expect } from '@playwright/test'
import type { APIRequestContext, BrowserContext, Page } from '@playwright/test'
import { identidadeTeste, iniciarAmbiente } from './environment.ts'
import type { AmbienteE2E } from './environment.ts'

export const SENHA_E2E = 'TesteE2e123!'
export type Conta = { id: number; nome: string; email: string }
type Contas = { admin: Conta; cidadao: Conta; outro: Conta; categoria: { id: number; nome: string } }
type Fixtures = { contas: Contas; novaPagina: () => Promise<Page> }
type WorkerFixtures = { ambiente: AmbienteE2E }

export async function chamarApi(request: APIRequestContext, metodo: string, caminho: string, dados?: unknown) {
    const csrf = await request.get('/api/csrf')
    expect(csrf.ok()).toBeTruthy()
    const token = await csrf.json() as { headerName: string; token: string }
    return request.fetch(caminho, {
        method: metodo, data: dados, headers: { [token.headerName]: token.token },
    })
}

async function registrarConta(request: APIRequestContext, nome: string, email: string): Promise<Conta> {
    const resposta = await chamarApi(request, 'POST', '/api/usuarios', { nome, email, senha: SENHA_E2E })
    expect(resposta.status()).toBe(201)
    return await resposta.json() as Conta
}

async function prepararContexto(contexto: BrowserContext) {
    // Os mapas funcionam; somente as imagens externas são locais e determinísticas.
    await contexto.route('https://tile.openstreetmap.org/**', (rota) => rota.fulfill({
        contentType: 'image/png',
        body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/5e0AAAAASUVORK5CYII=', 'base64'),
    }))
}

export const test = base.extend<Fixtures, WorkerFixtures>({
    // eslint-disable-next-line no-empty-pattern -- Playwright exige a lista de dependências da fixture.
    ambiente: [async ({}, usar, workerInfo) => {
        const ambiente = await iniciarAmbiente(workerInfo.project.outputDir)
        try { await usar(ambiente) } finally { await ambiente.fechar() }
    }, { scope: 'worker', timeout: 180_000 }],

    baseURL: async ({ ambiente }, usar) => { await usar(ambiente.baseURL) },

    context: async ({ context }, usar) => {
        await prepararContexto(context)
        await usar(context)
    },

    novaPagina: async ({ browser, baseURL, viewport, isMobile, hasTouch }, usar) => {
        const contextos: BrowserContext[] = []
        try {
            await usar(async () => {
                const contexto = await browser.newContext({ baseURL, viewport, isMobile, hasTouch })
                contextos.push(contexto)
                await prepararContexto(contexto)
                return contexto.newPage()
            })
        } finally {
            await Promise.all(contextos.map((contexto) => contexto.close()))
        }
    },

    contas: async ({ request, ambiente }, usar) => {
        const sufixo = identidadeTeste()
        const admin = await registrarConta(request, 'Admin E2E ' + sufixo, 'admin-' + sufixo + '@example.test')
        const cidadao = await registrarConta(request, 'Cidadão E2E ' + sufixo, 'cidadao-' + sufixo + '@example.test')
        const outro = await registrarConta(request, 'Outro cidadão E2E ' + sufixo, 'outro-' + sufixo + '@example.test')
        await ambiente.sql("UPDATE usuarios SET perfil='ADMIN' WHERE id=" + admin.id)
        const csrf = await (await request.get('/api/csrf')).json() as { headerName: string; token: string }
        const login = await request.post('/api/auth/login', {
            form: { email: admin.email, senha: SENHA_E2E }, headers: { [csrf.headerName]: csrf.token },
        })
        expect(login.status()).toBe(204)
        const resposta = await chamarApi(request, 'POST', '/api/categorias/criar', { nome: 'Categoria E2E ' + sufixo })
        expect(resposta.status()).toBe(201)
        const categoria = await resposta.json() as Contas['categoria']
        await usar({ admin, cidadao, outro, categoria })
    },
})

export { expect } from '@playwright/test'
