const assets = __ASSETS__;
const stages = ['Matrícula', 'Exames iniciais', 'Teoria', 'Prova teórica', 'Aulas práticas', 'Exame prático', 'Concluído'];
const categories = ['A', 'B', 'AB', 'C', 'D', 'E'];

function response(body, status = 200) {
  return Response.json(body, {status, headers:{'Cache-Control':'no-store'}});
}

async function api(request, env, owner, path) {
  if (path === '/api/alunos' && request.method === 'GET') {
    const {results} = await env.DB.prepare(
      'SELECT id, record, revision FROM students WHERE owner = ? ORDER BY updated_at DESC, id'
    ).bind(owner).all();
    return response(results.map(row => ({...JSON.parse(row.record), id: row.id, revision: row.revision})));
  }
  const match = path.match(/^\/api\/alunos\/([a-f0-9-]{36})$/);
  if (!match) return response({error:'Endereço inválido.'}, 404);
  if (request.method !== 'PUT') return response({error:'Método inválido.'}, 405);
  if (request.headers.get('Origin') !== new URL(request.url).origin) return response({error:'Origem inválida.'}, 403);
  const raw = await request.text();
  if (raw.length > 65000) return response({error:'Registro muito longo.'}, 413);
  let input;
  try { input = JSON.parse(raw); } catch { return response({error:'Dados inválidos.'}, 400); }
  if (!input || !Number.isInteger(input.revision) || input.revision < 0) return response({error:'Versão inválida.'}, 400);
  const record = {};
  const fields = {name:180,phone:30,cpf:20,category:2,stage:30,date:10,amount:16,payment:350,service:1000,notes:3000,contract:26000,signedOn:10};
  for (const [field, max] of Object.entries(fields)) {
    if (typeof input[field] !== 'string' || input[field].length > max) return response({error:'Confira o preenchimento dos campos.'}, 400);
    record[field] = input[field].trim();
  }
  const optionalFields = {address:350,mode:30,packageOption:2,gearbox:22,lessonsA:3,lessonsB:3,minutesA:3,minutesB:3,subtotalA:16,otherAmount:16,examVehicle:90,contractMode:6,vehicle:25,payType:10,cashMethod:8,entry:16,installments:2,parcel:16,paymentDetails:160,recyclingContract:16000,recordType:10,cnh:20,recyclingProcess:50,recyclingMode:40,recyclingProvider:180,recyclingSchedule:200,recyclingScope:1000,recyclingFees:350};
  for (const [field,max] of Object.entries(optionalFields)) {
    const value = input[field] ?? '';
    if (typeof value !== 'string' || value.length > max) return response({error:'Confira os campos do contrato.'},400);
    record[field] = value.trim();
  }
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
  if (!record.name || !(categories.includes(record.category) || (record.recordType === 'reciclagem' && record.category === '')) || !stages.includes(record.stage) || !validDate(record.date) ||
      (record.signedOn && (!validDate(record.signedOn) || !record.contract)) ||
      (record.amount && (!/^\d+(\.\d{1,2})?$/.test(record.amount) || Number(record.amount) > 10000000))) {
    return response({error:'Confira nome, categoria, etapa, datas e valor.'}, 400);
  }
  const id = match[1];
  const serialized = JSON.stringify(record);
  const result = input.revision === 0
    ? await env.DB.prepare('INSERT OR IGNORE INTO students (owner, id, record) VALUES (?, ?, ?)').bind(owner,id,serialized).run()
    : await env.DB.prepare('UPDATE students SET record = ?, revision = revision + 1, updated_at = CURRENT_TIMESTAMP WHERE owner = ? AND id = ? AND revision = ?').bind(serialized,owner,id,input.revision).run();
  if (!result.meta.changes) return response({error:'Este cadastro foi alterado em outra sessão. Reabra a ficha para atualizar.'},409);
  return response({...record,id,revision:input.revision+1});
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const owner = request.headers.get('oai-authenticated-user-id');
    if (!owner) {
      if (path === '/' && request.method === 'GET') return Response.redirect(new URL('/signin-with-chatgpt?return_to=%2F', request.url),302);
      return response({error:'Entre com sua conta para acessar o painel.'},401);
    }
    if (path.startsWith('/api/')) {
      try { return await api(request, env, owner, path); }
      catch (error) {
        console.error(error.message);
        return response({error:'A conexão com o banco falhou. Tente novamente.'},503);
      }
    }
    const asset = Object.hasOwn(assets,path) ? assets[path] : null;
    if (!asset) return new Response('Página não encontrada.',{status:404});
    return new Response(asset[1],{headers:{
      'Content-Type':asset[0], 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'",
      'Referrer-Policy':'no-referrer'
    }});
  }
};


