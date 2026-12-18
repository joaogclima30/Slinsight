import { execFile, spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { createServer } from 'node:http'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createWriteStream } from 'node:fs'
import { access, mkdir, readFile, readdir } from 'node:fs/promises'
import { randomBytes, randomUUID } from 'node:crypto'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as aguardar } from 'node:timers/promises'

const frontend = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const backend = resolve(frontend, '..')

function comando(programa: string, argumentos: string[]): Promise<string> {
    return new Promise((res, rej) => {
        execFile(programa, argumentos, { windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (erro, stdout, stderr) => {
            if (erro) rej(new Error(programa + ': ' + stderr + '\n' + erro.message))
            else res(stdout.trim())
        })
    })
}

function json(resposta: ServerResponse, valor: unknown) {
    resposta.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
    resposta.end(JSON.stringify(valor))
}

export type AmbienteE2E = {
    baseURL: string
    logApi: string
    sql: (consulta: string) => Promise<string>
    fechar: () => Promise<void>
}

export async function iniciarAmbiente(saida: string): Promise<AmbienteE2E> {
    const identidade = randomUUID()
    const container = 'slinsight-e2e-' + identidade
    const banco = 'slinsight_e2e'
    const pastaLog = join(saida, 'ambiente-' + identidade)
    await mkdir(pastaLog, { recursive: true })
    const logApi = join(pastaLog, 'api.log')
    const log = createWriteStream(logApi)
    let java: ChildProcess | undefined
    let portaApi: number | undefined
    let terminou = false
    let fechamento: Promise<void> | undefined
    const dist = join(frontend, 'dist')
    const servidor = createServer((req, res) => {
        void atender(req, res).catch((erro: unknown) => {
            if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain' })
            res.end(erro instanceof Error ? erro.message : 'Falha no ambiente E2E')
        })
    })

    async function atender(req: IncomingMessage, res: ServerResponse) {
        const url = new URL(req.url ?? '/', 'http://127.0.0.1')
        if (url.pathname.startsWith('/ws/')) {
            const cep = url.pathname.split('/')[2]
            json(res, cep === '00000000' ? { erro: true } : {
                cep: cep.slice(0, 5) + '-' + cep.slice(5),
                logradouro: cep === '65000000' ? 'Rua Sem Resultado' : 'Rua Mil e Novecentos',
                bairro: 'Parque Aurora', localidade: 'São Luís', uf: 'MA', ibge: '2111300',
            })
            return
        }
        if (url.pathname === '/search') {
            const rua = url.searchParams.get('street') ?? url.searchParams.get('q') ?? ''
            const address: Record<string, string> = { road: 'Rua 1900', suburb: 'Parque Aurora', city: 'São Luís', country_code: 'br' }
            if (rua.includes('15')) address.house_number = '15'
            json(res, rua.includes('Sem Resultado') ? [] : [{
                osm_type: 'way', osm_id: 123, display_name: 'Rua 1900, Parque Aurora, São Luís',
                lat: '-2.636265', lon: '-44.272003', address,
            }])
            return
        }
        if (url.pathname.startsWith('/api/')) {
            if (!portaApi) { res.writeHead(503); res.end(); return }
            const partes: Buffer[] = []
            for await (const parte of req) partes.push(Buffer.from(parte))
            const corpo = Buffer.concat(partes)
            const headers = new Headers()
            for (const [nome, valor] of Object.entries(req.headers)) {
                if (valor && !['host', 'connection', 'content-length', 'accept-encoding'].includes(nome)) {
                    headers.set(nome, Array.isArray(valor) ? valor.join(', ') : valor)
                }
            }
            const resposta = await fetch('http://127.0.0.1:' + portaApi + url.pathname.slice(4) + url.search, {
                method: req.method, headers,
                body: corpo.length ? corpo : undefined,
                redirect: 'manual', signal: AbortSignal.timeout(30_000),
            })
            res.statusCode = resposta.status
            resposta.headers.forEach((valor, nome) => {
                if (!['set-cookie', 'content-length', 'content-encoding', 'transfer-encoding', 'connection'].includes(nome)) res.setHeader(nome, valor)
            })
            const cookies = resposta.headers.getSetCookie()
            if (cookies.length) res.setHeader('Set-Cookie', cookies)
            res.end(Buffer.from(await resposta.arrayBuffer()))
            return
        }
        const caminho = resolve(dist, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname))
        if (!caminho.startsWith(dist + sep)) { res.writeHead(403); res.end(); return }
        const tipos: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' }
        try {
            const arquivo = await readFile(caminho)
            res.writeHead(200, { 'Content-Type': tipos[extname(caminho)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' })
            res.end(arquivo)
        } catch { res.writeHead(404); res.end() }
    }

    async function fechar() {
        if (fechamento) return fechamento
        fechamento = (async () => {
            terminou = true
            if (java && java.exitCode === null && java.signalCode === null) {
                const saiu = new Promise<void>((res) => java!.once('exit', () => res()))
                java.kill('SIGTERM')
                await Promise.race([saiu, aguardar(5000)])
                if (java.exitCode === null && java.signalCode === null) java.kill('SIGKILL')
            }
            servidor.closeAllConnections()
            if (servidor.listening) await new Promise<void>((res) => servidor.close(() => res()))
            try {
                const rotulo = await comando('docker', ['inspect', '--format', '{{index .Config.Labels "slinsight.e2e"}}', container])
                if (rotulo !== identidade) throw new Error('Container não corresponde a esta execução E2E.')
                await comando('docker', ['rm', '--force', container])
            } catch (erro) {
                if (erro instanceof Error && !/No such (object|container)/i.test(erro.message)) throw erro
            } finally {
                await new Promise<void>((res) => log.end(() => res()))
            }
        })()
        return fechamento
    }

    async function sql(consulta: string) {
        const args = ['exec', container, 'psql', '-U', banco, '-d', banco, '-At', '-v', 'ON_ERROR_STOP=1', '-c']
        if (await comando('docker', [...args, 'select current_database()']) !== banco) throw new Error('Banco não é o banco E2E.')
        return comando('docker', [...args, consulta])
    }

    try {
        await access(join(dist, 'index.html'))
        const jars = (await readdir(join(backend, 'target'))).filter((nome) => nome.endsWith('.jar') && !nome.endsWith('.original'))
        if (jars.length !== 1) throw new Error('Compile o projeto com npm run test:e2e antes de executar o Playwright diretamente.')
        await comando('docker', ['info', '--format', '{{.ServerVersion}}'])
        await comando('docker', [
            'run', '--detach', '--rm', '--name', container, '--label', 'slinsight.e2e=' + identidade,
            '--publish', '127.0.0.1::5432', '--tmpfs', '/var/lib/postgresql/data:rw',
            '--env', 'POSTGRES_DB=' + banco, '--env', 'POSTGRES_USER=' + banco,
            '--env', 'POSTGRES_PASSWORD=' + identidade, 'postgres:17',
        ])
        const portaBanco = (await comando('docker', ['port', container, '5432/tcp'])).split(':').at(-1)
        await new Promise<void>((res, rej) => {
            servidor.once('error', rej)
            servidor.listen(0, '127.0.0.1', () => res())
        })
        const endereco = servidor.address()
        if (!endereco || typeof endereco === 'string') throw new Error('Porta de teste indisponível.')
        const baseURL = 'http://127.0.0.1:' + endereco.port
        java = spawn('java', [
            '-jar', join(backend, 'target', jars[0]),
            '--server.address=127.0.0.1', '--server.port=0', '--spring.output.ansi.enabled=never',
            '--spring.datasource.url=jdbc:postgresql://127.0.0.1:' + portaBanco + '/' + banco,
            '--spring.datasource.username=' + banco, '--spring.datasource.password=' + identidade,
            '--geocodificacao.base-url=' + baseURL, '--cep.base-url=' + baseURL,
        ], { cwd: backend, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
        let erroJava: Error | undefined
        java.once('error', (erro) => { erroJava = erro })
        let ultimasLinhas = ''
        java.stdout?.on('data', (parte: Buffer) => {
            log.write(parte)
            ultimasLinhas = (ultimasLinhas + parte.toString()).slice(-6000)
            const porta = /Tomcat started on port (\d+)/.exec(ultimasLinhas)
            if (porta) portaApi = Number(porta[1])
        })
        java.stderr?.on('data', (parte: Buffer) => log.write(parte))
        const limite = Date.now() + 90_000
        let pronto = false
        while (Date.now() < limite && !terminou) {
            if (erroJava) throw erroJava
            if (java.exitCode !== null) throw new Error('API não iniciou; consulte ' + logApi)
            if (portaApi) {
                try {
                    const resposta = await fetch(baseURL + '/api/csrf', { signal: AbortSignal.timeout(1500) })
                    if (resposta.ok) { pronto = true; break }
                } catch { /* A API ainda pode estar inicializando. */ }
            }
            await aguardar(250)
        }
        if (!pronto) throw new Error('API demorou a iniciar; consulte ' + logApi)
        return { baseURL, logApi, sql, fechar }
    } catch (erro) {
        await fechar()
        throw erro
    }
}

export function identidadeTeste() {
    return randomBytes(6).toString('hex')
}
