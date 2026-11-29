import { expect, test } from '@playwright/test'

test('prod build serves REST and Socket.IO through MSW, with handshake auth', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('rest')).toHaveText('ok')
  await expect(page.getByTestId('socket')).toHaveText('connected')
  await expect(page.getByTestId('session')).toHaveText('smoke-token')
})

test('direct access to an unknown route shows the not-found page', async ({ page }) => {
  await page.goto('/nao-existe')
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
})
