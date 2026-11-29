import test from 'node:test';
import assert from 'node:assert/strict';
import {saveGoogleIntent,takeGoogleIntent,callbackErrorCode,callbackMessage,recoveryTokenFromHash} from './auth-flow.js';
const storage=()=>{const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};};
test('OAuth returns only to an allowed local view and consumes the intent once',()=>{
 const store=storage();saveGoogleIntent(store,'form',100);assert.equal(takeGoogleIntent(store,200),'form');assert.equal(takeGoogleIntent(store,200),null);
 saveGoogleIntent(store,'https://example.org',100);assert.equal(takeGoogleIntent(store,200),'archive');
 saveGoogleIntent(store,'exhibitions',100);assert.equal(takeGoogleIntent(store,200),'exhibitions');
});
test('stale, future, damaged or unavailable intent storage cannot route a session',()=>{
 const store=storage();saveGoogleIntent(store,'form',100);assert.equal(takeGoogleIntent(store,100+31*60*1000),null);
 saveGoogleIntent(store,'form',100);assert.equal(takeGoogleIntent(store,99),null);
 store.setItem('museum-google-intent','{bad');assert.equal(takeGoogleIntent(store,200),null);
 assert.equal(takeGoogleIntent({getItem(){throw new Error('blocked');}}),null);
});
test('callback errors give a safe message without echoing provider content',()=>{
 assert.match(callbackMessage('access_denied',true),/отменён/);
 assert.match(callbackMessage('<script>unsafe</script>',true),/Google/);
 assert.equal(callbackMessage('<script>unsafe</script>',true).includes('unsafe'),false);
 assert.match(callbackMessage('otp_expired'),/истекла/);
});

test('email callback errors are distinct from Google cancellation', () => {
  assert.equal(callbackErrorCode('?error=access_denied&error_code=otp_expired', ''), 'otp_expired');
  assert.equal(callbackErrorCode('', '#error=access_denied&error_code=otp_expired'), 'otp_expired');
  assert.equal(callbackErrorCode('?error=access_denied', ''), 'access_denied');
  assert.equal(callbackErrorCode('?code=successful-callback', ''), null);
  assert.match(callbackMessage('access_denied'), /Ссылка из письма/);
  assert.match(callbackMessage('access_denied', true), /Вход отменён/);
});

test('only accepts recovery tokens in the fragment', () => {
  const token = 'test_recovery_token_1234';
  assert.equal(recoveryTokenFromHash('#type=recovery&token_hash=' + token), token);
  assert.equal(recoveryTokenFromHash('#type=email&token_hash=' + token), null);
  assert.equal(recoveryTokenFromHash('#type=recovery&token_hash=%3Cscript%3E'), null);
  assert.equal(recoveryTokenFromHash('#type=recovery'), null);
});
