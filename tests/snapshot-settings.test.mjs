import {test} from 'node:test';
import assert from 'node:assert/strict';
import {syncSnapshotSettings} from '../public/snapshot-settings.js';

test('설정은 선택한 계정에서만 변경된 좌표를 전송한다',async()=>{
 const original=globalThis.fetch,calls=[];
 try{
  globalThis.fetch=async(url,options)=>{calls.push({url,options});return url==='/api/auth/session'?{ok:true,json:async()=>({user:{profileKey:'account-a'}})}:{ok:true}};
  assert.equal(await syncSnapshotSettings({weather_lat:37.5,weather_lon:127},{accountKey:'account-a'}),'saved');
  assert.equal(calls[1].options.headers['x-snapshot-account'],'account-a');
  assert.deepEqual(JSON.parse(calls[1].options.body),{weather_lat:37.5,weather_lon:127});
  assert.equal(await syncSnapshotSettings({origin_lat:37.5,origin_lon:127},{accountKey:'account-b'}),'changed');
  assert.equal(calls.filter(call=>call.url==='/api/daily-snapshot/settings').length,1);
 }finally{globalThis.fetch=original}
});
