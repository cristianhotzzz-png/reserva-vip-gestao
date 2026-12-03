import {prices,modes,costsText,generateContract,packages,paymentText} from './contract.js';

const contractStates = ['Sem contrato','Em preparação','Assinado'];
const $ = id => document.getElementById(id);
const form = $('studentForm');
const fields = form.elements;
const localDate = value => value ? value.split('-').reverse().join('/') : '—';
const today = () => new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
const contractState = row => row.signedOn ? 'Assinado' : row.contract ? 'Em preparação' : 'Sem contrato';
let students = [];
let tab = 'overview';
let current;
let loadError = '';
let loading = true;
let saving = false;
let pane = 'record';
let contractMode = '';

function node(tag, value, className) {
  const element = document.createElement(tag);
  if (value !== undefined) element.textContent = value;
  if (className) element.className = className;
  return element;
}

function options(select, first, values) {
  select.replaceChildren(...(first ? [new Option(first, '')] : []), ...values.map(value => new Option(value,value)));
}

function normalize(text) {
  return text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
}

function render() {
  const signed = students.filter(row => row.signedOn).length;
  const stats = [['Alunos cadastrados',students.length],['Contratos assinados',signed],['Contratos pendentes',students.length-signed]];
  $('stats').replaceChildren(...stats.map(([label,value]) => {
    const card = node('div',undefined,'stat');
    card.append(node('span',label),node('strong',loading || loadError ? '—' : String(value)));
    return card;
  }));
  const contracts = tab === 'contracts';
  const query = normalize($('search').value.trim());
  const digits = query.replace(/\D/g,'');
  const chosen = $('filter').value;
  const rows = students.filter(row =>
    (!chosen || chosen === contractState(row)) &&
    (!query || normalize([row.name,row.cpf,row.phone].join(' ')).includes(query) ||
    (digits && !/[a-z]/.test(query) && [row.cpf,row.phone].some(value => value.replace(/\D/g,'').includes(digits))))
  );
  const headers = contracts ? ['Aluno','Categoria','Situação','Assinado em','Ação'] : ['Aluno','Categoria','Matrícula','Ação'];
  const headings = node('tr');
  for (const label of headers) headings.append(node('th',label));
  $('columns').replaceChildren(headings);
  $('count').textContent = loading || loadError ? '' : rows.length + (rows.length === 1 ? ' registro' : ' registros');
  $('rows').replaceChildren(...rows.map(row => {
    const tr = node('tr');
    const status = contractState(row);
    const badge = node('td');
    badge.append(node('span',status,'pill'+(['Assinado','Concluído'].includes(status) ? ' done' : '')));
    const action = node('td');
    const button = node('button',contracts ? 'Ver contrato' : 'Abrir ficha','secondary');
    button.addEventListener('click',() => open(row,contracts ? 'contract' : 'record'));
    action.append(button);
    tr.append(node('td',row.name),node('td',row.category),...(contracts ? [badge] : []),node('td',localDate(contracts ? row.signedOn : row.date)),action);
    return tr;
  }));
  $('empty').hidden = Boolean(rows.length) && !loadError;
  $('empty').replaceChildren();
  if (loading) $('empty').append(node('p','Carregando cadastros…'));
  else if (loadError) {
    const retry = node('button','Tentar novamente','secondary');
    retry.onclick = load;
    $('empty').append(node('p',loadError),retry);
  } else if (!rows.length) {
    $('empty').append(node('strong',students.length ? 'Nenhum resultado' : 'Nenhum aluno cadastrado'),node('p',students.length ? 'Ajuste a busca ou o filtro.' : 'Use Novo aluno para fazer a primeira matrícula.'));
  }
}

