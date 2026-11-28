export function prepareMemory(draft, ownerId) {
  const title = draft.title.trim();
  const story = draft.story.trim();
  const errors = {};

  if (!title) errors.title = 'Добавьте название воспоминания';
  if (!story) errors.story = 'Расскажите, почему хочется это сохранить';
  if (Object.keys(errors).length) return { errors };

  const now = Date.now();
  return {
    record: {
      ...draft,
      id: draft.id || crypto.randomUUID(),
      ownerId,
      title,
      story,
      place: draft.place.trim(),
      createdAt: draft.createdAt || now,
      updatedAt: now,
    },
  };
}
