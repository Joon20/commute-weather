import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';

const token=()=>randomBytes(32).toString('base64url');
const equal=(a,b)=>{if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
function cookies(header=''){return Object.fromEntries(header.split(';').map(p=>p.trim().split(/=(.*)/s).slice(0,2)).filter(p=>p.length===2))}
export function createGoogleAuth({clientId,clientSecret,redirectUri,now=()=>Date.now(),client}={}){
 let parsed;try{parsed=new URL(redirectUri)}catch{}
 const ready=Boolean(clientId?.trim()&&clientSecret?.trim()&&parsed&&parsed.pathname==='/auth/google/callback'&&(parsed.protocol==='https:'||(parsed.protocol==='http:'&&['localhost','127.0.0.1'].includes(parsed.hostname)))&&!parsed.search&&!parsed.hash);
 const secure=parsed?.protocol==='https:',oauth=ready?(client||new OAuth2Client(clientId,clientSecret,redirectUri)):null,attempts=new Map(),sessions=new Map();
 const cookie=(name,value,maxAge)=>`${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure?'; Secure':''}`;
 const clear=name=>cookie(name,'',0);
 function prune(){const time=now();for(const [key,v] of attempts)if(v.expires<=time)attempts.delete(key);for(const [key,v] of sessions)if(v.expires<=time)sessions.delete(key)}
 function status(header){prune();const session=sessions.get(cookies(header).today_session);return {configured:ready,user:session?{name:session.name,picture:session.picture,profileKey:createHash('sha256').update(session.sub).digest('hex')}:null}}
 function identity(header){prune();const session=sessions.get(cookies(header).today_session);return session?{sub:session.sub,name:session.name}:null}
 function begin(){if(!ready)throw Error('GOOGLE_NOT_CONFIGURED');prune();const state=token(),verifier=token(),nonce=token(),challenge=createHash('sha256').update(verifier).digest('base64url');attempts.set(state,{verifier,nonce,expires:now()+5*60*1000});const url=oauth.generateAuthUrl({response_type:'code',scope:['openid','profile'],state,nonce,code_challenge:challenge,code_challenge_method:'S256'});return {url,cookie:cookie('today_oauth',state,300)}}
 async function finish({header,state,code}){prune();const received=cookies(header).today_oauth,entry=typeof state==='string'?attempts.get(state):null;if(!entry||!equal(received,state)||typeof code!=='string'||!code||code.length>2048)throw Error('INVALID_AUTH_RESPONSE');attempts.delete(state);const {tokens}=await oauth.getToken({code,codeVerifier:entry.verifier,redirect_uri:redirectUri});if(!tokens.id_token)throw Error('MISSING_ID_TOKEN');const ticket=await oauth.verifyIdToken({idToken:tokens.id_token,audience:clientId}),identity=ticket.getPayload();if(!identity?.sub||!equal(identity.nonce,entry.nonce))throw Error('INVALID_ID_TOKEN');const sessionId=token(),name=typeof identity.name==='string'&&identity.name.trim()?identity.name.trim().slice(0,80):'Google 사용자';let picture=null;try{const url=new URL(identity.picture);if(url.protocol==='https:'&&(url.hostname==='googleusercontent.com'||url.hostname.endsWith('.googleusercontent.com')))picture=url.href}catch{}sessions.set(sessionId,{sub:identity.sub,name,picture,expires:now()+7*86400000});return {identity:{sub:identity.sub,name},cookies:[clear('today_oauth'),cookie('today_session',sessionId,7*86400)]}}
 function logout(header){sessions.delete(cookies(header).today_session);return clear('today_session')}
 return {ready,status,identity,begin,finish,logout,clearAttempt:()=>clear('today_oauth')};
}
