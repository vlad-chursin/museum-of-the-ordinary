import React, { useEffect, useState } from 'react';
import { Alert, Button, Checkbox, Modal, TextInput, Textarea } from '@mantine/core';
import { stored } from './storage';

export function ExhibitionList({ items, onCreate, onOpen, onArchive }) {
  return <section className="exhibitions-page"><button className="back" onClick={onArchive}>← В архив</button><div className="section-heading"><div><h1 tabIndex="-1">Мои выставки</h1><p>Несколько воспоминаний — одна история.</p></div><Button onClick={onCreate}>Собрать выставку</Button></div>{items.length ? <div className="exhibition-list">{items.map(item => <button className="exhibition-cover" key={item.id} onClick={() => onOpen(item)}><span className="exhibition-caption">Личная выставка · {item.memoryIds.length} воспоминания</span><h2>{item.title}</h2><p>{item.intro || 'Откройте, чтобы пройти эту историю с самого начала.'}</p><span className="text-link">Посмотреть →</span></button>)}</div> : <div className="empty"><h2>Какая история объединяет ваши воспоминания?</h2><p>Выберите от двух до восьми записей, задайте порядок и соберите свою первую выставку.</p><Button variant="outline" onClick={onCreate}>Начать выставку</Button></div>}</section>;
}
export function ExhibitionEditor({ initial, memories, ownerId, onSaved, onCancel, onDirty, onBusy, Photo }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [intro, setIntro] = useState(initial?.intro || '');
  const [ids, setIds] = useState(initial?.memoryIds || []);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const dirty=title!==(initial?.title||'')||intro!==(initial?.intro||'')||JSON.stringify(ids)!==JSON.stringify(initial?.memoryIds||[]);
  useEffect(()=>{onDirty(dirty);return()=>onDirty(false);},[dirty,onDirty]);
  useEffect(()=>{onBusy(busy);return()=>onBusy(false);},[busy,onBusy]);
  const byId = new Map(memories.map(m => [m.id, m]));
  const selected = ids.map(id => byId.get(id)).filter(Boolean);
  function toggle(id) {
    setError('');
    if (ids.includes(id)) setIds(ids.filter(x => x !== id));
    else if (ids.length < 8) setIds([...ids, id]);
    else setError('В одной выставке может быть не больше восьми воспоминаний.');
  }
  function move(index, step) {
    const result = [...ids];
    [result[index], result[index + step]] = [result[index + step], result[index]];
    setIds(result);
  }
  async function save(event) {
    event.preventDefault();
    if (!title.trim()) return setError('Дайте выставке название.');
    if (selected.length < 2 || selected.length > 8 || selected.length !== ids.length) return setError('Выберите от двух до восьми доступных воспоминаний.');
    setBusy(true); setError('');
    const record = { id: initial?.id || crypto.randomUUID(), ownerId, title: title.trim(), intro: intro.trim(), memoryIds: ids, createdAt: initial?.createdAt || Date.now(), updatedAt: Date.now() };
    try { await stored('put', record, 'exhibitions'); onSaved(record); }
    catch { setError('Не удалось сохранить выставку. Выбранные воспоминания остаются в форме. Попробуйте ещё раз.'); }
    finally { setBusy(false); }
  }
  return <section className="exhibition-editor"><button className="back" onClick={onCancel}>← К выставкам</button><h1 tabIndex="-1">{initial ? 'Редактировать выставку' : 'Собрать выставку'}</h1><p className="intro">От двух до восьми воспоминаний. Порядок задаёт вашу историю.</p><form onSubmit={save} noValidate><div className="form-paper"><TextInput required label="Название выставки" value={title} onChange={e => setTitle(e.target.value)} maxLength={100} placeholder="Например, лето, которое осталось со мной"/><Textarea label="Вступление" description="Необязательно" value={intro} onChange={e => setIntro(e.target.value)} maxLength={2000} minRows={3}/></div><h2 className="editor-heading">Выберите воспоминания <span>{ids.length} из 8</span></h2>{memories.length < 2 && <Alert color="yellow">В архиве нужно хотя бы два воспоминания. Вернитесь в архив и добавьте их — затем соберите выставку.</Alert>}<div className="memory-picker">{memories.map(m => <label className={'pick-memory '+(ids.includes(m.id)?'is-picked':'')} key={m.id}><Checkbox checked={ids.includes(m.id)} onChange={() => toggle(m.id)} aria-label={'Включить: '+m.title}/>{m.photo && <Photo blob={m.photo} alt=""/>}<span>{m.title}</span></label>)}</div>{selected.length > 0 && <><h2 className="editor-heading">Порядок просмотра</h2><ol className="exhibition-order">{selected.map((m, index) => <li key={m.id}><span>{m.title}</span><div><Button variant="subtle" size="compact-sm" disabled={index === 0 || busy} onClick={() => move(index,-1)} aria-label={'Выше: '+m.title}>Выше</Button><Button variant="subtle" size="compact-sm" disabled={index === selected.length-1 || busy} onClick={() => move(index,1)} aria-label={'Ниже: '+m.title}>Ниже</Button><Button variant="subtle" size="compact-sm" disabled={busy} onClick={() => toggle(m.id)} aria-label={'Убрать: '+m.title}>Убрать</Button></div></li>)}</ol></>}{error && <Alert color="red" role="alert">{error}</Alert>}<div className="form-actions"><Button type="submit" loading={busy}>Сохранить выставку</Button><Button variant="subtle" onClick={onCancel} disabled={busy}>Отмена</Button></div></form></section>;
}
export function ExhibitionViewer({ exhibition, memories, onBack, onEdit, onDelete, Photo }) {
  const [page, setPage] = useState(-1);
  const [reading,setReading]=useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  function showDeleteConfirmation() {
    setDeleteError('');
    setConfirmDelete(true);
  }

  async function deleteExhibition() {
    setDeleting(true);
    setDeleteError('');
    try {
      await onDelete(exhibition);
    } catch {
      setDeleting(false);
      setDeleteError('Не удалось удалить выставку. Попробуйте ещё раз.');
    }
  }

  const entries = exhibition.memoryIds.map(id => memories.find(m => m.id === id)).filter(Boolean);
  const entry = entries[page];
  useEffect(() => { window.scrollTo(0,0); document.querySelector('.exhibition-view')?.scrollTo(0,0); document.querySelector('.exhibition-view h1, .exhibition-view h2')?.focus(); }, [page,reading]);
  useEffect(()=>{const key=e=>{if(document.querySelector('.photo-modal [role=dialog]'))return;if(e.key==='Escape'){setReading(false);return;}if(e.target.closest('input,textarea,select,button,[contenteditable=true]')||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='ArrowRight'&&page<entries.length-1){e.preventDefault();setPage(p=>p+1);}if(e.key==='ArrowLeft'&&page>=0){e.preventDefault();setPage(p=>p-1);}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[page,entries.length]);
  useEffect(()=>{if(!reading)return;const els=[document.querySelector('header'),document.querySelector('footer')].filter(Boolean);const old=els.map(e=>e.inert);els.forEach(e=>{e.inert=true;});const overflow=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{els.forEach((e,i)=>{e.inert=old[i];});document.body.style.overflow=overflow;};},[reading]);
  return <section className={'exhibition-view '+(reading?'reading-mode':'')}><div className="viewer-toolbar"><button className="back" onClick={onBack}>← Все выставки</button><div className="viewer-tools"><Button variant="subtle" onClick={()=>setReading(!reading)} aria-pressed={reading}>{reading?'Обычный вид':'Режим чтения'}</Button><Button variant="subtle" onClick={onEdit}>Редактировать</Button><Button variant="subtle" color="red" onClick={showDeleteConfirmation}>Удалить выставку</Button></div></div>{page < 0 ? <div className="exhibition-opening"><span className="welcome-kicker">Ваша личная выставка</span><h1 tabIndex="-1">{exhibition.title}</h1>{exhibition.intro && <p>{exhibition.intro}</p>}<span className="exhibition-caption">{entries.length} воспоминания</span><Button onClick={() => setPage(0)} disabled={!entries.length}>Начать просмотр →</Button></div> : entry ? <><div key={page} className={'exhibition-spread '+(!entry.photo?'without-photo':'')}><div className="spread-image">{entry.photo ? <Photo blob={entry.photo} alt={entry.title} enlarge/> : <span className="spread-handwriting">{entry.title}</span>}</div><div className="spread-story"><p className="exhibition-caption">{exhibition.title}</p><h2 tabIndex="-1">{entry.title}</h2>{entry.place && <p className="metadata">{entry.place}</p>}<p className="story">{entry.story}</p></div></div><div className="exhibition-progress" aria-hidden="true"><span style={{width:((page+1)/entries.length*100)+'%'}}/></div><p className="keyboard-hint">← → для переходов · Esc — выйти из режима чтения</p><div className="viewer-navigation"><Button variant="outline" onClick={() => setPage(page-1)}>{page === 0 ? 'К началу' : '← Назад'}</Button><span role="status">{page+1} / {entries.length}</span>{page < entries.length-1 ? <Button onClick={() => setPage(page+1)}>Дальше →</Button> : <Button onClick={onBack}>Завершить просмотр</Button>}</div></> : <Alert color="yellow">Воспоминание недоступно. Вернитесь к выставкам и проверьте её состав.</Alert>}
    <Modal
      opened={confirmDelete}
      onClose={() => !deleting && setConfirmDelete(false)}
      title="Удалить выставку?"
      closeButtonProps={{ 'aria-label': 'Закрыть подтверждение' }}
      centered
    >
      <p>Выставка «{exhibition.title}» будет удалена. Воспоминания останутся в вашем архиве.</p>
      {deleteError && <Alert color="red" role="alert">{deleteError}</Alert>}
      <div className="form-actions">
        <Button variant="default" data-autofocus disabled={deleting} onClick={() => setConfirmDelete(false)}>Отмена</Button>
        <Button color="red" loading={deleting} onClick={deleteExhibition}>Удалить выставку</Button>
      </div>
    </Modal>
  </section>;
}
