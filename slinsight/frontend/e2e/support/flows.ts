import { setTimeout as aguardar } from 'node:timers/promises'
import type { Page } from '@playwright/test'
import { expect, SENHA_E2E } from './fixtures.ts'
import type { Conta } from './fixtures.ts'

export type OcorrenciaCriada = { id: number; localizacaoId: number }

export async function entrar(page: Page, conta: Pick<Conta, 'email'>) {
    await page.goto('/')
    await page.getByRole('textbox', { name: 'E-mail', exact: true }).fill(conta.email)
    await page.getByRole('textbox', { name: 'Senha', exact: true }).fill(SENHA_E2E)
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Minhas ocorrências', exact: true })).toBeVisible()
}

export async function sair(page: Page) {
    await page.getByRole('button', { name: 'Sair da conta', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Entre na sua conta', exact: true })).toBeVisible()
}

let proximaBusca = 0

export async function clicarBuscaEndereco(page: Page) {
    // A API mantém o intervalo real de 1,1 s por instância, inclusive com o provedor simulado.
    const restante = proximaBusca - Date.now()
    if (restante > 0) await aguardar(restante)
    const recebida = page.waitForResponse((resposta) =>
        resposta.url().includes('/api/localizacoes/buscar-endereco-detalhado?'),
    )
    await page.getByRole('button', { name: 'Buscar endereço', exact: true }).click()
    const resposta = await recebida
    proximaBusca = Date.now() + 1100
    expect(resposta.status()).toBe(200)
}

export async function buscarEndereco(page: Page, cep = '65051852', numero = '15') {
    await page.getByRole('textbox', { name: 'CEP da ocorrência *', exact: true }).fill(cep)
    await page.getByRole('textbox', { name: 'CEP da ocorrência *', exact: true }).press('Tab')
    await expect(page.getByRole('button', { name: 'CEP consultado', exact: true })).toBeVisible()
    await page.getByRole('textbox', { name: 'Número — opcional', exact: true }).fill(numero)
    await clicarBuscaEndereco(page)
}

export async function prepararOcorrencia(page: Page, categoria: string, titulo: string) {
    await page.getByRole('button', { name: 'Nova ocorrência', exact: true }).click()
    await page.getByRole('textbox', { name: 'Título', exact: true }).fill(titulo)
    await page.getByRole('radio', { name: categoria, exact: true }).check()
    await page.getByRole('textbox', { name: 'Descrição', exact: true }).fill('Descrição fictícia para verificar o fluxo completo.')
    await buscarEndereco(page)
    await page.getByRole('button', { name: 'Confirmar endereço e ver no mapa', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Registrar ocorrência', exact: true })).toBeEnabled()
}

export async function enviarOcorrencia(page: Page): Promise<OcorrenciaCriada> {
    const recebida = page.waitForResponse((resposta) =>
        resposta.url().endsWith('/api/ocorrencias/criar') && resposta.request().method() === 'POST',
    )
    await page.getByRole('button', { name: 'Registrar ocorrência', exact: true }).click()
    const resposta = await recebida
    expect(resposta.status()).toBe(201)
    const ocorrencia = await resposta.json() as OcorrenciaCriada
    await expect(page.getByRole('heading', { name: 'Minhas ocorrências', exact: true })).toBeVisible()
    return ocorrencia
}

export async function abrirDetalhe(page: Page, id: number, titulo: string) {
    await page.getByRole('button', { name: 'Ver detalhes da ocorrência #' + id + ': ' + titulo, exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Ocorrência #' + id, exact: true })).toBeFocused()
}

export async function semRolagemHorizontal(page: Page) {
    const larguras = await page.evaluate(() => ({ tela: document.documentElement.clientWidth, conteudo: document.documentElement.scrollWidth }))
    expect(larguras.conteudo).toBeLessThanOrEqual(larguras.tela)
}
