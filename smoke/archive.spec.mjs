import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('opens the example album without signing in', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Заглянуть в альбом' }).click();
  const album = page.getByRole('region', { name: 'Воспоминания' });
  await expect(album.getByRole('heading', { name: 'Там, где слышно только море' })).toBeVisible();
  const photo = album.getByRole('img', { name: 'Там, где слышно только море' });
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
});

async function signIn(page, email, password) {
  const main = page.getByRole('main');
  await main.getByLabel('Email').fill(email);
  await main.getByLabel(/^Пароль/).fill(password);
  await main.getByRole('button', { name: 'Войти', exact: true }).click();
}

test('preserves a saved memory and keeps it private', async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000);
  const { SMOKE_EMAIL: email, SMOKE_PASSWORD: password } = process.env;
  if (!email || !password) {
    throw new Error('Укажите SMOKE_EMAIL и SMOKE_PASSWORD тестового аккаунта.');
  }

  const { SMOKE_SECOND_EMAIL: secondEmail, SMOKE_SECOND_PASSWORD: secondPassword } = process.env;
  if (!secondEmail || !secondPassword || secondEmail.toLowerCase() === email.toLowerCase()) {
    throw new Error('Настройте отдельный второй тестовый аккаунт.');
  }

  const title = `Smoke ${randomUUID()}`;
  const story = 'Тестовое воспоминание для проверки сохранения.';
  await page.goto('./');
  await page.getByRole('button', { name: 'Сохранить первую историю' }).click();
  await signIn(page, email, password);

  await page.getByLabel('Название').fill(title);
  await page.getByLabel('История').fill(story);
  await page.getByRole('button', { name: 'Сохранить воспоминание', exact: true }).click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(page.getByText(story, { exact: true })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('button', { name: /^Выйти/ })).toBeVisible();
  await page.getByRole('navigation', { name: 'Основная навигация' })
    .getByRole('button', { name: 'Мой архив', exact: true }).click();
  await page.getByRole('textbox', { name: 'Поиск воспоминаний' }).fill(title);
  const memory = page.getByRole('button').filter({
    has: page.getByRole('heading', { name: title, exact: true }),
  });
  const memoryId = await memory.getAttribute('data-memory-id');
  expect(memoryId).toBeTruthy();
  await memory.click();
  await expect(page.getByText(story, { exact: true })).toBeVisible();

  const secondContext = await browser.newContext({ baseURL });
  try {
    const secondPage = await secondContext.newPage();
    await secondPage.goto('./');
    await secondPage.getByRole('navigation', { name: 'Основная навигация' })
      .getByRole('button', { name: 'Мой архив', exact: true }).click();

    const [response] = await Promise.all([
      secondPage.waitForResponse(response =>
        new URL(response.url()).pathname === '/rest/v1/museum_memories'
        && response.request().method() === 'GET'),
      signIn(secondPage, secondEmail, secondPassword),
    ]);
    expect(response.ok()).toBe(true);

    const search = secondPage.getByRole('textbox', { name: 'Поиск воспоминаний' });
    await search.fill(title);
    await expect(secondPage.getByText('Ничего не нашлось', { exact: true })).toBeVisible();

    // Query the known test record without the UI's owner filter to verify Supabase RLS.
    const url = new URL(response.url());
    url.search = new URLSearchParams({ select: 'id', id: `eq.${memoryId}` }).toString();
    const { apikey, authorization } = await response.request().allHeaders();
    expect(Boolean(apikey && authorization)).toBe(true);
    const otherOwnersMemory = await secondContext.request.get(url.href, {
      headers: { apikey, authorization },
    });
    expect(otherOwnersMemory.ok()).toBe(true);
    expect(await otherOwnersMemory.json()).toEqual([]);
  } finally {
    await secondContext.close();
    await page.getByRole('button', { name: 'Удалить', exact: true }).click();
    await page.getByRole('dialog', { name: 'Удалить воспоминание?' })
      .getByRole('button', { name: 'Удалить', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Воспоминание удалено' })).toBeVisible();
  }
});