function selectTab(next) {
  tab = next;
  const info = {
    overview:['Visão geral','Acompanhe as matrículas e os contratos da Reserva VIP.'],
    students:['Alunos','Consulte e atualize as fichas de matrícula.'],
    contracts:['Contratos','Prepare contratos individuais e acompanhe as assinaturas.']
  };
  $('pageTitle').textContent = info[tab][0];
  $('subtitle').textContent = info[tab][1];
  $('tableTitle').textContent = tab === 'contracts' ? 'Contratos por aluno' : 'Alunos';
  $('stats').hidden = tab !== 'overview';
  $('filter').hidden = tab !== 'contracts';
  options($('filter'),'Todas as situações',contractStates);
  for (const button of document.querySelectorAll('[data-tab]')) {
    button.classList.toggle('active',button.dataset.tab === tab);
    button.setAttribute('aria-pressed',String(button.dataset.tab === tab));
  }
  render();
}

function selectPane(next) {
  pane = next;
  $('recordPane').hidden = pane !== 'record';
  $('contractPane').hidden = pane !== 'contract';
  for (const button of document.querySelectorAll('[data-pane]')) {
    button.classList.toggle('selected',button.dataset.pane === pane);
    button.setAttribute('aria-pressed',String(button.dataset.pane === pane));
  }
}

function updatePackageFields() {
  const category = fields.category.value;
  $('gearField').hidden = category === 'A';
  for (const key of ['lessonsA','lessonsB','subtotalA']) $(key).hidden = category !== 'AB';
  $('directCosts').textContent = costsText(category,fields.mode.value);
}

function updatePaymentFields(selection = fields.installments.value) {
  const type = fields.payType.value;
  $('cashField').hidden = type !== 'À vista';
  $('entryField').hidden = $('parcelField').hidden = type !== 'Boleto';
  $('installmentField').hidden = type !== 'Boleto' && type !== 'Crédito';
  $('paymentDates').hidden = !type;
  const maximum = type === 'Boleto' ? 3 : 12;
  const choices = Array.from({length:maximum},(_,index) => new Option((index+1)+'x',String(index+1)));
  if (type === 'Crédito') choices.unshift(new Option('À vista','0'));
  fields.installments.replaceChildren(new Option('Selecione',''),...choices);
  fields.installments.value = [...fields.installments.options].some(option => option.value === selection) ? selection : '';
  updatePaymentSummary();
}

function updatePaymentSummary() {
  try { $('paymentSummary').textContent = paymentText(formRecord()); }
  catch { $('paymentSummary').textContent = current?.payment && !fields.payType.value ? 'Pagamento registrado: '+current.payment : ''; }
}

function formRecord() {
  return {...Object.fromEntries(new FormData(form)),stage:current?.stage || 'Matrícula'};
}

function generated() {
  return generateContract(formRecord());
}

function showContractError(error) {
  selectPane('record');
  $('formError').textContent = error.message;
}

function open(row, initialPane) {
  current = row || {id:crypto.randomUUID(),revision:0};
  if (fields.category.options.length > 3) fields.category.remove(3);
  form.reset();
  resetRecycling(row);
  contractMode = row?.payType ? row.contractMode || 'auto' : row ? 'manual' : 'auto';
  fields.category.value = row?.category || 'B';
  fields.mode.value = row?.mode || (row ? '' : modes[0]);
  if (row && !['A','B','AB'].includes(row.category)) fields.category.add(new Option(row.category,row.category));
  for (const field of Object.keys(row || {})) {
    if (fields.namedItem(field)) fields.namedItem(field).value = row[field];
  }
  updatePackageFields();
  updatePaymentFields(row?.installments || '');
  if (!row) fields.date.value = today();
  $('modalTitle').textContent = row ? row.name : 'Novo aluno';
  $('formError').textContent = '';
  selectPane(initialPane);
  $('editor').showModal();
}

async function request(url, init) {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || 'Não foi possível conectar ao painel.');
  return data;
}

async function load() {
  loading = true;
  loadError = '';
  render();
  try { students = await request('/api/alunos'); }
  catch (error) { loadError = error.message; }
  finally { loading = false; render(); }
}

