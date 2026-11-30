import http from 'node:http';
import {Readable} from 'node:stream';
import worker from './dist/server/index.js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY;
const origin = process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000';
const ownerEmail = 'cristianhotz@hotmail.com';
const secure = origin.startsWith('https:') ? '; Secure' : '';
const cookie = (value, age) => 'rv_session='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+secure;
const supabase = (path, init = {}, token) => fetch(url+path,{
  ...init,
  headers:{apikey:key,...(token ? {Authorization:'Bearer '+token}:{}),...init.headers},
  signal:AbortSignal.timeout(12000)
});
const html = (body, status = 200) => new Response(body,{status,headers:{
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
  'Content-Security-Policy':"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
}});
const login = (message = '', status = 200) => html(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Acesso Reserva VIP</title><main><h1>Autoescola Reserva VIP</h1><p>${message}</p><form method="post" action="/login"><label>E-mail <input name="email" type="email" required autocomplete="username"></label><p><label>Senha <input name="password" type="password" required autocomplete="current-password"></label></p><button>Entrar</button></form></main></html>`,status);

function database(token) {
  const table='/rest/v1/students';
  return {prepare(sql){
    return {bind(...args){
      return {
        async all(){
          const rows=[];
          for(let offset=0;;offset+=500){
            const res=await supabase(table+'?select=id,record,revision&order=updated_at.desc,id&limit=500&offset='+offset,{},token);
            if(!res.ok) throw new Error('Falha na leitura');
            const batch=await res.json();
            rows.push(...batch);
            if(batch.length<500) break;
          }
          return {results:rows.map(row=>({...row,record:JSON.stringify(row.record)}))};
        },
        async run(){
          const insert=sql.startsWith('INSERT');
          const [record,,id,revision]=args;
          const query=insert ? table+'?on_conflict=user_id,id' : table+'?id=eq.'+encodeURIComponent(id)+'&revision=eq.'+revision;
          const body=insert
            ? {id:args[1],record:JSON.parse(args[2])}
            : {record:JSON.parse(record),revision:revision+1,updated_at:new Date().toISOString()};
          const res=await supabase(query,{method:insert?'POST':'PATCH',headers:{
            'Content-Type':'application/json',
            Prefer:insert?'resolution=ignore-duplicates,return=representation':'return=representation'
          },body:JSON.stringify(body)},token);
          if(!res.ok) throw new Error('Falha na gravação');
          return {meta:{changes:(await res.json()).length}};
        }
      };
    }};
  }};
}

async function route(request) {
  const path=new URL(request.url).pathname;
  if(path==='/healthz') return new Response('ok');
  if(request.method==='POST' && ['/login','/logout'].includes(path) && request.headers.get('Origin')!==origin) return new Response('Origem inválida.',{status:403});
  if(path==='/logout' && request.method==='POST') return new Response(null,{status:303,headers:{Location:'/login','Set-Cookie':cookie('',0)}});
  if(path==='/login' && request.method==='POST'){
    const body=await request.text();
    if(body.length>4096) return login('Não foi possível entrar.',400);
    const form=new URLSearchParams(body);
    if(form.get('email')?.trim().toLowerCase()!==ownerEmail) return login('E-mail ou senha inválidos.',401);
    const response=await supabase('/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:ownerEmail,password:form.get('password')})});
    if(!response.ok) return login('Não foi possível entrar. Confira os dados e tente novamente.',401);
    const session=await response.json();
    if(!session.user?.email_confirmed_at || !session.access_token) return login('Confirme seu e-mail para entrar.',401);
    return new Response(null,{status:303,headers:{Location:'/','Set-Cookie':cookie(session.access_token,session.expires_in),'Cache-Control':'no-store'}});
  }
  if(path==='/login' || path==='/signin-with-chatgpt') return login();
  const token=request.headers.get('Cookie')?.match(/(?:^|; *)rv_session=([A-Za-z0-9_.-]+)/)?.[1];
  const headers=new Headers(request.headers);
  headers.delete('oai-authenticated-user-id');
  if(token){
    const response=await supabase('/auth/v1/user',{},token);
    if(response.ok){
      const user=await response.json();
      if(user.email?.toLowerCase()===ownerEmail && user.email_confirmed_at && !user.is_anonymous) headers.set('oai-authenticated-user-id',user.id);
    }
  }
  if(path==='/' && !headers.has('oai-authenticated-user-id')) return new Response(null,{status:303,headers:{Location:'/login'}});
  return worker.fetch(new Request(request,{headers}),{DB:database(token)});
}

http.createServer(async (incoming,outgoing)=>{
  try {
    const request=new Request(origin+incoming.url,{
      method:incoming.method,headers:incoming.headers,
      ...(['GET','HEAD'].includes(incoming.method)?{}:{body:Readable.toWeb(incoming),duplex:'half'})
    });
    const response=await route(request);
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    if(!outgoing.headersSent) outgoing.writeHead(503,{'Cache-Control':'no-store'});
    outgoing.end('Serviço temporariamente indisponível.');
  }
}).listen(process.env.PORT || 3000,'0.0.0.0');
