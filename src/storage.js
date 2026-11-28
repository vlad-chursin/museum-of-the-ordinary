import { cloudConfigured } from './cloud/client.js';
import { cloudStored } from './cloud/repository.js';
let connection;
export function database() {
  return connection ||= new Promise((resolve, reject) => {
    const request = indexedDB.open('ordinary-museum', 2);
    request.onupgradeneeded = () => {
      for (const name of ['memories', 'profiles', 'exhibitions']) {
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = undefined; };
      resolve(db);
    };
    request.onerror = () => { connection = undefined; reject(request.error); };
    request.onblocked = () => { connection = undefined; reject(new Error('Закройте другие вкладки приложения и повторите попытку.')); };
  });
}
export async function stored(action,value,name='memories'){
 if(cloudConfigured && name!=='profiles')return cloudStored(action,value,name);
 return localStored(action,value,name);
}
export async function localStored(action, value, name = 'memories') {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(name, action === 'getAll' || action === 'get' ? 'readonly' : 'readwrite');
    const request = tx.objectStore(name)[action](...(value === undefined ? [] : [value]));
    let result;
    request.onsuccess = () => { result = request.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Операция отменена'));
  });
}
