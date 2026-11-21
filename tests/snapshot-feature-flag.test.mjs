import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,cp,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';

async function freePort(){const s=createServer();await new Promise((resolve,reject)=>s.once('error',reject).listen(0,'127.0.0.1',resolve));const port=s.address().port;await new Promise(resolve=>s.close(resolve));return port}
async function start(flag){
 const root=resolve('.'),dir=await mkdtemp(join(tmpdir(),'snapshot-flag-'));
 for(const path of ['server.mjs','src','public','db'])await cp(join(root,path),join(dir,path),{recursive:true});
 await symlink(join(root,'node_modules'),join(dir,'node_modules'),'dir');
 const port=await freePort(),child=spawn(process.execPath,['server.mjs'],{cwd:dir,env:{PATH:process.env.PATH,HOST:'127.0.0.1',PORT:String(port),PUBLIC_BETA:'true',...(flag?{DAILY_SNAPSHOT_ENABLED:flag}:{})},stdio:['ignore','pipe','pipe']});
 try{await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('server startup timeout')),5000);child.stdout.on('data',data=>{if(String(data).includes('Weather dashboard listening')){clearTimeout(timer);resolve()}});child.once('exit',()=>{clearTimeout(timer);reject(Error('server exited before ready'))})})}catch(error){child.kill();await rm(dir,{recursive:true,force:true});throw error}
 return {base:`http://127.0.0.1:${port}`,close:async()=>{child.kill();await new Promise(resolve=>child.once('exit',resolve));await rm(dir,{recursive:true,force:true})}};
}
for(const [flag,enabled] of [[undefined,false],['true',true]])test(`snapshot deployment flag ${enabled?'enabled':'defaults off'}`,async()=>{
 const server=await start(flag);
 try{
  const status=await (await fetch(server.base+'/api/auth/session')).json();assert.equal(status.snapshotEnabled,enabled);
  const response=await fetch(server.base+'/api/daily-snapshot');assert.equal(response.status,enabled?401:404);
  const settings=await fetch(server.base+'/api/daily-snapshot/settings',{method:'POST',headers:{origin:server.base,'content-type':'application/json'},body:'{}'});assert.equal(settings.status,enabled?401:404);
 }finally{await server.close()}
});
