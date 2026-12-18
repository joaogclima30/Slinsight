import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const frontend = fileURLToPath(new URL('../', import.meta.url))
const backend = fileURLToPath(new URL('../../', import.meta.url))
let filho
let interrompido = false

function executar(comando, argumentos, cwd) {
    return new Promise((resolve, reject) => {
        if (interrompido) { reject(new Error('Execução interrompida.')); return }
        filho = spawn(comando, argumentos, { cwd, stdio: 'inherit', windowsHide: true })
        filho.once('error', reject)
        filho.once('exit', (codigo, sinal) => {
            filho = undefined
            if (codigo === 0) resolve()
            else reject(new Error('Comando terminou com ' + (codigo ?? sinal) + ': ' + comando))
        })
    })
}

process.once('SIGINT', () => {
    interrompido = true
    filho?.kill('SIGINT')
})
process.once('SIGTERM', () => {
    interrompido = true
    filho?.kill('SIGTERM')
})

try {
    if (!process.env.npm_execpath) throw new Error('Execute pela pasta frontend com npm run test:e2e.')
    await executar(process.execPath, [process.env.npm_execpath, 'run', 'build'], frontend)
    console.log('\nPreparando a API real para os testes de navegador...')
    if (process.platform === 'win32') {
        await executar('cmd.exe', ['/d', '/s', '/c', 'mvnw.cmd --batch-mode -DskipTests package'], backend)
    } else {
        await executar('bash', ['./mvnw', '--batch-mode', '-DskipTests', 'package'], backend)
    }
    await executar(process.execPath, [
        fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url)),
        'test', ...process.argv.slice(2),
    ], frontend)
} catch (erro) {
    console.error(erro instanceof Error ? erro.message : erro)
    process.exitCode = 1
}