form.addEventListener('invalid', event => {
  if ($('recordPane').contains(event.target)) selectPane('record');
  else selectPane('contract');
},true);
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (saving) return;
  if (contractMode === 'auto' && !current.signedOn) {
    try { fields.contract.value = generated(); }
    catch (error) { showContractError(error); return; }
  }
  saving = true;
  const record = formRecord();
  record.payment = current.payment || '';
  if (record.payType) {
    try { record.payment = paymentText(record); }
    catch (error) { saving = false; showContractError(error); return; }
  }
  const controls = form.querySelectorAll('fieldset,input,select,textarea,button');
  for (const control of controls) control.disabled = true;
  $('formError').textContent = '';
  try {
    const created = await request('/api/alunos/'+current.id,{
      method:'PUT',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...record,contractMode,recyclingContract:current.recyclingContract || '',revision:current.revision})
    });
    students = [created,...students.filter(row => row.id !== created.id)];
    $('editor').close();
    render();
  } catch (error) {
    $('formError').textContent = error.message;
  } finally {
    for (const control of controls) control.disabled = false;
    saving = false;
  }
});

function updatePrice() {
  const price = prices[fields.category.value]?.[fields.packageOption.value];
  fields.amount.value = price ?? '';
  updatePaymentSummary();
}
fields.category.onchange = () => { updatePackageFields(); updatePrice(); };
fields.mode.onchange = updatePackageFields;
fields.packageOption.onchange = updatePrice;
fields.payType.onchange = () => updatePaymentFields('');
form.addEventListener('input',updatePaymentSummary);
fields.contract.addEventListener('input', () => { contractMode = 'manual'; });
$('draft').onclick = () => {
  if ((fields.signedOn.value || (contractMode === 'manual' && fields.contract.value.trim())) &&
      !confirm('Substituir o texto atual e limpar a data de assinatura?')) return;
  try {
    fields.contract.value = generated();
    fields.signedOn.value = '';
    current = {...current,signedOn:''};
    contractMode = 'auto';
    $('formError').textContent = '';
    fields.contract.focus();
  } catch (error) { showContractError(error); }
};
$('print').onclick = () => {
  if (contractMode === 'auto' && !current.signedOn) {
    try { fields.contract.value = generated(); }
    catch (error) { showContractError(error); return; }
  }
  if (!fields.contract.value.trim()) {
    $('formError').textContent = 'Preencha o texto do contrato antes de imprimir.';
    fields.contract.focus();
    return;
  }
  $('formError').textContent = '';
  $('paper').textContent = fields.contract.value;
  window.print();
};
$('editor').addEventListener('cancel', event => { if (saving) event.preventDefault(); });
$('close').onclick = () => $('editor').close();
$('add').onclick = () => open(null,'record');
const backupButton = node('button','Baixar backup','secondary');
backupButton.type = 'button';
$('add').before(backupButton);
backupButton.onclick = async () => {
  backupButton.disabled = true;
  backupButton.textContent = 'Preparando backup…';
  try {
    const records = await request('/api/alunos', {cache:'no-store'});
    if (!Array.isArray(records)) throw new Error('O painel retornou um formato inesperado.');
    const backup = {version:1, exportedAt:new Date().toISOString(), students:records};
    const file = new Blob([JSON.stringify(backup,null,2)], {type:'application/json;charset=utf-8'});
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'reserva-vip-backup-'+today()+'.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch (error) {
    window.alert('Não foi possível baixar o backup. '+error.message);
  } finally {
    backupButton.disabled = false;
    backupButton.textContent = 'Baixar backup';
  }
};
$('filter').onchange = render;
$('search').oninput = render;
for (const button of document.querySelectorAll('[data-tab]')) button.onclick = () => selectTab(button.dataset.tab);
for (const button of document.querySelectorAll('[data-pane]')) button.onclick = () => selectPane(button.dataset.pane);

