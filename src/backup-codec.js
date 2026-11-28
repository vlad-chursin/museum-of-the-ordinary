const MAX_FILE = 50 * 1024 * 1024;
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const text = (v, limit, required = false) => typeof v === 'string' && v.length <= limit && (!required || v.trim());
export async function makeBackup(memories, exhibitions) {
  const entries = await Promise.all(memories.map(async ({ ownerId, photo, ...m }) => {
    let image = null;
    if (photo) {
      const bytes = new Uint8Array(await photo.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      image = { type: photo.type, data: btoa(binary) };
    }
    return { ...m, photo: image };
  }));
  const content = JSON.stringify({ format: 'ordinary-museum', version: 1, exportedAt: new Date().toISOString(), memories: entries, exhibitions: exhibitions.map(({ownerId,...e})=>e) });
  if (new Blob([content]).size > MAX_FILE) throw new Error('Копия больше 50 МБ. Пока можно переносить только архивы до 50 МБ.');
  return content;
}
export function prepareBackup(content, ownerId, id = () => crypto.randomUUID()) {
  if (typeof content !== 'string' || new Blob([content]).size > MAX_FILE) throw new Error('Выберите файл резервной копии до 50 МБ.');
  let data;
  try { data = JSON.parse(content); } catch { throw new Error('Не удалось прочитать JSON. Выберите резервную копию Музея обычного.'); }
  if (data?.format !== 'ordinary-museum' || data.version !== 1 || !Array.isArray(data.memories) || !Array.isArray(data.exhibitions)) throw new Error('Формат или версия резервной копии не поддерживаются.');
  if (data.memories.length > 1000 || data.exhibitions.length > 1000) throw new Error('В копии слишком много записей (допустимо до 1000 каждого типа).');
  const mapping = new Map();
  const memories = data.memories.map(m => {
    if (!m || !text(m.id,100,true) || mapping.has(m.id) || !text(m.title,120,true) || !text(m.story,20000,true) || !text(m.place||'',160) || !['thing','place','moment'].includes(m.type) || !text(m.date||'',10) || (m.date && (!/^\d{4}-\d{2}-\d{2}$/.test(m.date) || new Date(m.date+'T12:00:00Z').toISOString().slice(0,10)!==m.date))) throw new Error('В копии есть некорректное воспоминание. Ничего не импортировано.');
    const newId = id(); mapping.set(m.id,newId);
    let photo = null;
    if (m.photo) {
      if (!imageTypes.has(m.photo.type) || typeof m.photo.data !== 'string' || m.photo.data.length > 11200000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(m.photo.data)) throw new Error('Некорректная фотография в копии.');
      let bytes;
      try { bytes = Uint8Array.from(atob(m.photo.data), c => c.charCodeAt(0)); } catch { throw new Error('Повреждены данные фотографии.'); }
      const valid = m.photo.type === 'image/jpeg' ? bytes[0]===255 && bytes[1]===216 : m.photo.type==='image/png' ? bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10' : String.fromCharCode(...bytes.slice(0,4))==='RIFF' && String.fromCharCode(...bytes.slice(8,12))==='WEBP';
      if (!valid || bytes.length > 8*1024*1024) throw new Error('Фотография повреждена или больше 8 МБ.');
      photo = new Blob([bytes], {type:m.photo.type});
    }
    return { id:newId, ownerId, title:m.title, story:m.story, place:m.place||'', date:m.date||'', type:m.type, photo, createdAt:Number.isFinite(m.createdAt)?m.createdAt:Date.now(), updatedAt:Date.now() };
  });
  const seen = new Set();
  const exhibitions = data.exhibitions.map(e=>{
    if (!e || !text(e.id,100,true) || seen.has(e.id) || !text(e.title,100,true) || !text(e.intro||'',2000) || !Array.isArray(e.memoryIds) || e.memoryIds.length<2 || e.memoryIds.length>8 || new Set(e.memoryIds).size!==e.memoryIds.length || e.memoryIds.some(x=>!mapping.has(x))) throw new Error('Состав одной из выставок повреждён. Ничего не импортировано.');
    seen.add(e.id);
    return {id:id(),ownerId,title:e.title,intro:e.intro||'',memoryIds:e.memoryIds.map(x=>mapping.get(x)),createdAt:Number.isFinite(e.createdAt)?e.createdAt:Date.now(),updatedAt:Date.now()};
  });
  return {memories,exhibitions};
}
