import { prepareMemory } from './memory-draft.js';
import React, { useEffect, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { MantineProvider, Button, TextInput, Textarea, Select, Modal, FileButton, Alert, Loader, Checkbox } from '@mantine/core';
import '@mantine/core/styles.css';
import '@fontsource/lora/cyrillic-400.css';
import '@fontsource/lora/cyrillic-400-italic.css';
import '@fontsource/lora/cyrillic-500.css';
import '@fontsource/golos-text/cyrillic-400.css';
import '@fontsource/golos-text/cyrillic-500.css';
import '@fontsource/caveat/cyrillic-400.css';
import './style.css';
import BackupPanel from './BackupPanel';
import { stored } from './storage';
import { supabase } from './cloud/client';
import AuthPanel from './cloud/AuthPanel';
import { takeGoogleIntent, callbackErrorCode, callbackMessage, recoveryTokenFromHash } from './cloud/auth-flow.js';
import LocalArchive from './cloud/LocalArchive';
import { ExhibitionList, ExhibitionEditor, ExhibitionViewer } from './Exhibitions';

const types = [{value:'thing',label:'Вещь'},{value:'place',label:'Место'},{value:'moment',label:'Момент'}];
const filters = [{value:'all',label:'Все'}, {value:'thing',label:'Вещи'}, {value:'place',label:'Места'}, {value:'moment',label:'Моменты'}];
const examples = [
 {id:'demo-sea',demo:true,type:'place',title:'Там, где слышно только море',story:'В последний день мы вышли к воде без телефонов. Потом всё-таки вернулись за камерой. Хотелось забрать с собой хотя бы этот серый цвет.',date:'2025-09-14',place:'У моря',photo:import.meta.env.BASE_URL+'photos/sea.jpg',createdAt:4},
 {id:'demo-note',demo:true,type:'moment',title:'«Доедешь — напиши»',story:'Каждый раз перед дорогой. Три слова, в которых помещается вся забота. Сохраняю здесь, потому что к таким вещам слишком легко привыкнуть.',date:'',place:'',photo:null,createdAt:3},
 {id:'demo-morning',demo:true,type:'moment',title:'Утро, которое никуда не спешило',story:'Кофе остыл, книгу так и не открыли. Весь завтрак проговорили о какой-то ерунде. Хорошее было воскресенье.',date:'2025-04-06',place:'Дома',photo:import.meta.env.BASE_URL+'photos/morning.jpg',createdAt:2},
 {id:'demo-thing',demo:true,type:'thing',title:'Билет между страницами',story:'Нашла его в книге спустя два года. Уже не помню название фильма, зато помню, как мы шли домой пешком и смеялись всю дорогу.',date:'',place:'',photo:null,createdAt:1}
];
const blank = () => ({ type:'thing', title:'', story:'', date:'', place:'', photo:null });
function Photo({blob,enlarge=false,alt='',...props}){
 const [url,setUrl]=useState(''),[opened,setOpened]=useState(false),[zoom,setZoom]=useState(false);
 useEffect(()=>{setOpened(false);setZoom(false);if(!blob){setUrl('');return;}if(typeof blob==='string'){setUrl(blob);return;}const u=URL.createObjectURL(blob);setUrl(u);return()=>URL.revokeObjectURL(u);},[blob]);
 if(!url)return null;
 const image=<img src={url} alt={alt} {...props}/>;
 if(!enlarge)return image;
 return <><button className="photo-examine" aria-label={'Рассмотреть фотографию: '+alt} onClick={()=>{setZoom(false);setOpened(true);}}>{image}<span className="photo-examine-hint" aria-hidden="true">Рассмотреть <span>＋</span></span></button><Modal opened={opened} onClose={()=>setOpened(false)} title={alt||'Фотография'} size="90%" centered zIndex={350} className="photo-modal" closeButtonProps={{'aria-label':'Закрыть фотографию'}}><div className="photo-inspector-tools"><span>Фотография без обрезки</span><Button variant="subtle" aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?'Вписать в окно':'Увеличить'}</Button></div><div className={'photo-inspector '+(zoom?'is-zoomed':'')} tabIndex={0} role="region" aria-label="Просмотр фотографии"><img src={url} alt={alt}/></div></Modal></>;
}

