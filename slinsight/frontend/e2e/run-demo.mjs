import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const frontend = fileURLToPath(new URL('../', import.meta.url))
function executar(args) {
    return new Promise((res, rej) => {
        const filho = spawn(process.execPath, args, { cwd: frontend, stdio: 'inherit', windowsHide: true })
        filho.once('error', rej)
        filho.once('exit', (codigo) => codigo === 0 ? res() : rej(new Error('A verificação da demonstração falhou.')))
    })
}
try {
    if (!process.env.npm_execpath) throw new Error('Execute com npm run test:demo.')
    await executar([process.env.npm_execpath, 'run', 'build:demo'])
    await executar([fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url)),
        'test', '--config=playwright.demo.config.ts', ...process.argv.slice(2)])
} catch (erro) {
    console.error(erro instanceof Error ? erro.message : erro)
    process.exitCode = 1
}
