import { test as base, expect } from '@playwright/test'
import { preview } from 'vite'
import type { PreviewServer } from 'vite'
import { fileURLToPath } from 'node:url'

const caminhoBase = process.env.SLINSIGHT_DEMO_BASE || '/'

type WorkerFixtures = { vitrine: PreviewServer }

export const test = base.extend<object, WorkerFixtures>({
    // eslint-disable-next-line no-empty-pattern -- Playwright exige a lista de dependências da fixture.
    vitrine: [async ({}, usar) => {
        const servidor = await preview({
            configFile: false, base: caminhoBase, root: fileURLToPath(new URL('../../', import.meta.url)),
            preview: { host: '127.0.0.1', port: 0, strictPort: true }, logLevel: 'silent',
        })
        try { await usar(servidor) } finally {
            if ('closeAllConnections' in servidor.httpServer) servidor.httpServer.closeAllConnections()
            await new Promise<void>((res) => servidor.httpServer.close(() => res()))
        }
    }, { scope: 'worker' }],
    baseURL: async ({ vitrine }, usar) => {
        const endereco = vitrine.httpServer.address()
        if (!endereco || typeof endereco === 'string') throw new Error('Porta da vitrine indisponível.')
        await usar(new URL(caminhoBase, `http://127.0.0.1:${endereco.port}`).href)
    },
    context: async ({ context }, usar) => {
        const chamadasApi: string[] = []
        await context.route('**/api/**', async (rota) => {
            chamadasApi.push(rota.request().url())
            await rota.abort()
        })
        await context.route('https://tile.openstreetmap.org/**', (rota) => rota.fulfill({
            contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/5e0AAAAASUVORK5CYII=', 'base64'),
        }))
        await usar(context)
        expect(chamadasApi, 'O build de demonstração não pode chamar a API.').toEqual([])
    },
})
export { expect } from '@playwright/test'