const recycling = node('details');
const recyclingBody = node('div');
const recyclingTitle = node('summary','Contrato de reciclagem de condutores infratores');
const recyclingStatus = node('p');
recyclingStatus.setAttribute('role','status');
const recyclingFields = {};
for (const [key,label] of Object.entries({
  cnh:'Número da CNH', process:'Número do processo (se houver)', modality:'Modalidade ou prestador autorizado',
  schedule:'Período e local ou plataforma', price:'Valor do serviço contratado (R$)', payment:'Forma de pagamento e vencimentos',
  scope:'Serviço contratado com o CFC'
})) {
  const wrapper = node('label',label);
  const input = node('input');
  input.maxLength = 250;
  recyclingFields[key] = input;
  wrapper.append(input);
  recyclingBody.append(wrapper);
}
const recyclingText = node('textarea');
recyclingText.rows = 12;
recyclingText.maxLength = 16000;
const recyclingLabel = node('label','Texto do contrato de reciclagem');
recyclingLabel.append(recyclingText);
const recyclingButtons = node('div',undefined,'contract-actions');
for (const [label,handle] of [
  ['Gerar contrato',generateRecycling],
  ['Salvar contrato',saveRecycling],
  ['Imprimir / salvar em PDF',printRecycling]
]) {
  const button = node('button',label,'secondary');
  button.type = 'button';
  button.onclick = handle;
  recyclingButtons.append(button);
}
recyclingBody.append(recyclingButtons,recyclingLabel);
recycling.append(recyclingTitle,recyclingStatus,recyclingBody);
$('contractPane').append(recycling);

function resetRecycling(row) {
  recycling.open = false;
  recyclingBody.hidden = !row;
  recyclingStatus.textContent = row ? '' : 'Salve a ficha do aluno antes de emitir este contrato.';
  recyclingText.value = row?.recyclingContract || '';
  for (const input of Object.values(recyclingFields)) input.value = '';
}

function generateRecycling() {
  if (!current?.revision || saving) return;
  const {name,cpf,phone,address} = current;
  const v = Object.fromEntries(Object.entries(recyclingFields).map(([key,input]) => [key,input.value.trim()]));
  const price = Number(v.price.replace(',','.'));
  if (!name || !cpf || !address || !v.cnh || !v.modality || !v.schedule || !v.scope || !v.payment || !/^\d+(?:[.,]\d{1,2})?$/.test(v.price) || !Number.isFinite(price)) {
    recyclingStatus.textContent = 'Confira nome, CPF e endereço na ficha. Preencha CNH, modalidade, período, serviço, valor e pagamento.';
    return;
  }
  if (recyclingText.value.trim() && !confirm('Substituir o texto atual do contrato de reciclagem?')) return;
  const amount = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(price);
  recyclingText.value = [
    'CONTRATO DE PRESTAÇÃO DE SERVIÇOS — RECICLAGEM DE CONDUTORES INFRATORES',
    'CFC: AUTO ESCOLA RESERVA VIP LTDA · CNPJ 65.081.277/0001-31\nAv. Coronel Rogério Borba, 1297, Sala 2, Centro, Reserva–PR · WhatsApp (42) 99923-0294',
    'Condutor: '+name+' · CPF '+cpf+' · CNH '+v.cnh+'\nEndereço: '+address+(phone ? '\nWhatsApp: '+phone : '')+(v.process ? '\nProcesso: '+v.process : ''),
    '1. OBJETO\nServiço contratado: '+v.scope+'.\nModalidade e prestador: '+v.modality+'.\nPeríodo e local ou plataforma: '+v.schedule+'.\nO curso, a frequência, a avaliação e os registros seguem as regras vigentes do órgão de trânsito. Quando houver prestador externo, o CFC responde pelos serviços próprios descritos neste instrumento.',
    '2. PREÇO E PAGAMENTO\nValor do serviço do CFC: '+amount+'.\nPagamento: '+v.payment+'.\nTaxas do DETRAN e serviços de terceiros, quando aplicáveis, são informados separadamente e pagos diretamente ao respectivo prestador. Serviços extras dependem de autorização prévia.',
    '3. OBRIGAÇÕES\nO CFC prestará o serviço contratado, informará as etapas e entregará comprovantes. O condutor apresentará documentos válidos e cumprirá prazos, frequência e avaliações exigidas. A aprovação, a regularização da CNH e a liberação para dirigir dependem do cumprimento dos requisitos e da decisão do órgão competente.',
    '4. CANCELAMENTO E REMARCAÇÃO\nPedidos podem ser feitos pelo WhatsApp do CFC. Em contratação fora do estabelecimento, aplica-se o direito legal de arrependimento de sete dias, com devolução integral na hipótese legal. Nos demais casos, o CFC apresentará demonstrativo dos serviços efetivamente prestados e da devolução cabível. Se o CFC inviabilizar o serviço, oferecerá reposição sem custo ou a restituição legalmente cabível.',
    '5. DADOS PESSOAIS\nOs dados serão usados para matrícula, execução, pagamento e obrigações legais. O compartilhamento será limitado ao necessário para essas finalidades. Solicitações podem ser enviadas ao canal do CFC.',
    'Reserva–PR, ____ de __________________ de ______.\n\nCondutor: ________________________________________\n\nRepresentante do CFC: ______________________________'
  ].join('\n\n');
  recyclingStatus.textContent = 'Contrato gerado. Confira e salve antes de fechar a ficha.';
}

