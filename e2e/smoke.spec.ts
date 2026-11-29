import { expect, test } from '@playwright/test'

test('direct access to an unknown route shows the not-found page', async ({ page }) => {
  await page.goto('/nao-existe')
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
})
