import { supabase } from './client';
import { makeBackup, prepareBackup } from '../backup-codec.js';
async function userId(){const {data,error}=await supabase.auth.getUser();if(error||!data.user)throw new Error('Войдите в аккаунт.');return data.user.id;}
export async function encodeMemory(m){const data=JSON.parse(await makeBackup([m],[]));return data.memories[0];}
function decodeMemory(row){const data=prepareBackup(JSON.stringify({format:'ordinary-museum',version:1,memories:[row.payload],exhibitions:[]}),row.owner_id,()=>row.id);return data.memories[0];}
export async function cloudStored(action,value,name='memories'){
 const owner=await userId();const table=name==='exhibitions'?'museum_exhibitions':'museum_memories';
 if(action==='getAll'){const {data,error}=await supabase.from(table).select('id,owner_id,payload').eq('owner_id',owner);if(error)throw error;return name==='exhibitions'?data.map(r=>({...r.payload,id:r.id,ownerId:r.owner_id})):data.map(decodeMemory);}
 if(action==='put'){const {ownerId,...input}=value;const payload=name==='exhibitions'?input:await encodeMemory(input);const {error}=await supabase.from(table).upsert({id:value.id,owner_id:owner,payload});if(error)throw error;return value;}
 if(action==='delete'){const {error}=await supabase.from(table).delete().eq('id',value).eq('owner_id',owner);if(error)throw error;return;}
 throw new Error('Неподдерживаемая операция');
}
export async function cloudRestore(prepared){await userId();const memories=await Promise.all(prepared.memories.map(encodeMemory));const exhibitions=prepared.exhibitions.map(({ownerId,...e})=>e);const {error}=await supabase.rpc('museum_restore',{p_memories:memories,p_exhibitions:exhibitions});if(error)throw error;}
