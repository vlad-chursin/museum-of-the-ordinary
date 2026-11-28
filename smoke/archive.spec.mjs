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

test('saves a memory and finds it after reloading', async ({ page }) => {
  const { SMOKE_EMAIL: email, SMOKE_PASSWORD: password } = process.env;
  if (!email || !password) {
    throw new Error('Укажите SMOKE_EMAIL и SMOKE_PASSWORD тестового аккаунта.');
  }

  const title = `Smoke ${randomUUID()}`;
  const story = 'Тестовое воспоминание для проверки сохранения.';
  await page.goto('./');
  await page.getByRole('button', { name: 'Сохранить первую историю' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel(/^Пароль/).fill(password);
  await page.getByRole('main').getByRole('button', { name: 'Войти', exact: true }).click();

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
  await page.getByRole('heading', { name: title, exact: true }).click();
  await expect(page.getByText(story, { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Удалить', exact: true }).click();
  await page.getByRole('dialog', { name: 'Удалить воспоминание?' })
    .getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Воспоминание удалено' })).toBeVisible();
});
