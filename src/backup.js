import { database } from './storage.js';
import { cloudConfigured } from './cloud/client.js';
import { cloudRestore } from './cloud/repository.js';
export { makeBackup, prepareBackup } from './backup-codec.js';
export async function restoreBackup(prepared) {
  if(cloudConfigured)return cloudRestore(prepared);
  const db = await database();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['memories','exhibitions'],'readwrite');
    for (const m of prepared.memories) tx.objectStore('memories').add(m);
    for (const e of prepared.exhibitions) tx.objectStore('exhibitions').add(e);
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
    tx.onabort=()=>reject(tx.error||new Error('Восстановление отменено'));
  });
}
