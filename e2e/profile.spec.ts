import { expect, test } from '@playwright/test'

// 1x1 transparent PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

test('profile: validation, avatar, data and password changes persist after refresh (E2E 8)', async ({ page }) => {
  await page.goto('/perfil')
  await expect(page).toHaveURL(/\/login\?redirect=%2Fperfil/) // private route
  await page.getByRole('textbox', { name: 'contato@email.com' }).fill('demo@kurio.test')
  await page.getByRole('textbox', { name: 'Senha' }).fill('Demo1234!')
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await expect(page).toHaveURL(/\/perfil$/)

  const data = page.getByRole('form', { name: 'Dados do perfil' })
  await data.getByLabel('Nome de exibição').fill('')
  await data.getByLabel('E-mail').fill('invalido')
  await data.getByRole('button', { name: 'Salvar' }).click()
  await expect(data.getByText('Use ao menos 2 caracteres.')).toBeVisible()
  await expect(data.getByText('Informe um e-mail válido.')).toBeVisible()

  await data.locator('input[type=file]').setInputFiles({ name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('x') })
  await expect(data.getByText('Use uma imagem PNG, JPG ou WebP.')).toBeVisible()
  await data.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG })
  await expect(data.getByRole('img', { name: 'Avatar atual' })).toBeVisible()

  await data.getByLabel('Nome de exibição').fill('Demo Colecionador')
  await data.getByLabel('E-mail').fill('demo@kurio.test')
  await data.getByRole('button', { name: 'Salvar' }).click()
  await expect(data.getByRole('status')).toHaveText('Perfil salvo.')

  // E-mail already used by another account is a 409 on the field.
  await page.evaluate(() => fetch('/api/auth/register', { method: 'POST', body: JSON.stringify({ username: 'outro', email: 'outro@kurio.test', password: 'Senha1234' }) }))
  await data.getByLabel('E-mail').fill('outro@kurio.test')
  await data.getByRole('button', { name: 'Salvar' }).click()
  await expect(data.getByText('Este e-mail já está cadastrado.')).toBeVisible()

  const password = page.getByRole('form', { name: 'Alterar senha' })
  await password.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(password.getByText('Informe a senha atual.')).toBeVisible()
  await password.getByRole('textbox', { name: 'Senha atual' }).fill('errada123')
  await password.getByRole('textbox', { name: 'Nova senha', exact: true }).fill('NovaSenha123')
  await password.getByRole('textbox', { name: 'Confirmar nova senha' }).fill('diferente')
  await password.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(password.getByText('As senhas não coincidem.')).toBeVisible()
  await password.getByRole('textbox', { name: 'Confirmar nova senha' }).fill('NovaSenha123')
  await password.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(password.getByText('Senha atual incorreta.')).toBeVisible() // 422 from the API, shown on the field
  await password.getByRole('textbox', { name: 'Senha atual' }).fill('Demo1234!')
  await password.getByRole('button', { name: 'Alterar senha' }).click()
  await expect(password.getByRole('status')).toHaveText('Senha alterada.')

  await page.reload()
  const after = page.getByRole('form', { name: 'Dados do perfil' })
  await expect(after.getByLabel('Nome de exibição')).toHaveValue('Demo Colecionador')
  await expect(after.getByRole('img', { name: 'Avatar atual' })).toBeVisible()

  // The old password no longer works; the new one does.
  const status = (pw: string) => page.evaluate((p) => fetch('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'demo@kurio.test', password: p }) }).then((r) => r.status), pw)
  expect(await status('Demo1234!')).toBe(401)
  expect(await status('NovaSenha123')).toBe(200)
})
