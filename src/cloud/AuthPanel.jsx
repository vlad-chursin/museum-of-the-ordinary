import React, { useEffect, useState } from 'react';
import { Alert, Button, PasswordInput, TextInput } from '@mantine/core';
import { supabase, authRedirect, googleProviderEnabled } from './client';
import { saveGoogleIntent, clearGoogleIntent, callbackMessage } from './auth-flow.js';

function messageFor(error) {
  if (error?.code === 'provider_disabled') return 'Вход через Google ещё не подключён. Пока войдите по email и паролю.';
  if (error?.code === 'invalid_credentials') return 'Проверьте email и пароль.';
  if (error?.code === 'email_not_confirmed') return 'Подтвердите email по ссылке из письма, затем войдите.';
  if (error?.status === 429) return 'Слишком много запросов. Подождите немного и попробуйте снова.';
  if (error?.code === 'weak_password') return 'Пароль не соответствует требованиям. Используйте не меньше 12 символов.';
  return 'Не удалось выполнить запрос. Проверьте соединение и повторите попытку.';
}
// Mount after the application's auth subscription has handled recovery/session state.
export default function AuthPanel({ recovery = false, recoveryToken, target = 'archive', onBack, onRecoveryVerified, onPasswordChanged }) {
  const [mode,setMode] = useState(recovery ? 'update' : 'login');
  const [email,setEmail] = useState(''),[password,setPassword] = useState(''),[confirm,setConfirm] = useState(''),[name,setName] = useState('');
  const [busy,setBusy] = useState(false),[googleBusy,setGoogleBusy] = useState(false),[error,setError] = useState(''),[message,setMessage] = useState('');
  useEffect(()=>{if(recovery)setMode('update');},[recovery]);
  useEffect(()=>{const restore=e=>{if(e.persisted){setBusy(false);setGoogleBusy(false);try{clearGoogleIntent(window.sessionStorage);}catch{}}};window.addEventListener('pageshow',restore);return()=>window.removeEventListener('pageshow',restore);},[]);
  function switchMode(next) { setMode(next);setError('');setMessage('');setPassword('');setConfirm(''); }
  async function googleSignIn() {
    if (busy) return;
    setError('');setMessage('');setBusy(true);setGoogleBusy(true);
    let leaving = false;
    try {
      if (!supabase) throw new Error('Supabase is not configured');
      if (!await googleProviderEnabled()) throw Object.assign(new Error('Google is not configured'), {code:'provider_disabled'});
      saveGoogleIntent(window.sessionStorage, target);
      const {data,error} = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {redirectTo: authRedirect(), skipBrowserRedirect: true, queryParams: {prompt: 'select_account'}},
      });
      if (error) throw error;
      if (!data?.url) throw new Error('Missing OAuth URL');
      window.location.assign(data.url);
      leaving = true;
    } catch (e) {
      try { clearGoogleIntent(window.sessionStorage); } catch {}
      setError(messageFor(e));
    } finally {
      if (!leaving) {setBusy(false);setGoogleBusy(false);}
    }
  }
  async function verifyRecovery() {
    setBusy(true);
    setError('');
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: recoveryToken,
        type: 'recovery',
      });
      if (error || !data.session) {
        setError(callbackMessage(error?.code));
        return;
      }
      onRecoveryVerified();
    } catch {
      setError('Не удалось проверить ссылку. Проверьте соединение и попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();setError('');setMessage('');
    if (!supabase) {setError('Подключение Supabase ещё не настроено.');return;}
    if (mode !== 'update' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {setError('Укажите корректный email.');return;}
    if (mode === 'signup' && !name.trim()) {setError('Укажите имя.');return;}
    if (mode !== 'reset' && !password) {setError('Введите пароль.');return;}
    if ((mode === 'signup'||mode === 'update') && (password.length < 12 || password.length > 128)) {setError('Используйте пароль от 12 до 128 символов.');return;}
    if ((mode === 'signup'||mode === 'update') && password !== confirm) {setError('Пароли не совпадают.');return;}
    setBusy(true);
    try {
      let result;
      if (mode === 'login') result = await supabase.auth.signInWithPassword({email:email.trim(),password});
      else if (mode === 'signup') {
        result = await supabase.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:authRedirect(),data:{display_name:name.trim()}}});
        if (!result.error) setMessage('Если регистрация доступна для этого адреса, мы отправили письмо. Откройте ссылку в этом же браузере, затем войдите.');
      } else if (mode === 'reset') {
        result = await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:authRedirect()});
        if (!result.error) setMessage('Если для адреса есть учётная запись, на него придёт ссылка. Откройте её в этом же браузере.');
      } else {
        result = await supabase.auth.updateUser({password});
        if (!result.error) {setPassword('');setConfirm('');setMessage('Пароль обновлён.');onPasswordChanged?.();}
      }
      if (result.error) throw result.error;
      setPassword('');setConfirm('');
    } catch (e) {setError(messageFor(e));}
    finally {setBusy(false);}
  }
  if (recoveryToken) {
    return (
      <section className="login-page">
        <button className="back" disabled={busy} onClick={onBack}>← О проекте</button>
        <h1 tabIndex="-1">Подтвердить восстановление</h1>
        <div className="form-paper">
          <p>Подтвердите запрос, чтобы задать новый пароль.</p>
          {error && <Alert color="red" role="alert">{error}</Alert>}
          <Button loading={busy} disabled={!supabase} onClick={verifyRecovery}>Продолжить восстановление</Button>
        </div>
      </section>
    );
  }

  const heading = mode==='signup'?'Создать свой архив':mode==='reset'?'Восстановить доступ':mode==='update'?'Новый пароль':'С возвращением';
  return <section className="login-page"><button className="back" disabled={busy} onClick={onBack}>← О проекте</button><h1 tabIndex="-1">{heading}</h1><p className="intro">{mode==='reset'?'Отправим ссылку для восстановления доступа.':mode==='update'?'Задайте новый пароль для своей учётной записи.':'Ваши воспоминания — в личной учётной записи.'}</p><form className="form-paper" onSubmit={submit} noValidate>{(mode==='login'||mode==='signup')&&<div className="google-auth"><Button type="button" variant="outline" fullWidth loading={googleBusy} disabled={busy&&!googleBusy||!supabase} onClick={googleSignIn}>Войти через Google</Button><p className="google-auth-note">Выберите свой Google-аккаунт. Пароль от Google здесь не нужен.</p><div className="auth-divider"><span>или по email</span></div></div>}<fieldset disabled={busy} className="auth-fields">{mode==='signup'&&<TextInput label="Имя" value={name} onChange={e=>setName(e.target.value)} autoComplete="name" required maxLength={50}/>} {mode!=='update'&&<TextInput type="email" label="Email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required maxLength={254}/>} {mode!=='reset'&&<PasswordInput label={mode==='update'?'Новый пароль':'Пароль'} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==='login'?'current-password':'new-password'} required maxLength={128} description={mode!=='login'?'Не меньше 12 символов':undefined}/>} {(mode==='signup'||mode==='update')&&<PasswordInput label="Повторите пароль" value={confirm} onChange={e=>setConfirm(e.target.value)} autoComplete="new-password" required maxLength={128}/>}</fieldset>{error&&<Alert color="red" role="alert">{error}</Alert>}{message&&<Alert color="green" role="status">{message}</Alert>}<Button type="submit" loading={busy&&!googleBusy} disabled={!supabase||googleBusy}>{mode==='signup'?'Зарегистрироваться':mode==='reset'?'Отправить ссылку':mode==='update'?'Сохранить пароль':'Войти'}</Button>{mode==='login'&&<><Button variant="subtle" disabled={busy} onClick={()=>switchMode('reset')}>Не помню пароль</Button><p className="local-note">Ещё нет аккаунта? <button className="text-link" disabled={busy} onClick={()=>switchMode('signup')}>Создать</button></p></>}{(mode==='signup'||mode==='reset')&&<Button variant="subtle" disabled={busy} onClick={()=>switchMode('login')}>У меня уже есть аккаунт</Button>}</form></section>;
}
