import assert from 'node:assert/strict';
import test from 'node:test';
import { prepareMemory } from './memory-draft.js';

const draft = {
  type: 'place',
  title: '  У моря  ',
  story: '  Гуляли до заката.  ',
  place: '  Берег  ',
  date: '2026-11-15',
  photo: new Blob(['test photo'], { type: 'image/jpeg' }),
};

test('prepares a new memory for the signed-in owner', () => {
  const { record } = prepareMemory(draft, 'owner-1');

  assert.match(record.id, /^[a-f0-9-]{36}$/);
  assert.equal(record.ownerId, 'owner-1');
  assert.equal(record.title, 'У моря');
  assert.equal(record.story, 'Гуляли до заката.');
  assert.equal(record.place, 'Берег');
  assert.equal(record.type, draft.type);
  assert.equal(record.date, draft.date);
  assert.equal(record.photo, draft.photo);
  assert.equal(record.createdAt, record.updatedAt);
});

test('preserves identity and creation time when editing a memory', () => {
  const { record } = prepareMemory({
    ...draft,
    id: 'existing',
    createdAt: 1000,
    updatedAt: 2000,
  }, 'owner-1');

  assert.equal(record.id, 'existing');
  assert.equal(record.createdAt, 1000);
  assert.ok(record.updatedAt > 2000);
});

test('does not prepare a memory with whitespace-only required fields', () => {
  assert.deepEqual(prepareMemory({ ...draft, title: '  ', story: '\n\t' }, 'owner-1'), {
    errors: {
      title: 'Добавьте название воспоминания',
      story: 'Расскажите, почему хочется это сохранить',
    },
  });
});
