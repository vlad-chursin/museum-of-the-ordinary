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

test('explains an expired email link on the published app', async ({ page }) => {
  await page.goto('./?error=access_denied&error_code=otp_expired');
  await expect(page.getByRole('alert')).toContainText('Ссылка из письма недействительна');
  await expect(page).not.toHaveURL(/error_code/);
});

test('requires an explicit click before verifying a recovery token', async ({ page }) => {
  const token = 'test_recovery_token_1234';
  const body = { token_hash: token, type: 'recovery' };
  const requests = [];
  await page.route('**/auth/v1/verify', async route => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({
      status: 403,
      json: { code: 'otp_expired', message: 'Synthetic expired token' },
    });
  });

  await page.goto('./#type=recovery&token_hash=' + token);
  await expect(page.getByRole('heading', { name: 'Подтвердить восстановление' })).toBeVisible();
  await expect(page).not.toHaveURL(/token_hash/);
  expect(requests).toEqual([]);

  await page.getByRole('button', { name: 'Продолжить восстановление' }).click();
  await expect(page.getByRole('alert')).toContainText('Ссылка из письма недействительна');
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject(body);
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

test('deletes a two-memory exhibition while preserving its memories', async ({ page }) => {
  test.setTimeout(90_000);
  const { SMOKE_EMAIL: email, SMOKE_PASSWORD: password } = process.env;
  if (!email || !password) {
    throw new Error('Укажите SMOKE_EMAIL и SMOKE_PASSWORD тестового аккаунта.');
  }

  const title = 'Smoke выставка ' + randomUUID();
  const titles = [title + ' билет', title + ' записка'];
  const main = page.getByRole('main');
  const navigation = page.getByRole('navigation', { name: 'Основная навигация' });
  const openArchive = () => navigation.getByRole('button', { name: 'Мой архив', exact: true }).click();
  const archiveHeading = name => main.getByRole('heading', { name, exact: true });

  await page.goto('./');
  await openArchive();
  await signIn(page, email, password);
  for (const memoryTitle of titles) {
    const addMemory = main.getByRole('button', { name: 'Добавить воспоминание', exact: true });
    await addMemory.first().click();
    await main.getByLabel('Название').fill(memoryTitle);
    await main.getByLabel('История').fill('Вымышленная история для проверки удаления выставки.');
    await main.getByRole('button', { name: 'Сохранить воспоминание', exact: true }).click();
    await expect(archiveHeading(memoryTitle)).toBeVisible();
    await main.getByRole('button', { name: '← В архив', exact: true }).click();
  }

  await main.getByRole('button', { name: 'Собрать выставку из воспоминаний' }).click();
  await main.getByLabel('Название выставки').fill(title);
  for (const memoryTitle of titles) {
    await main.getByRole('checkbox', { name: 'Включить: ' + memoryTitle, exact: true }).check();
  }
  await main.getByRole('button', { name: 'Сохранить выставку' }).click();
  await expect(archiveHeading(title)).toBeVisible();

  const exhibitions = navigation.getByRole('button', { name: 'Выставки', exact: true });
  await page.reload();
  await expect(navigation.getByRole('button', { name: /^Выйти/ })).toBeVisible();
  await openArchive();
  await archiveHeading(titles[0]).click();
  const confirmMemoryDeletion = page.getByRole('dialog', { name: 'Удалить воспоминание?' });
  await main.getByRole('button', { name: 'Удалить', exact: true }).click();
  await confirmMemoryDeletion.getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(main.getByRole('alert').filter({ hasText: 'Это воспоминание входит в выставку.' }).first()).toBeVisible();

  await exhibitions.click();
  await archiveHeading(title).click();
  const deleteExhibition = main.getByRole('button', { name: 'Удалить выставку', exact: true });
  const confirmExhibitionDeletion = page.getByRole('dialog', { name: 'Удалить выставку?' });
  await deleteExhibition.click();
  await confirmExhibitionDeletion.getByRole('button', { name: 'Отмена' }).click();
  await expect(archiveHeading(title)).toBeVisible();
  await deleteExhibition.click();
  await confirmExhibitionDeletion.getByRole('button', { name: 'Удалить выставку', exact: true }).click();
  await expect(archiveHeading('Мои выставки')).toBeVisible();
  await expect(archiveHeading(title)).toHaveCount(0);

  await page.reload();
  await expect(navigation.getByRole('button', { name: /^Выйти/ })).toBeVisible();
  await expect(main).toHaveAttribute('aria-busy', 'false');
  await exhibitions.click();
  await expect(archiveHeading('Мои выставки')).toBeVisible();
  await expect(archiveHeading(title)).toHaveCount(0);

  await openArchive();
  for (const memoryTitle of titles) await expect(archiveHeading(memoryTitle)).toBeVisible();
  for (const memoryTitle of titles) {
    await archiveHeading(memoryTitle).click();
    await main.getByRole('button', { name: 'Удалить', exact: true }).click();
    await confirmMemoryDeletion.getByRole('button', { name: 'Удалить', exact: true }).click();
    await expect(main.getByRole('status').filter({ hasText: 'Воспоминание удалено' })).toBeVisible();
  }
});