async function saveRecycling() {
  if (!current?.revision || saving) return;
  if (!recyclingText.value.trim()) {
    recyclingStatus.textContent = 'Gere ou preencha o texto do contrato primeiro.';
    return;
  }
  saving = true;
  try {
    const saved = await request('/api/alunos/'+current.id,{
      method:'PUT',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...current,recyclingContract:recyclingText.value})
    });
    current = saved;
    students = students.map(row => row.id === saved.id ? saved : row);
    recyclingStatus.textContent = 'Contrato de reciclagem salvo.';
    render();
  } catch (error) { recyclingStatus.textContent = error.message; }
  finally { saving = false; }
}

function printRecycling() {
  if (!recyclingText.value.trim()) {
    recyclingStatus.textContent = 'Gere ou preencha o texto do contrato primeiro.';
    return;
  }
  $('paper').textContent = recyclingText.value;
  window.print();
}


const photoButton = node('button','Cadastrar por foto','secondary');
photoButton.type = 'button';
const uploadDialog = node('dialog');
const uploadForm = node('form');
const uploadHead = node('div',undefined,'modal-head');
const uploadHeading = node('h2','Cadastrar por foto');
uploadHeading.id = 'uploadStudentHeading';
uploadDialog.setAttribute('aria-labelledby',uploadHeading.id);
uploadHead.append(uploadHeading);
const uploadBody = node('div',undefined,'modal-body');
const documentInputs = {};
for (const [key,title] of [['detran','1. Taxa do DETRAN'],['student','2. Ficha do aluno e pagamentos']]) {
  const label = node('label',title);
  const input = node('input');
  input.name = key;
  input.type = 'file';
  input.accept = '.jpg,.jpeg,.pdf,image/jpeg,application/pdf';
  input.required = true;
  label.append(input);
  uploadBody.append(label);
  documentInputs[key] = input;
}
const uploadStatus = node('p','JPG ou PDF, até 5 MB por arquivo.');
uploadStatus.setAttribute('role','status');
uploadBody.append(uploadStatus);
const uploadFooter = node('footer');
const cancelUpload = node('button','Cancelar','secondary');
cancelUpload.type = 'button';
cancelUpload.onclick = () => uploadDialog.close();
const submitUpload = node('button','Ler documentos','primary');
submitUpload.type = 'submit';
uploadFooter.append(cancelUpload,submitUpload);
uploadForm.append(uploadHead,uploadBody,uploadFooter);
uploadDialog.append(uploadForm);
document.body.append(uploadDialog);
$('add').before(photoButton);
photoButton.onclick = () => {
  uploadForm.reset();
  uploadStatus.textContent = 'JPG ou PDF, até 5 MB por arquivo. Os documentos serão enviados à API da OpenAI para leitura.';
  uploadDialog.showModal();
};
uploadDialog.addEventListener('cancel',event=>{ if (submitUpload.disabled) event.preventDefault(); });

