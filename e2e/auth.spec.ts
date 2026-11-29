import { expect, test, type Page } from '@playwright/test'

const DEMO = { email: 'demo@kurio.test', password: 'Demo1234!' }

async function signIn(page: Page, email: string, password: string) {
  await page.getByRole('textbox', { name: 'contato@email.com' }).fill(email)
  await page.getByRole('textbox', { name: 'Senha' }).fill(password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
}

// The header (desktop) is the visible session indicator; the mobile project has no header, so check storage there.
const hasSession = (page: Page) => page.evaluate(() => Boolean(localStorage.getItem('gm:session')))

test('signup validates, reports a taken e-mail, then signs in and survives a refresh (E2E 3)', async ({ page }) => {
  await page.goto('/cadastro')
  const form = page.getByRole('form', { name: 'Criar conta' })
  await form.getByRole('button', { name: 'Criar conta' }).click()
  await expect(form.getByText('Use ao menos 3 caracteres.')).toBeVisible()
  await expect(form.getByText('Informe um e-mail válido.')).toBeVisible()

  await form.getByRole('textbox', { name: 'Nome de usuário' }).fill('novo_user')
  await form.getByRole('textbox', { name: 'Digite seu e-mail' }).fill(DEMO.email)
  await form.getByRole('textbox', { name: 'Senha', exact: true }).fill('Senha1234')
  await form.getByRole('textbox', { name: 'Confirmar senha' }).fill('outra-coisa')
  await form.getByRole('button', { name: 'Criar conta' }).click()
  await expect(form.getByText('As senhas não coincidem.')).toBeVisible()

  await form.getByRole('textbox', { name: 'Confirmar senha' }).fill('Senha1234')
  await form.getByRole('button', { name: 'Criar conta' }).click()
  await expect(form.getByText('Este e-mail já está cadastrado.')).toBeVisible() // 409 from the API, shown on the field

  await form.getByRole('textbox', { name: 'Digite seu e-mail' }).fill('novo@kurio.test')
  await form.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page).toHaveURL(/\/$/)
  expect(await hasSession(page)).toBe(true)

  await page.reload()
  await expect(page.getByTestId('nft-card').first()).toBeVisible()
  expect(await hasSession(page)).toBe(true)
})

test('wrong credentials show an error; a valid login returns to the page the user came from', async ({ page }) => {
  await page.goto('/login?redirect=/nfts/nft-001')
  await signIn(page, DEMO.email, 'errada123')
  await expect(page.getByText('E-mail ou senha incorretos.')).toBeVisible()
  await signIn(page, DEMO.email, DEMO.password)
  await expect(page).toHaveURL(/\/nfts\/nft-001$/)
})

test('an external redirect target is ignored', async ({ page }) => {
  await page.goto('/login?redirect=//evil.example')
  await signIn(page, DEMO.email, DEMO.password)
  await expect(page).toHaveURL(/localhost:4173\/$/)
})

test('an expired session is treated as signed out after refresh', async ({ page }) => {
  await page.goto('/login')
  await signIn(page, DEMO.email, DEMO.password)
  await expect(page).toHaveURL(/\/$/)
  await page.evaluate(() => fetch('/__mock/expire-session', { method: 'POST' }))
  await page.reload()
  await expect(page.getByTestId('nft-card').first()).toBeVisible()
  expect(await hasSession(page)).toBe(false)
})

test('logout and switching user keep no trace of the previous session', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the header with Sair/username is desktop-only')
  await page.goto('/login')
  await signIn(page, DEMO.email, DEMO.password)
  await expect(page.getByText('demo', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Sair' }).click()
  await expect(page.getByRole('link', { name: 'Entrar' })).toBeVisible()
  expect(await hasSession(page)).toBe(false)

  await page.goto('/cadastro')
  const form = page.getByRole('form', { name: 'Criar conta' })
  await form.getByRole('textbox', { name: 'Nome de usuário' }).fill('segundo')
  await form.getByRole('textbox', { name: 'Digite seu e-mail' }).fill('segundo@kurio.test')
  await form.getByRole('textbox', { name: 'Senha', exact: true }).fill('Senha1234')
  await form.getByRole('textbox', { name: 'Confirmar senha' }).fill('Senha1234')
  await form.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByText('segundo', { exact: true })).toBeVisible()
  await expect(page.getByText('demo', { exact: true })).toHaveCount(0)
})