const dateLabel = value => value ? new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',year:'numeric'}).format(new Date(value+'T12:00:00')) : '';
function Welcome({onStart,onBrowse}){
 return <div className="welcome">
 <section className="welcome-hero" aria-labelledby="welcome-title"><div className="welcome-copy"><p className="welcome-kicker">Личный архив воспоминаний</p><h1 id="welcome-title">У обычных вещей<br/>бывают <em>важные<br/>истории.</em></h1><p className="welcome-description">Билет из кино, окно старой квартиры, утро у моря. Соберите то, что дорого именно вам — вместе с историей, которую не расскажет фотография.</p><div className="welcome-actions"><Button onClick={onStart}>Сохранить первую историю</Button><button className="text-link" onClick={onBrowse}>Заглянуть в альбом <span aria-hidden="true">↗</span></button></div><p className="welcome-footnote">Личный аккаунт. Можно начать с пары строк.</p></div>
 <div className="welcome-collage" aria-label="Фотографии и записки из демонстрационного альбома"><figure className="cover-photo cover-sea"><img src={import.meta.env.BASE_URL+'photos/sea.jpg'} alt="Волны у каменистого берега"/><figcaption>Тот самый день у моря</figcaption></figure><div className="cover-note"><p>«Доедешь —<br/>напиши»</p><span>Три слова, которые<br/>хочется сохранить.</span></div><figure className="cover-photo cover-morning"><img src={import.meta.env.BASE_URL+'photos/morning.jpg'} alt="Кофе, книга и цветы на утреннем столе"/></figure><span className="collage-caption">Фрагменты примерного альбома</span></div></section>
 <section className="how-section" id="how-it-works" aria-labelledby="how-title"><div className="how-heading"><p className="welcome-kicker">С чего начать</p><h2 id="how-title">Не нужно помнить всё.<br/><em>Начните с одного.</em></h2></div><div className="how-steps"><div><h3>Выберите воспоминание</h3><p>Вещь, место или момент. Подойдёт даже мелочь, которую понимаете только вы.</p></div><div><h3>Расскажите его историю</h3><p>Что случилось и почему вам это дорого? Добавьте фотографию, если она есть.</p></div><div><h3>Возвращайтесь к нему</h3><p>История останется в вашем архиве. Её можно перечитать и дополнить в любой момент.</p></div></div></section>
 <section className="invite-section"><div><span className="invite-handwritten">Можно без красивого повода</span><h2>Что вы не хотите забыть?</h2><p>Первое воспоминание уже есть у вас. Осталось дать ему место.</p></div><Button onClick={onStart}>Начать свой архив</Button></section>
 <aside className="storage-note"><h3>Доступно только вам</h3><p>Ваши записи и фотографии хранятся в личном аккаунте Supabase. Войдите с другого устройства, чтобы открыть свой архив. Демонстрационный альбом доступен без входа.</p></aside>
 </div>;
}
function App(){
 const [demo,setDemo]=useState(true);
 const archivePosition=useRef({y:0,id:null});
 const [profile,setProfile]=useState(null),[exhibitions,setExhibitions]=useState([]),[authUser,setAuthUser]=useState(null),[recovery,setRecovery]=useState(false),[authReady,setAuthReady]=useState(false);
 const [recoveryToken,setRecoveryToken]=useState(() => recoveryTokenFromHash(window.location.hash));
 const [authTarget,setAuthTarget]=useState('archive');
 const [activeExhibition,setActiveExhibition]=useState(null);

 const [records,setRecords]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[filter,setFilter]=useState('all'),[view,setViewNow]=useState('home'),[current,setCurrent]=useState(null),[draft,setDraft]=useState(blank),[errors,setErrors]=useState({}),[busy,setBusy]=useState(false),[remove,setRemove]=useState(false),[notice,setNotice]=useState('');
 const [query,setQuery]=useState(''),[sort,setSort]=useState('newest'),[editorDirty,setEditorDirty]=useState(false),[pendingLeave,setPendingLeave]=useState(null);
 const memoryDirty=view==='form' && ['title','story','place','date','type','photo'].some(k=>draft[k] !== (current?current[k]:blank()[k]));
 const dirtyRef=useRef(false);dirtyRef.current=memoryDirty||editorDirty;
 function requestLeave(action){if(busy)return true;if(dirtyRef.current){setPendingLeave(()=>action);return true;}return false;}
 function setView(next){if(requestLeave(()=>setView(next)))return;setViewNow(next);}
 function discard(){const action=pendingLeave;dirtyRef.current=false;setEditorDirty(false);setPendingLeave(null);action?.();}
 useEffect(()=>{if(!memoryDirty&&!editorDirty)return;const warn=e=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[memoryDirty,editorDirty]);
 useEffect(()=>{
  if(recoveryToken){
   history.replaceState({},'',window.location.pathname);
   setViewNow('login');
  }
  const googleTarget=(()=>{try{return takeGoogleIntent(window.sessionStorage);}catch{return null;}})();
  if(googleTarget){setAuthTarget(googleTarget);setViewNow('login');}
  const callbackError=callbackErrorCode(window.location.search, window.location.hash);
  if(callbackError){setError(callbackMessage(callbackError,Boolean(googleTarget)));setViewNow('login');history.replaceState({},'',window.location.pathname);}
  if(!supabase){setLoading(false);setAuthReady(true);setError('Не настроено подключение Supabase.');return;}
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   setAuthUser(session?.user||null);setAuthReady(true);
   if(event==='PASSWORD_RECOVERY'){setRecovery(true);setViewNow('login');}
   if(event==='SIGNED_OUT'){setRecords([]);setExhibitions([]);setProfile(null);setRecovery(false);setViewNow('home');}
  });
  let active=true;
  supabase.auth.getSession().then(({error})=>{if(active&&error){setAuthReady(true);setLoading(false);setError(callbackMessage(error.code,Boolean(googleTarget)));setViewNow('login');}}).catch(()=>{if(active){setAuthReady(true);setLoading(false);setError('Не удалось восстановить вход. Попробуйте войти ещё раз.');setViewNow('login');}});
  return()=>{active=false;subscription.unsubscribe();};
 },[]);
 useEffect(()=>{
  if(!authReady)return;
  let cancelled=false;archivePosition.current={y:0,id:null};setRecords([]);setExhibitions([]);setCurrent(null);setActiveExhibition(null);
  if(!authUser){setProfile(null);setLoading(false);return;}
  setLoading(true);setProfile({id:authUser.id,name:authUser.user_metadata?.display_name||authUser.user_metadata?.full_name||authUser.user_metadata?.name||authUser.email});
  Promise.all([stored('getAll'),stored('getAll',undefined,'exhibitions')]).then(([m,e])=>{if(!cancelled){setRecords(m);setExhibitions(e);}}).catch(()=>{if(!cancelled)setError('Не удалось загрузить облачный архив. Проверьте соединение и настройку таблиц Supabase.');}).finally(()=>{if(!cancelled)setLoading(false);});
  return()=>{cancelled=true;};
 },[authReady,authUser?.id]);
 useEffect(()=>{if(authUser&&!recovery&&!recoveryToken&&view==='login'&&!loading){setDemo(false);setQuery('');setFilter('all');if(authTarget==='form'){setCurrent(null);setDraft(blank());setViewNow('form');}else setViewNow(authTarget);}},[authUser?.id,recovery,loading]);
 const ownRecords=profile?records.filter(r=>r.ownerId===profile.id):[];
 const ownExhibitions=profile?exhibitions.filter(e=>e.ownerId===profile.id):[];

 function requireProfile(target){if(requestLeave(()=>requireProfile(target)))return;if(loading)return;setNotice('');setError('');if(!profile){setAuthTarget(target);setView('login');return;}if(target==='form')form();else{setDemo(false);setView(target);}}
 async function logout(){if(requestLeave(logout))return;setBusy(true);try{const {error}=await supabase.auth.signOut();if(error)throw error;setQuery('');setDraft(blank());setNotice('Вы вышли из аккаунта');}catch{setError('Не удалось выйти. Проверьте соединение и повторите попытку.');}finally{setBusy(false);}}
 async function deleteExhibition(exhibition) {
  setBusy(true);
  try {
   await stored('delete', exhibition.id, 'exhibitions');
   setExhibitions(items => items.filter(item => item.id !== exhibition.id));
   setActiveExhibition(null);
   setViewNow('exhibitions');
   setNotice('Выставка удалена');
  } finally {
   setBusy(false);
  }
 }
 function editExhibition(item=null){setNotice('');setActiveExhibition(item);setError('');setView('exhibition-editor');}

 useEffect(()=>{if(view==='archive'){const frame=requestAnimationFrame(()=>{window.scrollTo(0,archivePosition.current.y);const id=archivePosition.current.id;if(id)document.querySelector('[data-memory-id="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});});return()=>cancelAnimationFrame(frame);}window.scrollTo(0,0);document.querySelector('main h1')?.focus();},[view]);
 function home(section){if(requestLeave(()=>home(section)))return;setView('home');setError('');requestAnimationFrame(()=>requestAnimationFrame(()=>section?document.getElementById(section)?.scrollIntoView({behavior:'smooth'}):window.scrollTo(0,0)));}
 function openArchive(isDemo){if(requestLeave(()=>openArchive(isDemo)))return;archivePosition.current={y:0,id:null};setQuery('');if(!isDemo&&!profile){requireProfile('archive');return;}setDemo(isDemo);setFilter('all');setView('archive');setError('');setNotice('');window.scrollTo(0,0);}
 const change=(key,value)=>{setDraft(d=>({...d,[key]:value}));setErrors(e=>({...e,[key]:undefined}));};
 function form(record){if(requestLeave(()=>form(record)))return;if(!profile){requireProfile('form');return;}setDraft(record?{...record}:blank());setCurrent(record||null);setErrors({});setError('');setView('form');setNotice('');}
 async function photo(file){if(!file)return; if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setErrors(e=>({...e,photo:'Выберите JPG, PNG или WebP.'}));return;}if(file.size>8*1024*1024){setErrors(e=>({...e,photo:'Фотография должна быть не больше 8 МБ.'}));return;}try{const bitmap=await createImageBitmap(file);bitmap.close();change('photo',file);}catch{setErrors(e=>({...e,photo:'Не удалось прочитать изображение. Выберите другой файл.'}));}}
 async function save(e){e.preventDefault();if(!profile)return;const {errors: validationErrors, record}=prepareMemory(draft,profile.id);if(validationErrors){setErrors(validationErrors);return;}setBusy(true);setError('');try{await stored('put',record);setRecords(r=>[...r.filter(x=>x.id!==record.id),record]);setCurrent(record);dirtyRef.current=false;setViewNow('detail');setNotice('Воспоминание сохранено');}catch{setError('Не удалось сохранить. Проверьте соединение с Supabase. Текст остаётся в форме — попробуйте фотографию меньшего размера.');}finally{setBusy(false);}}
 async function destroy(){if(ownExhibitions.some(e=>e.memoryIds.includes(current.id))){setRemove(false);setError('Это воспоминание входит в выставку. Сначала уберите его из состава выставки.');return;}setBusy(true);try{await stored('delete',current.id);setRecords(r=>r.filter(x=>x.id!==current.id));setRemove(false);setView('archive');setCurrent(null);setNotice('Воспоминание удалено');}catch{setRemove(false);setError('Не удалось удалить запись. Попробуйте ещё раз.');}finally{setBusy(false);}}
 const collection=demo?examples:ownRecords;
 const visible=collection.filter(r=>(filter==='all'||r.type===filter)&&[r.title,r.story,r.place].join(' ').toLocaleLowerCase('ru').includes(query.trim().toLocaleLowerCase('ru'))).sort((a,b)=>sort==='title'?a.title.localeCompare(b.title,'ru'):sort==='oldest'?a.createdAt-b.createdAt:b.createdAt-a.createdAt);
 return <><header className="topbar"><a href="#" className="brand" onClick={e=>{e.preventDefault();home();}}>Музей<br/><span>обычного</span></a><nav aria-label="Основная навигация" className="main-nav"><button aria-current={view==='home'?'page':undefined} onClick={()=>home()}>О проекте</button><button onClick={()=>home('how-it-works')}>Как это работает</button><button onClick={()=>requireProfile('exhibitions')} aria-current={view.startsWith('exhibition')?'page':undefined}>Выставки</button><button aria-current={view==='archive'&&!demo?'page':undefined} onClick={()=>openArchive(false)}>Мой архив <span aria-hidden="true">↗</span></button>{profile?<button onClick={logout} className="profile-action" title={'Открыт архив: '+profile.name}>Выйти <span>({profile.name})</span></button>:<button onClick={()=>requireProfile('archive')}>Войти</button>}</nav></header>
 <main aria-busy={loading}>{error&&<Alert color="red" role="alert">{error}</Alert>}{view==='login'?<AuthPanel target={authTarget} recovery={recovery} recoveryToken={recoveryToken} onRecoveryVerified={()=>{setRecoveryToken(null);setRecovery(true);}} onBack={()=>{setRecoveryToken(null);home();}} onPasswordChanged={()=>{setRecovery(false);setViewNow('archive');}}/>:
 view==='exhibitions'?<ExhibitionList items={ownExhibitions} onCreate={()=>editExhibition()} onOpen={e=>{setActiveExhibition(e);setView('exhibition-view');}} onArchive={()=>openArchive(false)}/>:
 view==='exhibition-editor'?<ExhibitionEditor key={activeExhibition?.id||'new'} initial={activeExhibition} memories={ownRecords} ownerId={profile.id} Photo={Photo} onDirty={setEditorDirty} onBusy={setBusy} onCancel={()=>setView('exhibitions')} onSaved={e=>{dirtyRef.current=false;setEditorDirty(false);setExhibitions(items=>[...items.filter(x=>x.id!==e.id),e]);setActiveExhibition(e);setViewNow('exhibition-view');setNotice('Выставка сохранена');}}/>:
 view==='exhibition-view'?<ExhibitionViewer key={activeExhibition.id} exhibition={activeExhibition} memories={ownRecords} Photo={Photo} onBack={()=>setView('exhibitions')} onEdit={()=>editExhibition(activeExhibition)} onDelete={deleteExhibition}/>:
 view==='home'?<Welcome onStart={()=>{setDemo(false);form();}} onBrowse={()=>openArchive(true)}/>:view==='archive'?<><div className="album-nav"><button className="back" onClick={()=>home()}>← О проекте</button><div className="album-switch" role="group" aria-label="Выбор архива"><button aria-pressed={!demo} onClick={()=>openArchive(false)}>Мой архив</button><button aria-pressed={demo} onClick={()=>openArchive(true)}>Пример альбома</button></div></div><section className="hero"><h1>Мои<br/><em>воспоминания</em></h1><div className="hero-bottom"><p>{!demo&&profile?profile.name+' · ваш личный архив':'Вещи и истории, которые остаются с нами.'}</p><Button onClick={()=>{setDemo(false);form();}} leftSection={<span aria-hidden="true">＋</span>}>Добавить воспоминание</Button></div></section>
 {!demo&&profile&&<div className="archive-exhibition-link"><button className="text-link" onClick={()=>requireProfile('exhibitions')}>Мои выставки →</button><button className="text-link" onClick={()=>editExhibition()}>Собрать выставку из воспоминаний</button></div>}{demo&&<div className="demo-caption">Пример альбома <span>· Вымышленные истории для знакомства с интерфейсом</span></div>}<div className="archive-search"><TextInput aria-label="Поиск воспоминаний" placeholder="Найти историю, название или место" value={query} onChange={e=>setQuery(e.target.value)} rightSection={query?<button className="clear-search" aria-label="Очистить поиск" onClick={()=>setQuery('')}>×</button>:null}/><Select aria-label="Сортировка воспоминаний" value={sort} onChange={setSort} allowDeselect={false} data={[{value:'newest',label:'Сначала новые'},{value:'oldest',label:'Сначала ранние'},{value:'title',label:'По названию'}]}/></div><div className="archive-tools"><div role="group" aria-label="Тип воспоминаний" className="filters">{filters.map(f=><button key={f.value} aria-pressed={filter===f.value} className={filter===f.value?'selected':''} onClick={()=>setFilter(f.value)}>{f.label}</button>)}</div></div>
 {error&&<Alert color="red" role="alert">{error}</Alert>}{loading?<div className="loading"><Loader color="#974A35"/><p>Открываем архив…</p></div>:visible.length?<section className="grid" aria-label="Воспоминания">{visible.map((r,i)=><button className={'memory-card paper-'+(i%4)+' '+(!r.photo?'text-card':'')} key={r.id} data-memory-id={r.id} onClick={()=>{archivePosition.current={y:window.scrollY,id:r.id};setCurrent(r);setView('detail');setNotice('');}}>{r.photo?<div className="photo-frame"><Photo blob={r.photo} alt={r.title}/></div>:null}<div className="card-copy"><h2>{r.title}</h2><p>{r.story}</p>{(r.date||r.place)&&<div className="metadata">{[dateLabel(r.date),r.place].filter(Boolean).join(' · ')}</div>}</div></button>)}</section>:<section className="empty"><h2>{query.trim()?'Ничего не нашлось':collection.length?'Здесь пока нет воспоминаний':'С чего начнём?' }</h2><p>{query.trim()?'Попробуйте другое слово или сбросьте поиск и категорию.':collection.length?'Добавьте историю в эту категорию или посмотрите весь архив.':'Сохраните вещь, место или момент,\nк которым хочется возвращаться.'}</p>{collection.length?<Button variant="subtle" onClick={()=>{setQuery('');setFilter('all');}}>Сбросить фильтры</Button>:<Button variant="outline" onClick={()=>{setDemo(false);form();}}>Добавить воспоминание</Button>}</section>}{!demo&&profile&&<BackupPanel memories={ownRecords} exhibitions={ownExhibitions} ownerId={profile.id} onRestored={data=>{setRecords(r=>[...r,...data.memories]);setExhibitions(e=>[...e,...data.exhibitions]);setQuery('');setFilter('all');}}/>}{!demo&&profile&&<LocalArchive/>}</>:
 view==='form'?<section className="form-page"><button className="back" onClick={()=>setView(current?'detail':'archive')}>← {current?'К воспоминанию':'В архив'}</button><h1 tabIndex="-1">{current?'Редактировать воспоминание':'Что хочется сохранить?'}</h1><p className="intro">Название и история обязательны. Остальное — по желанию.</p><form onSubmit={save} noValidate><div className="form-paper"><Select label="Что это?" data={types} value={draft.type} onChange={v=>change('type',v)} allowDeselect={false} required/><TextInput label="Название" placeholder="Например, чашка из первой квартиры" value={draft.title} maxLength={120} onChange={e=>change('title',e.target.value)} error={errors.title} required/><Textarea label="История" placeholder="Что вы помните? Почему это важно для вас?" minRows={6} autosize maxRows={20} maxLength={20000} value={draft.story} onChange={e=>change('story',e.target.value)} error={errors.story} required/>
 <div className="photo-field"><span className="field-label">Фотография <span className="optional">необязательно</span></span>{draft.photo?<div className="upload-preview"><Photo blob={draft.photo} alt="Предпросмотр фотографии"/></div>:<p>Иногда остаётся только история. Её тоже достаточно.</p>}<div className="photo-actions"><FileButton onChange={photo} accept="image/png,image/jpeg,image/webp">{props=><Button {...props} variant="outline">{draft.photo?'Заменить фото':'Выбрать фотографию'}</Button>}</FileButton>{draft.photo&&<Button variant="subtle" onClick={()=>change('photo',null)}>Убрать фото</Button>}</div><small>JPG, PNG или WebP · до 8 МБ</small>{errors.photo&&<p className="error" role="alert">{errors.photo}</p>}</div>
 <div className="field-row"><TextInput type="date" label="Дата" description="Если помните" value={draft.date} onChange={e=>change('date',e.target.value)}/><TextInput label="Место" description="Если хочется указать" placeholder="Город, дом или любимый уголок" maxLength={160} value={draft.place} onChange={e=>change('place',e.target.value)}/></div></div>{error&&<Alert color="red" role="alert">{error}</Alert>}<div className="form-actions"><Button type="submit" loading={busy}>Сохранить воспоминание</Button><Button variant="subtle" disabled={busy} onClick={()=>setView(current?'detail':'archive')}>Отмена</Button></div><p className="local-note">Запись сохранится в вашем аккаунте Supabase.</p></form></section>:
 <article className="detail"><button className="back" onClick={()=>{setView('archive');setError('');}}>← В архив</button><div className="detail-paper"><h1 tabIndex="-1">{current.title}</h1>{(current.date||current.place)&&<p className="detail-meta">{[dateLabel(current.date),current.place].filter(Boolean).join(' · ')}</p>}{current.photo&&<div className="detail-photo"><Photo blob={current.photo} alt={current.title} enlarge/></div>}<p className="story">{current.story}</p></div><div className="detail-actions">{current.demo?<><span className="demo-label">Демонстрационная история</span><Button onClick={()=>{setDemo(false);form();}}>Добавить свою историю</Button></>:<><Button variant="outline" onClick={()=>form(current)}>Редактировать</Button><Button variant="subtle" color="red" onClick={()=>setRemove(true)}>Удалить</Button></>}</div>{error&&<Alert color="red" role="alert">{error}</Alert>}</article>}
 <div className="status" role="status">{notice}</div></main><footer><span className="footer-stamp">Музей обычного</span><span>Воспоминания — в вашем личном аккаунте</span></footer><Modal opened={!!pendingLeave} onClose={()=>setPendingLeave(null)} title="Оставить изменения?" centered><p>В форме есть несохранённые изменения. Если уйти сейчас, они будут потеряны.</p><div className="form-actions"><Button onClick={()=>setPendingLeave(null)}>Продолжить редактирование</Button><Button variant="subtle" color="red" onClick={discard}>Уйти без сохранения</Button></div></Modal><Modal opened={remove} onClose={()=>!busy&&setRemove(false)} title="Удалить воспоминание?" centered><p>«{current?.title}» будет удалено. Восстановить запись не получится.</p><div className="form-actions"><Button variant="default" onClick={()=>setRemove(false)} disabled={busy}>Отмена</Button><Button color="red" onClick={destroy} loading={busy}>Удалить</Button></div></Modal></>;
}
createRoot(document.getElementById('root')).render(<MantineProvider theme={{fontFamily:'Golos Text, system-ui, sans-serif',primaryColor:'terracotta',colors:{terracotta:['#fbede7','#f2d6ca','#e5b5a0','#d6957a','#c9785a','#b45b40','#974a35','#7d3b2a','#693022','#55271d']},primaryShade:6,defaultRadius:6,headings:{fontFamily:'Lora, Georgia, serif'},components:{Button:{defaultProps:{size:'md'}},TextInput:{defaultProps:{size:'md'}},Textarea:{defaultProps:{size:'md'}},Select:{defaultProps:{size:'md'}}}}}><App/></MantineProvider>);