function fillFromPhoto(data) {
  const cpfDigits = String(data.cpf || '').replace(/\D/g,'');
  const normalized = name => (name || '').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
  if (students.some(row=>(cpfDigits.length===11 && row.cpf?.replace(/\D/g,'')===cpfDigits) ||
      (data.name && normalized(row.name)===normalized(data.name)))) {
    throw new Error('Já existe uma ficha com esse nome ou CPF. Abra o cadastro existente para conferir.');
  }
  open(null,'record');
  contractMode = 'manual';
  for (const [key,limit] of Object.entries({name:180,phone:30,address:350})) fields[key].value = (data[key] || '').slice(0,limit);
  if (cpfDigits.length===11) fields.cpf.value = data.cpf.slice(0,20);
  fields.category.value = ['A','B','AB'].includes(data.category) ? data.category : '';
  fields.category.required = true;
  if (/^\d{4}-\d{2}-\d{2}$/.test(data.date)) fields.date.value = data.date;
  if (/^\d+(?:\.\d{1,2})?$/.test(data.amount) && Number(data.amount)<=10000000) fields.amount.value = data.amount;
  const parsed = value => /^\d{1,3}$/.test(value) && Number(value)>0 ? value : '';
  const knownLessons = parsed(data.lessons);
  const a = parsed(data.lessonsA);
  const b = parsed(data.lessonsB);
  const quantity = knownLessons || (!a && !b ? '10' : '');
  fields.packageOption.value = packages.includes(quantity) ? quantity : '';
  fields.lessonsA.value = a;
  fields.lessonsB.value = b;
  fields.service.value = quantity ? quantity+' aulas' : '';
  fields.notes.value = [
    data.process && 'Processo DETRAN: '+data.process,
    a && 'Aulas de moto: '+a,
    b && 'Aulas de carro: '+b,
    !knownLessons && !a && !b && 'Quantidade não informada: aplicado o padrão de 10 aulas.',
    !data.date && 'Data da ficha não legível. Conferir a data de matrícula.',
    data.notes
  ].filter(Boolean).join('\n').slice(0,3000);
  updatePackageFields();
  $('formError').textContent = 'Confira os dados lidos e salve a ficha. Campos ilegíveis podem ficar em branco quando opcionais.';
}

uploadForm.onsubmit = async event => {
  event.preventDefault();
  if (submitUpload.disabled) return;
  const payload = new FormData();
  for (const [key,input] of Object.entries(documentInputs)) {
    const file = input.files?.[0];
    if (!file?.size || !/\.(jpg|jpeg|pdf)$/i.test(file.name) || file.size > 5_000_000) {
      uploadStatus.textContent = 'Selecione dois arquivos JPG ou PDF de até 5 MB cada.';
      return;
    }
    payload.append(key,file);
  }
  submitUpload.disabled = cancelUpload.disabled = true;
  for (const input of Object.values(documentInputs)) input.disabled = true;
  uploadStatus.textContent = 'Lendo os dois documentos…';
  try {
    const data = await request('/api/alunos/foto',{method:'POST',body:payload});
    if (!data.name?.trim()) throw new Error(data.notes || 'O nome não foi identificado. Confira e reenvie os documentos.');
    fillFromPhoto(data);
    uploadDialog.close();
  } catch (error) {
    uploadStatus.textContent = error.message;
  } finally {
    submitUpload.disabled = cancelUpload.disabled = false;
    for (const input of Object.values(documentInputs)) input.disabled = false;
  }
};

options(fields.mode,'Selecione',modes);
options(fields.packageOption,'Selecione',packages);
selectTab('overview');
load();




