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
  const regular = students.filter(row => row.recordType !== 'reciclagem');
  const signed = regular.filter(row => row.signedOn).length;
  const stats = [['Alunos cadastrados',regular.length],['Contratos assinados',signed],['Contratos pendentes',regular.length-signed]];
  $('stats').replaceChildren(...stats.map(([label,value]) => {
    const card = node('div',undefined,'stat');
    card.append(node('span',label),node('strong',loading || loadError ? '—' : String(value)));
    return card;
  }));
  const contracts = tab === 'contracts';
  const query = normalize($('search').value.trim());
  const digits = query.replace(/\D/g,'');
  const chosen = $('filter').value;
  const isRecycling = tab === 'recycling';
  const available = students.filter(row => isRecycling ? row.recordType === 'reciclagem' || row.recyclingContract : row.recordType !== 'reciclagem');
  const rows = available.filter(row =>
    (!chosen || chosen === contractState(row)) &&
    (!query || normalize([row.name,row.cpf,row.phone].join(' ')).includes(query) ||
    (digits && !/[a-z]/.test(query) && [row.cpf,row.phone].some(value => value.replace(/\D/g,'').includes(digits))))
  );
  const headers = isRecycling ? ['Condutor','WhatsApp','Cadastro','Ação'] : contracts ? ['Aluno','Categoria','Situação','Assinado em','Ação'] : ['Aluno','Categoria','Matrícula','Ação'];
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
    const button = node('button',isRecycling || contracts ? 'Ver contrato' : 'Abrir ficha','secondary');
    button.addEventListener('click',() => row.recordType === 'reciclagem' ? openRecyclingRecord(row) : open(row,contracts || isRecycling ? 'contract' : 'record'));
    const fiscal = node('button','Preparar NFS-e','secondary');
    fiscal.type = 'button';
    fiscal.onclick = () => openNfDraft(row);
    action.append(button,fiscal);
    tr.append(node('td',row.name),node('td',isRecycling ? row.phone || '—' : row.category),...(contracts ? [badge] : []),node('td',localDate(contracts ? row.signedOn : row.date)),action);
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
    $('empty').append(node('strong',available.length ? 'Nenhum resultado' : 'Nenhum aluno cadastrado'),node('p',available.length ? 'Ajuste a busca ou o filtro.' : isRecycling ? 'Clique em Novo condutor para iniciar.' : 'Use Novo aluno para fazer a primeira matrícula.'));
  }
}

function selectTab(next) {
  if (['cash','personal'].includes(next) && !cashUnlocked) { void unlockCash(next); return; }
  const wasCard = tab==='card';
  cardPanel.hidden = next!=='card';
  const wasCash = ['cash','personal'].includes(tab);
  const isCash = ['cash','personal'].includes(next);
  tab = next;
  if (isCash || wasCash || wasCard || next==='card') {
    cashPanel.hidden = !isCash;
    for (const child of originalMain) child.hidden = isCash || next==='card';
  }
  sessionStorage.setItem('rv-active-tab',next);
  if (next==='card') {
    for(const button of document.querySelectorAll('[data-tab]')) {button.classList.toggle('active',button.dataset.tab===next);button.setAttribute('aria-pressed',String(button.dataset.tab===next));}
    return;
  }
  if (isCash) {
    for (const button of document.querySelectorAll('[data-tab]')) {
      button.classList.toggle('active',button.dataset.tab === tab);
      button.setAttribute('aria-pressed',String(button.dataset.tab === tab));
    }
    cashTitle.firstChild.textContent = next==='personal' ? 'Caixa Cristian' : 'Caixa';
    cashTitle.lastChild.textContent = next==='personal' ? 'Contas de Cristian e Ellen' : 'Movimentações da Autoescola Reserva VIP';
    void loadCash();
    return;
  }
  const info = {
    overview:['Visão geral','Acompanhe as matrículas e os contratos da Reserva VIP.'],
    students:['Alunos','Consulte e atualize as fichas de matrícula.'],
    recycling:['Reciclagem','Cadastre condutores e emita contratos de reciclagem.'],
    contracts:['Contratos','Prepare contratos individuais e acompanhe as assinaturas.']
  };
  $('pageTitle').textContent = info[tab][0];
  $('subtitle').textContent = info[tab][1];
  $('add').textContent = tab === 'recycling' ? '＋ Novo condutor' : '＋ Novo aluno';
  photoButton.hidden = false;
  $('tableTitle').textContent = tab === 'recycling' ? 'Condutores cadastrados' : tab === 'contracts' ? 'Contratos por aluno' : 'Alunos';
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
$('add').onclick = () => tab === 'recycling' ? openRecyclingRecord() : open(null,'record');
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
  process:'Número do processo (se houver)', price:'Valor da reciclagem (R$)', payment:'Forma de pagamento e vencimentos'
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
  const {name,cpf,phone} = current;
  const v = Object.fromEntries(Object.entries(recyclingFields).map(([key,input]) => [key,input.value.trim()]));
  const price = Number(v.price.replace(',','.'));
  if (!name || !cpf || !v.payment || !/^\d+(?:[.,]\d{1,2})?$/.test(v.price) || !Number.isFinite(price)) {
    recyclingStatus.textContent = 'Confira nome, CPF, valor da reciclagem e pagamento.';
    return;
  }
  if (recyclingText.value.trim() && !confirm('Substituir o texto atual do contrato de reciclagem?')) return;
  const amount = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(price);
  recyclingText.value = recyclingAgreement({name,cpf,phone,recyclingProcess:v.process,payment:v.payment},amount);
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
  const rec = tab === 'recycling';
  uploadHeading.textContent = rec ? 'Cadastrar condutor por foto' : 'Cadastrar por foto';
  documentInputs.detran.parentElement.firstChild.textContent = rec ? '1. CNH do aluno' : '1. Taxa do DETRAN';
  documentInputs.student.parentElement.firstChild.textContent = rec ? '2. Ficha de matrícula' : '2. Ficha do aluno e pagamentos';
  uploadStatus.textContent = 'JPG ou PDF, até 5 MB por arquivo. Os documentos serão enviados à API da OpenAI para leitura.';
  uploadDialog.showModal();
};
uploadDialog.addEventListener('cancel',event=>{ if (submitUpload.disabled) event.preventDefault(); });

function fillFromPhoto(data) {
  const cpfDigits = String(data.cpf || '').replace(/\D/g,'');
  const normalized = name => (name || '').normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
  if (students.some(row=>row.recordType !== 'reciclagem' && ((cpfDigits.length===11 && row.cpf?.replace(/\D/g,'')===cpfDigits) ||
      (data.name && normalized(row.name)===normalized(data.name))))) {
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
  const rec = tab === 'recycling';
  const payload = new FormData();
  for (const [key,input] of Object.entries(documentInputs)) {
    const file = input.files?.[0];
    if (!file?.size || !/\.(jpg|jpeg|pdf)$/i.test(file.name) || file.size > 5_000_000) {
      uploadStatus.textContent = 'Selecione dois arquivos JPG ou PDF de até 5 MB cada.';
      return;
    }
    payload.append(rec && key==='detran'?'cnh':key,file);
  }
  submitUpload.disabled = cancelUpload.disabled = true;
  for (const input of Object.values(documentInputs)) input.disabled = true;
  uploadStatus.textContent = 'Lendo os dois documentos…';
  try {
    const data = await request(rec ? '/api/reciclagem/foto' : '/api/alunos/foto',{method:'POST',body:payload});
    if (!data.name?.trim()) throw new Error(data.notes || 'O nome não foi identificado. Confira e reenvie os documentos.');
    if (rec) {
      const digits = value => String(value || '').replace(/\D/g,'');
      if (students.some(row=>(row.recordType==='reciclagem' || row.recyclingContract) && digits(data.cpf).length===11 && digits(row.cpf)===digits(data.cpf)))
        throw new Error('Já existe uma matrícula de reciclagem com este CPF.');
      openRecyclingRecord(null);
      for (const [key,,limit] of rvDefinitions) {
        if (key==='recyclingContract') continue;
        if (key==='date' && !/^\d{4}-\d{2}-\d{2}$/.test(data.date || '')) continue;
        rvFields[key].value=String(data[key] || '').slice(0,limit);
      }
      rvStatus.textContent='Confira os dados dos documentos e complete os campos em branco antes de salvar.';
    } else fillFromPhoto(data);
    uploadDialog.close();
  } catch (error) {
    uploadStatus.textContent = error.message;
  } finally {
    submitUpload.disabled = cancelUpload.disabled = false;
    for (const input of Object.values(documentInputs)) input.disabled = false;
  }
};


const recyclingTab = node('button','Reciclagem','nav');
recyclingTab.type = 'button';
recyclingTab.dataset.tab = 'recycling';
document.querySelector('[data-tab="contracts"]').after(recyclingTab);
recyclingTab.onclick = () => selectTab('recycling');

const rvDialog = node('dialog');
const rvForm = node('form');
const rvHead = node('div',undefined,'modal-head');
const rvHeading = node('h2','Cadastro de reciclagem');
rvHeading.id = 'recyclingRecordHeading';
rvDialog.setAttribute('aria-labelledby',rvHeading.id);
rvHead.append(rvHeading);
const rvBody = node('div',undefined,'modal-body');
const rvFields = {};
const rvDefinitions = [
  ['name','Nome completo',180],['cpf','CPF',20],['phone','WhatsApp',30],
  ['recyclingProcess','Processo DETRAN (se houver)',50],['date','Data do cadastro',10,'date'],
  ['recyclingMode','Modalidade',40],['amount','Valor da reciclagem (R$)',16,'number'],
  ['payment','Forma de pagamento e vencimentos',350],
  ['recyclingContract','Texto do contrato',16000,'textarea']
];
for (const [key,title,max,type] of rvDefinitions) {
  const label = node('label',title);
  const input = node(type === 'textarea' ? 'textarea' : key === 'recyclingMode' ? 'select' : 'input');
  input.name = key;
  if (input.tagName === 'SELECT') options(input,'Selecione',['Presencial','EaD']);
  else {
    input.maxLength = max;
    if (type === 'textarea') input.rows = 12;
    else input.type = type || 'text';
  }
  if (key === 'amount') { input.min = '0'; input.max = '10000000'; input.step = '0.01'; }
  if (['name','date'].includes(key)) input.required = true;
  rvFields[key] = input;
  label.append(input);
  rvBody.append(label);
}
const rvStatus = node('p');
rvStatus.setAttribute('role','status');
rvBody.append(rvStatus);
const rvFooter = node('footer');
const rvGenerate = node('button','Gerar contrato','secondary');
const rvPrint = node('button','Imprimir / PDF','secondary');
const rvClose = node('button','Fechar','secondary');
const rvSave = node('button','Salvar','primary');
for (const button of [rvGenerate,rvPrint,rvClose]) button.type = 'button';
rvSave.type = 'submit';
rvClose.onclick = () => {if (canCloseRecycling()) rvDialog.close();};
rvFooter.append(rvClose,rvGenerate,rvPrint,rvSave);
rvForm.append(rvHead,rvBody,rvFooter);
rvDialog.append(rvForm);
document.body.append(rvDialog);
let rvCurrent, rvBaseline;
function hasRecyclingChanges() {
  return rvDialog.open && JSON.stringify(recyclingData())!==rvBaseline;
}
function canCloseRecycling() {
  return !rvSave.disabled && (!hasRecyclingChanges() || confirm('Fechar e descartar as alterações desta ficha?'));
}
window.addEventListener('beforeunload',event=>{
  if (rvSave.disabled || hasRecyclingChanges()) {event.preventDefault();event.returnValue='';}
});

function openRecyclingRecord(row) {
  rvCurrent = row || {id:crypto.randomUUID(),revision:0};
  rvForm.reset();
  for (const [key,input] of Object.entries(rvFields)) input.value = rvCurrent[key] || '';
  if (!row) rvFields.date.value = today();
  rvStatus.textContent = '';
  rvBaseline=JSON.stringify(recyclingData());
  rvDialog.showModal();
}

function recyclingData() {
  return Object.fromEntries([...new FormData(rvForm)].map(([key,value])=>[key,value.trim()]));
}

function recyclingAgreement(v,amount) {
  return [
    'CONTRATO DE PRESTAÇÃO DE SERVIÇOS — CURSO DE RECICLAGEM PARA CONDUTORES INFRATORES',
    'CONTRATADA: AUTO ESCOLA RESERVA VIP LTDA · CNPJ 65.081.277/0001-31\nAv. Coronel Rogério Borba, 1297, Sala 2, Centro, Reserva–PR · WhatsApp (42) 99923-0294.',
    'CONTRATANTE: '+v.name+' · CPF '+v.cpf+(v.phone ? '\nWhatsApp: '+v.phone : '')+(v.recyclingProcess ? '\nProcesso DETRAN: '+v.recyclingProcess : ''),
    '1. OBJETO\nA autoescola prestará ao condutor o curso de reciclagem para condutores infratores.'+(v.recyclingMode ? '\nModalidade: '+v.recyclingMode+'.' : ''),
    '2. PREÇO E PAGAMENTO\nValor do curso de reciclagem: '+amount+'.\nPagamento e vencimentos: '+v.payment+'.',
    '3. OBRIGAÇÕES DA AUTOESCOLA\nExecutar os serviços descritos, comunicar alterações de agenda, orientar sobre documentação e etapas oficiais e fornecer comprovantes de pagamento e de serviços prestados. Se houver cancelamento por responsabilidade da autoescola, oferecer remarcação sem custo ou a restituição cabível, conforme os direitos do consumidor.',
    '4. OBRIGAÇÕES DO CONDUTOR\nFornecer documentos e informações corretas, manter os contatos atualizados, cumprir frequência, horários e avaliações exigidos e avisar impedimentos pelo canal da autoescola. O contrato não garante aprovação, conclusão em data fixa por ato do órgão de trânsito, regularização da CNH ou liberação para dirigir. O condutor deverá observar as restrições aplicáveis até a liberação oficial.',
    '5. REMARCAÇÃO, CANCELAMENTO E DEVOLUÇÃO\nPedidos serão recebidos pelo WhatsApp da autoescola. A escola informará a situação do serviço e, quando houver cancelamento, apresentará demonstrativo de valores pagos, serviços efetivamente executados e devolução cabível. Em contratação fora do estabelecimento, aplica-se o direito legal de arrependimento em sete dias e a restituição integral na hipótese legal.',
    '6. DADOS PESSOAIS\nOs dados serão usados para cadastro, execução do serviço, comunicação, comprovação de pagamentos e cumprimento de obrigações legais. O compartilhamento com prestadores e órgãos de trânsito será limitado ao necessário para essas finalidades. O condutor pode solicitar informações pelo canal de atendimento.',
    '7. VIA E ASSINATURAS\nO condutor receberá uma via deste contrato. As partes podem assinar fisicamente ou por meio eletrônico que permita verificar autoria e integridade.',
    'Reserva–PR, ____ de __________________ de ______.\n\nCondutor: ________________________________________\n\nRepresentante da Autoescola Reserva VIP: ________________________________________'
  ].join('\n\n');
}

rvGenerate.onclick = () => {
  if (!rvForm.reportValidity()) return;
  const v = recyclingData();
  if (['name','cpf','amount','payment'].some(key=>!v[key])) {
    rvStatus.textContent = 'Preencha nome, CPF, valor da reciclagem e forma de pagamento.';
    return;
  }
  if (v.recyclingContract && !confirm('Substituir o texto atual do contrato?')) return;
  const amount = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(v.amount));
  rvFields.recyclingContract.value = recyclingAgreement(v,amount);
  void saveRecyclingRecord();
};

rvPrint.onclick = async () => {
  const contract = rvFields.recyclingContract.value.trim();
  if (!contract) { rvStatus.textContent = 'Gere o contrato antes de imprimir.'; return; }
  if (hasRecyclingChanges() && !(await saveRecyclingRecord())) return;
  $('paper').textContent = contract;
  window.print();
};

rvDialog.addEventListener('cancel',event=>{ if (!canCloseRecycling()) event.preventDefault(); });
rvForm.onsubmit = event => {event.preventDefault();void saveRecyclingRecord();};
async function saveRecyclingRecord() {
  if (rvSave.disabled || !rvForm.reportValidity()) return false;
  const record = recyclingData();
  const payload = {...rvCurrent,category:'',stage:'Matrícula',service:'',notes:'',contract:'',signedOn:'',...record,recordType:'reciclagem'};
  const controls = rvForm.querySelectorAll('button,input,select,textarea');
  for (const control of controls) control.disabled = true;
  try {
    const saved = await request('/api/alunos/'+rvCurrent.id,{
      method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
    });
    rvCurrent = saved;
    const records=await request('/api/alunos',{cache:'no-store'});
    if(!records.some(row=>row.id===saved.id && row.revision>=saved.revision && row.recordType==='reciclagem')) throw new Error('A ficha ainda não foi confirmada pelo banco. Mantenha esta janela aberta e tente salvar novamente.');
    rvBaseline=JSON.stringify(record);
    students = records;
    rvStatus.textContent = 'Cadastro e contrato salvos.';
    render();
    return true;
  } catch (error) { rvStatus.textContent = error.message; return false; }
  finally { for (const control of controls) control.disabled = false; }
};

options(fields.mode,'Selecione',modes);
options(fields.packageOption,'Selecione',packages);

const nfDialog = node('dialog');
const nfForm = node('form');
const nfTitle = node('h2','Preparar NFS-e');
nfTitle.id = 'nfDraftTitle';
nfDialog.setAttribute('aria-labelledby',nfTitle.id);
const nfHead = node('div',undefined,'modal-head');
nfHead.append(nfTitle);
const nfBody = node('div',undefined,'modal-body');
nfBody.append(node('p','Confira os dados, copie os campos e conclua a emissão no portal.'));
const nfFields = {};
const nfRows = [
  ['name','Nome do tomador','text',180],['cpf','CPF ou CNPJ do tomador','text',20],['address','Endereço do tomador','text',350],
  ['date','Data de competência','date'],['service','Código de serviço nacional','text',6],['nbs','NBS','text',9],
  ['description','Descrição do serviço','text',1000],['amount','Valor a faturar (R$)','number']
];
const nfStatus = node('p');
nfStatus.setAttribute('role','status');
async function copyNf(value) {
  if (!value.trim()) { nfStatus.textContent = 'Preencha o campo antes de copiar.'; return; }
  try {
    await navigator.clipboard.writeText(value);
    nfStatus.textContent = 'Copiado.';
  } catch {
    nfStatus.textContent = 'Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.';
  }
}
for (const [key,title,type,max] of nfRows) {
  const label = node('label',title);
  const input = node('input');
  input.type = type;
  if (max) input.maxLength = max;
  if (key === 'amount') { input.min = '0.01'; input.step = '0.01'; }
  if (['name','cpf','date','service','description','amount'].includes(key)) input.required = true;
  const copy = node('button','Copiar','secondary');
  copy.type = 'button';
  copy.setAttribute('aria-label','Copiar '+title);
  copy.onclick = () => copyNf(input.value);
  label.append(input);
  nfBody.append(label,copy);
  nfFields[key] = input;
}
nfBody.append(nfStatus);
const nfFooter = node('footer');
const nfClose = node('button','Fechar','secondary');
nfClose.type = 'button';
nfClose.onclick = () => nfDialog.close();
const nfCopy = node('button','Copiar todos os dados','secondary');
nfCopy.type = 'submit';
const nfPortal = node('a','Abrir Emissor Nacional','primary');
nfPortal.href = 'https://www.nfse.gov.br/EmissorNacional/Login';
nfPortal.target = '_blank';
nfPortal.rel = 'noopener noreferrer';
nfFooter.append(nfClose,nfCopy,nfPortal);
nfForm.append(nfHead,nfBody,nfFooter);
nfDialog.append(nfForm);
document.body.append(nfDialog);

function openNfDraft(row) {
  nfForm.reset();
  nfFields.name.value = row.name || '';
  nfFields.cpf.value = row.cpf || '';
  nfFields.address.value = row.address || '';
  const knownService = row.recordType !== 'reciclagem' && row.category === 'AB' && row.packageOption === '10' && row.mode === 'Primeira habilitação';
  if (knownService) {
    nfFields.service.value = '080201';
    nfFields.nbs.value = '122051900';
  }
  if (row.recordType === 'reciclagem') nfFields.description.value = 'Curso de reciclagem de condutores';
  else if (['A','B','AB'].includes(row.category) && packages.includes(row.packageOption)) {
    nfFields.description.value = 'CNH '+row.category+' - '+row.packageOption+' AULAS';
  }
  nfStatus.textContent = 'Informe a competência e o valor a faturar. Confirme o código do serviço conforme a operação.';
  nfDialog.showModal();
}

nfForm.onsubmit = event => {
  event.preventDefault();
  const cpf = nfFields.cpf.value.replace(/\D/g,'');
  const service = nfFields.service.value.trim();
  const nbs = nfFields.nbs.value.trim();
  if (![11,14].includes(cpf.length) || !/^\d{6}$/.test(service) || (nbs && !/^\d{9}$/.test(nbs))) {
    nfStatus.textContent = 'Confira o CPF ou CNPJ, o código de serviço (6 dígitos) e o NBS (9 dígitos, quando informado).';
    return;
  }
  const values = nfRows.map(([key,title])=>[title,nfFields[key].value.trim()]).filter(([,value])=>value);
  copyNf(values.map(([title,value])=>title+': '+value).join('\n'));
};



const cashTab = node('button','Caixa','nav');
cashTab.type = 'button';
cashTab.dataset.tab = 'cash';
document.querySelector('[data-tab="contracts"]').after(cashTab);
cashTab.onclick = () => unlockCash('cash');
const personalTab=node('button','Caixa Cristian','nav');
personalTab.dataset.tab='personal';
personalTab.onclick=()=>unlockCash('personal');
cashTab.after(personalTab);
const brandImage=node('img');
brandImage.src='/reserva-vip.jpg';
brandImage.alt='Autoescola Reserva VIP';
document.querySelector('.brand').replaceChildren(brandImage);
const cashMain = document.querySelector('main');
const originalMain = [...cashMain.children];
const cashPanel = node('section');
cashPanel.hidden = true;
cashMain.append(cashPanel);
const cashHeading = node('header');
const cashTitle = node('div');
cashTitle.append(node('h1','Caixa'),node('p','Movimentos da autoescola e compromissos previstos.'));
const cashNew = node('button','Novo lançamento','primary');
cashNew.type='button';
const adjustButton=node('button','Ajustar saldo','secondary');
const controls=node('div',undefined,'cash-controls');
controls.append(adjustButton,cashNew);
cashHeading.append(cashTitle,controls);
const cashFilters = node('div',undefined,'filters');
const cashRange = node('select');
cashRange.setAttribute('aria-label','Período');
for (const label of ['Diário','Semanal','Mensal']) cashRange.add(new Option(label,label));
cashRange.value='Mensal';
const cashDay = node('input');
cashDay.type='date';
cashDay.setAttribute('aria-label','Data de referência');
const cashRefresh = node('button','Atualizar','secondary');
cashRefresh.type='button';
cashFilters.append(cashRange,cashDay,cashRefresh);
const cashStats = node('div',undefined,'stats');
const cashNote = node('p');
const cashStatus = node('p');
cashStatus.setAttribute('role','status');
const cashWrap = node('div',undefined,'panel table-wrap cash-ledger');
const cashTable = node('table');
const cashHead = node('thead');
const cashHeadRow = node('tr');
for (const label of ['Data','Lançamento','Movimento','Situação','Valor','Ação']) cashHeadRow.append(node('th',label));
cashHead.append(cashHeadRow);
const cashRows = node('tbody');
cashTable.append(cashHead,cashRows);
cashWrap.append(cashTable);
cashPanel.append(cashHeading,cashFilters,cashStats,cashNote,cashStatus,cashWrap);
const advice=node('section',undefined,'panel cash-advisor');
const adviceTitle=node('h2','Conselheiro financeiro');
const adviceText=node('p','Vamos olhar os números com calma e organizar o próximo passo, sem pressão.');
advice.append(adviceTitle,adviceText);
cashPanel.insertBefore(advice,cashWrap);
let cashData = [];
let cashLoaded = false;
let cashUnlocked = false;
let requestedCashTab = 'cash';
const cashCurrency = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const cashMoney = cents => cashCurrency.format(cents/100);
const dateKey = date => date.toISOString().slice(0,10);

function cashWindow(day,span) {
  const first = new Date(day+'T00:00:00Z');
  const end = new Date(first);
  if (span==='Semanal') {
    first.setUTCDate(first.getUTCDate()-(first.getUTCDay()+6)%7);
    end.setTime(first.getTime());
    end.setUTCDate(end.getUTCDate()+6);
  } else if (span==='Mensal') {
    first.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth()+1,0);
  }
  return [dateKey(first),dateKey(end)];
}

const chartBox=node('section',undefined,'panel cash-chart');
const chart=node('canvas');
chart.setAttribute('role','img');
chart.setAttribute('aria-label','Evolução do saldo e das despesas realizadas e previstas');
const chartCaption=node('p');
const chartDetails=node('details');
chartDetails.append(node('summary','Ver valores do gráfico'));
const chartData=node('table');
chartDetails.append(chartData);
chartBox.append(node('h2','Saldo e despesas'),chartCaption,chart,chartDetails);
const extra=node('section',undefined,'cash-budgets');
cashPanel.append(chartBox,extra);
const cashApi=()=>'/api/caixa?scope='+(tab==='personal'?'pessoal':'empresa');
const pinDialog=node('dialog');
const pinForm=node('form');
const pinHead=node('div',undefined,'modal-head');
pinHead.append(node('h2','Acesso ao caixa'));
const pinBody=node('div',undefined,'modal-body');
const pinLabel=node('label','PIN de acesso');
const pinInput=node('input');
pinInput.type='password';pinInput.inputMode='numeric';pinInput.autocomplete='one-time-code';pinInput.maxLength=4;pinInput.pattern='[0-9]{4}';pinInput.required=true;pinInput.placeholder='••••';
pinLabel.append(pinInput);
const pinMessage=node('p','Digite o PIN para abrir a área financeira.');
pinBody.append(pinLabel,pinMessage);
const pinFooter=node('footer');
const pinCancel=node('button','Cancelar','secondary');pinCancel.type='button';pinCancel.onclick=()=>pinDialog.close();
const pinSubmit=node('button','Entrar','primary');pinSubmit.type='submit';pinFooter.append(pinCancel,pinSubmit);
pinForm.append(pinHead,pinBody,pinFooter);pinDialog.append(pinForm);document.body.append(pinDialog);
async function unlockCash(next='cash'){
  requestedCashTab=next;
  if(cashUnlocked){selectTab(next);return}
  try { await request('/api/caixa-auth',{cache:'no-store'}); cashUnlocked=true; selectTab(next); return; }
  catch { pinInput.value='';pinMessage.textContent='Digite o PIN para abrir a área financeira.';pinDialog.showModal();pinInput.focus(); }
}
pinForm.onsubmit=async event=>{
  event.preventDefault();pinSubmit.disabled=true;pinMessage.textContent='Verificando…';
  try { await request('/api/caixa-auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin:pinInput.value})});cashUnlocked=true;pinDialog.close();selectTab(requestedCashTab); }
  catch(error){pinMessage.textContent=error.message;pinInput.select();}
  finally{pinSubmit.disabled=false;}
};
const effective=r=>r.settled_on || r.entry_date;
const signed=r=>r.kind==='saida'?-Number(r.cents):Number(r.cents);
const confirmedBalance=d=>cashData.reduce((n,r)=>n+(r.status==='confirmado' && effective(r)<=d?signed(r):0),0);
const tone=r=>({entrada:r.status==='confirmado'?'cash-in':'cash-due-in',saida:r.status==='confirmado'?'cash-out':'cash-due-out'})[r.kind]||'';
const kindName={entrada:'Entrada',saida:'Saída',ajuste:'Ajuste de saldo',transferencia:'Transferência'};
function offsetDay(d,n){const v=new Date(d+'T12:00:00Z');v.setUTCDate(v.getUTCDate()+n);return dateKey(v)}
function drawChart(start,end){
  const now=today();
  const limit=end>=now && start<=now ? offsetDay(end,7) : start===end?offsetDay(end,1):end;
  const points=[];
  const scheduled=cashData.filter(r=>r.status==='previsto' && r.precision==='dia');
  let projected=confirmedBalance(now);
  if(start>now) {
    projected+=scheduled.filter(r=>r.entry_date<start).reduce((n,r)=>n+signed(r),0);
    projected+=cashData.filter(r=>r.settled_on>now && r.settled_on<start).reduce((n,r)=>n+signed(r),0);
  }
  for(let d=start;d<=limit;d=offsetDay(d,1)){
    const actual=d<=now;
    const forecast=scheduled.filter(r=>r.entry_date===d || (d===offsetDay(now,1) && start<=now && r.entry_date<=now));
    if(!actual) projected+=forecast.reduce((n,r)=>n+signed(r),0)+cashData.filter(r=>r.settled_on===d).reduce((n,r)=>n+signed(r),0);
    const paid=cashData.filter(r=>r.kind==='saida' && r.settled_on===d).reduce((n,r)=>n+Number(r.cents),0);
    const due=forecast.filter(r=>r.kind==='saida').reduce((n,r)=>n+Number(r.cents),0);
    points.push({d,actual,balance:actual?confirmedBalance(d):projected,expense:actual?paid:due});
  }
  chartCaption.textContent='Verde: saldo realizado · Azul tracejado: saldo projetado · Vermelho: despesas pagas · Amarelo: despesas previstas. A projeção inclui títulos em atraso no primeiro dia futuro. Valores sem dia definido ficam fora da curva.';
  chartData.replaceChildren();
  const head=node('tr'); for(const h of ['Data','Situação','Saldo','Despesas']) head.append(node('th',h));chartData.append(head);
  for(const p of points){const tr=node('tr');for(const v of [localDate(p.d),p.actual?'Realizado':'Projetado',cashMoney(p.balance),cashMoney(p.expense)])tr.append(node('td',v));chartData.append(tr)}
  const w=chart.width=Math.max(340,Math.round(chart.getBoundingClientRect().width)),h=chart.height=240;
  const c=chart.getContext('2d'); if(!c)return;
  const lo=Math.min(0,...points.map(p=>p.balance)),hi=Math.max(lo+100,0,...points.flatMap(p=>[p.balance,p.expense]));
  const left=74,right=w-16,top=18,bottom=h-29;
  const y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
  const x=i=>left+i*(right-left)/Math.max(1,points.length-1);
  c.font='11px system-ui';c.fillStyle='#38483e';
  for(const v of new Set([lo,0,hi])){c.fillText(cashMoney(v),0,y(v)+4);c.strokeStyle='#dce5db';c.beginPath();c.moveTo(left,y(v));c.lineTo(right,y(v));c.stroke()}
  points.forEach((p,i)=>{
    c.fillStyle=p.actual?'#c94850':'#d8a51e';c.fillRect(x(i)-2,y(p.expense),4,y(0)-y(p.expense));
    c.strokeStyle=p.actual?'#157145':'#2469b3';c.lineWidth=2;c.setLineDash(p.actual?[]:[5,3]);
    if(i){c.beginPath();c.moveTo(x(i-1),y(points[i-1].balance));c.lineTo(x(i),y(p.balance));c.stroke()}
  });
  c.setLineDash([]);c.fillStyle='#38483e';c.fillText(localDate(start).slice(0,5),left,bottom+20);c.fillText(localDate(limit).slice(0,5),right-32,bottom+20);
}
function drawCash(){
  const [start,end]=cashWindow(cashDay.value||today(),cashRange.value);
  const rows=cashData.filter(r=>r.precision!=='orcamento' && (r.status==='confirmado' || r.precision==='dia') && effective(r)>=start && effective(r)<=end).sort((a,b)=>effective(a).localeCompare(effective(b)));
  const groups=[['Entradas confirmadas','entrada','confirmado'],['Saídas confirmadas','saida','confirmado'],['Entradas previstas','entrada','previsto'],['Saídas previstas','saida','previsto']];
  const cards=groups.map(([name,kind,status])=>{
    const amounts=rows.filter(r=>r.kind===kind&&r.status===status);
    const card=node('div',undefined,'stat');
    card.append(node('span',name),node('strong',cashLoaded?cashMoney(amounts.reduce((n,r)=>n+Number(r.cents),0)):'—',tone({kind,status})));
    return card;
  });
  const saldo=node('div',undefined,'stat');saldo.append(node('span','Saldo atual · '+localDate(today())),node('strong',cashLoaded?cashMoney(confirmedBalance(today())):'—'));
  cashStats.replaceChildren(...cards,saldo);
  if(tab==='cash' && cashLoaded){
    const future=cashData.filter(r=>r.status==='previsto'&&r.precision==='dia'&&r.entry_date>=today());
    const incoming=future.filter(r=>r.kind==='entrada').reduce((n,r)=>n+Number(r.cents),0);
    const outgoing=future.filter(r=>r.kind==='saida').reduce((n,r)=>n+Number(r.cents),0);
    const balance=confirmedBalance(today());
    adviceText.textContent='Vamos por partes: o saldo registrado hoje é '+cashMoney(balance)+'. Há '+cashMoney(incoming)+' em entradas previstas e '+cashMoney(outgoing)+' em saídas previstas com data. Confira primeiro os vencimentos próximos e o dinheiro que já está confirmado; depois decidimos juntos o que pode esperar e o que precisa de atenção. Estou aqui para organizar isso com você, com calma.';
  }else if(tab==='personal'){
    adviceText.textContent='Vamos olhar as contas pessoais sem julgamento. Primeiro separamos o que vence logo, o que já foi pago e o que pode ser planejado. Um passo de cada vez; os números servem para ajudar você a decidir com mais tranquilidade.';
  }
  cashNote.textContent='Período de '+localDate(start)+' a '+localDate(end)+'.';
  adjustButton.disabled=!cashLoaded;
  function makeRow(r){
    const tr=node('tr'),action=node('td');
    if(['entrada','saida'].includes(r.kind)){
      const edit=node('button','Editar','secondary');edit.onclick=()=>openCashEntry(r); action.append(edit);
      if(r.kind==='saida' || tab==='cash'){
        const incoming=r.kind==='entrada';
        const confirmed=r.status==='confirmado';
        const label=incoming?'Recebido':'Pago';
        const toggle=node('button',confirmed?label:(incoming?'Marcar recebido':'Marcar pago'),'cash-switch');
        toggle.type='button';
        toggle.setAttribute('role','switch');
        toggle.setAttribute('aria-label',label+': '+r.description);
        toggle.setAttribute('aria-checked',String(confirmed));
        toggle.onclick=async()=>{
          toggle.disabled=true;
          try {
            await request(cashApi(),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({
              ...r,status:confirmed?'previsto':'confirmado',settled_on:confirmed?null:today()
            })});
            await loadCash();
          } catch(error) {
            cashStatus.textContent=error.message;
            toggle.disabled=false;
          }
        };
        action.append(toggle);
      }
    }
    const date=r.status==='confirmado'||r.precision==='dia'?localDate(effective(r)):r.precision==='mes'?r.entry_date.slice(0,7).split('-').reverse().join('/'):'Sem vencimento';
    tr.append(node('td',date),node('td',r.description),node('td',kindName[r.kind]),node('td',r.status==='confirmado'?'Confirmado':'Previsto'),node('td',cashMoney(r.cents),tone(r)),action);return tr;
  }
  cashRows.replaceChildren(...rows.map(makeRow));
  extra.replaceChildren();
  const pending=cashData.filter(r=>r.status==='previsto' && (r.precision==='pendente'||r.precision==='mes'&&r.entry_date.slice(0,7)===start.slice(0,7)));
  if(pending.length){const wrap=node('div',undefined,'panel table-wrap'),table=node('table');table.append(...pending.map(makeRow));wrap.append(table);extra.append(node('h2','Pendências sem dia definido'),wrap)}
  const budgets=cashData.filter(r=>r.precision==='orcamento');
  if(budgets.length){const ul=node('ul');budgets.forEach(r=>ul.append(node('li',r.description+' · '+cashMoney(r.cents))));extra.append(node('h2','Orçamento mensal de referência'),node('p','Estimativas familiares. O saldo muda quando o pagamento é lançado.'),ul)}
  chartBox.hidden=!cashLoaded;
  if(cashLoaded)drawChart(start,end);
}
let loadVersion=0;
async function loadCash(){
  const version=++loadVersion;cashData=[];cashLoaded=false;drawCash();
  cashRefresh.disabled=true;cashStatus.textContent='Carregando lançamentos…';
  try{const rows=await request(cashApi(),{cache:'no-store'});if(version!==loadVersion)return;
    if(!Array.isArray(rows))throw new Error('Resposta inválida do caixa.');
    cashData=rows;cashLoaded=true;drawCash();cashStatus.textContent='';
  }catch(e){if(version===loadVersion)cashStatus.textContent=e.message}finally{if(version===loadVersion)cashRefresh.disabled=false}
}
adjustButton.onclick=async()=>{
  const scope=cashApi(),expected=confirmedBalance(today());
  const raw=prompt('Saldo atual: '+cashMoney(expected)+'. Informe o novo saldo (ex.: 150,50).');
  if(raw===null)return;
  if(!/^-?\d+(?:[,.]\d{1,2})?$/.test(raw.trim())){cashStatus.textContent='Informe um valor com até duas casas decimais.';return}
  const reason=prompt('Qual o motivo do ajuste?');if(reason===null)return;
  if(!reason.trim()||reason.trim().length>180){cashStatus.textContent='Informe o motivo em até 180 caracteres.';return}
  adjustButton.disabled=true;
  try{await request(scope,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'adjust',id:crypto.randomUUID(),expected,target:Math.round(Number(raw.replace(',','.'))*100),reason:reason.trim()})});await loadCash()}catch(e){cashStatus.textContent=e.message;adjustButton.disabled=false}
};
cashDay.value=today();
cashDay.onchange=cashRange.onchange=drawCash;
cashRefresh.onclick=loadCash;

const cashDialog=node('dialog');
const cashForm=node('form');
const cashModalHead=node('div',undefined,'modal-head');
const cashModalTitle=node('h2','Lançamento de caixa');
cashModalTitle.id='cashModalTitle';
cashDialog.setAttribute('aria-labelledby',cashModalTitle.id);
cashModalHead.append(cashModalTitle);
const cashBody=node('div',undefined,'modal-body');
const cashFields={};
for (const [key,label,type,list] of [
  ['description','Descrição','text'],['kind','Movimento','select',[['entrada','Entrada'],['saida','Saída']]],
  ['amount','Valor (R$)','number'],['entry_date','Data ou vencimento','date'],
  ['status','Situação','select',[['previsto','Previsto'],['confirmado','Confirmado']]],['settled_on','Data do pagamento ou recebimento','date']
]) {
  const wrapper=node('label',label);
  const field=node(type==='select'?'select':'input');
  field.required=true;
  if (list) for(const [value,name] of list) field.add(new Option(name,value));
  else field.type=type;
  if (key==='description') field.maxLength=220;
  if (key==='amount') { field.min='0.01';field.max='1000000000';field.step='0.01'; }
  wrapper.append(field);
  cashBody.append(wrapper);
  cashFields[key]=field;
}
const cashError=node('p');
cashError.setAttribute('role','alert');
cashBody.append(cashError);
const cashFooter=node('footer');
const cashClose=node('button','Fechar','secondary');
const cashSave=node('button','Salvar','primary');
cashClose.type='button';
cashSave.type='submit';
cashClose.onclick=()=>cashDialog.close();
cashFooter.append(cashClose,cashSave);
cashForm.append(cashModalHead,cashBody,cashFooter);
cashDialog.append(cashForm);
document.body.append(cashDialog);
let cashId, editingPrecision;
function adjustCashDate() {
  const field=cashFields.settled_on;
  const confirmed=cashFields.status.value==='confirmado';
  field.parentElement.hidden=!confirmed;
  field.required=confirmed;
  if(confirmed&&!field.value) field.value=today();
}
cashFields.status.onchange=adjustCashDate;
function openCashEntry(row) {
  editingPrecision=row?.precision || 'dia';
  cashId=row?.id || crypto.randomUUID();
  cashForm.reset();
  cashFields.description.value=row?.description || '';
  cashFields.kind.value=row?.kind || 'entrada';
  cashFields.amount.value=row ? (Number(row.cents)/100).toFixed(2) : '';
  cashFields.entry_date.value=row?.entry_date || today();
  cashFields.entry_date.dataset.original=cashFields.entry_date.value;
  cashFields.status.value=row?.status || 'previsto';
  cashFields.settled_on.value=row?.settled_on || '';
  cashError.textContent='';
  adjustCashDate();
  cashDialog.showModal();
}
cashNew.onclick=()=>openCashEntry();
cashDialog.addEventListener('cancel',event=>{if(cashSave.disabled) event.preventDefault()});
cashForm.onsubmit=async event=>{
  event.preventDefault();
  if(cashSave.disabled) return;
  const v=Object.fromEntries(Object.entries(cashFields).map(([key,field])=>[key,field.value]));
  const {amount,...record}=v;
  const fields=cashForm.querySelectorAll('button,input,select');
  for(const field of fields) field.disabled=true;
  try {
    await request(cashApi(),{method:'PUT',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...record,precision:cashFields.entry_date.dataset.original===record.entry_date ? editingPrecision : 'dia',id:cashId,cents:Math.round(Number(amount)*100),settled_on:v.status==='confirmado'?v.settled_on:null})});
    cashDialog.close();
    await loadCash();
  } catch(error) { cashError.textContent=error.message; }
  finally {for(const field of fields) field.disabled=false;}
};

const cardTab=node('button','Simulação de cartão','nav');
cardTab.type='button';
cardTab.dataset.tab='card';
cashTab.after(cardTab);
cardTab.onclick=()=>selectTab('card');
const cardPanel=node('section',undefined,'panel');
cashMain.append(cardPanel);
const cardBody=node('div',undefined,'modal-body');
cardPanel.append(cardBody);
cardBody.append(node('h1','Simulação de cartão'));
const cardValue=node('input');
cardValue.type='number';cardValue.step='0.01';cardValue.min='0.01';cardValue.max='10000000';
const cardLabel=node('label','Valor líquido que a autoescola quer receber (R$)');
cardLabel.append(cardValue);
const installments=node('select');
const termLabel=node('label','Modalidade e parcelas · Rede Laranjinha Mastercard');
termLabel.append(installments);
installments.add(new Option('Crédito à vista','1'));
for(let n=2;n<=21;n++) installments.add(new Option('Crédito em '+n+'x',String(n)));
installments.add(new Option('Débito','debito'));
installments.add(new Option('Crédito pré-pago','pre'));
installments.add(new Option('Voucher bandeirado','voucher'));
installments.add(new Option('Crediário','crediario'));
installments.add(new Option('Parcelado com juros do emissor','emissor'));
const cardResult=node('p');cardResult.setAttribute('aria-live','polite');
cardBody.append(cardLabel,termLabel,cardResult);
// Percentual total descontado da venda, em pontos-base, por número de parcelas.
const cardRates=Object.freeze({1:294,2:429,3:496,4:563,5:630,6:697,7:764,8:831,9:898,10:965,11:1032,12:1099,13:1166,14:1233,15:1300,16:1367,17:1434,18:1501,19:1568,20:1635,21:1702,debito:104,pre:164,voucher:429,crediario:329,emissor:164});
function calculateCard() {
  const rate=cardRates[installments.value];
  if(!Number.isInteger(rate) || rate<0 || rate>=10000) {
    cardResult.textContent='Aguardando a tabela de taxas da maquininha para esta quantidade de parcelas.';
    return;
  }
  const net=Math.round(cardValue.valueAsNumber*100);
  if(!cardValue.validity.valid || !Number.isSafeInteger(net) || net<1) {cardResult.textContent='Informe o valor líquido desejado.';return}
  const gross=Math.ceil(net*10000/(10000-rate));
  const parts=Number(installments.value)||1,base=Math.floor(gross/parts),remainder=gross%parts;
  const split=remainder ? remainder+'x de '+cashMoney(base+1)+' e '+(parts-remainder)+'x de '+cashMoney(base) : parts+'x de '+cashMoney(base);
  const mode=installments.value;
  const prazo=mode==='emissor'?'31 dias':['pre','crediario'].includes(mode)?'2 dias úteis':'1 dia útil';
  const taxa=(rate/100).toLocaleString('pt-BR',{minimumFractionDigits:2})+'%';
  cardResult.textContent='Cobrar '+cashMoney(gross)+(Number(mode)>1?' · '+split:'')+'. Taxa de '+taxa+' · Recebimento em '+prazo+'.'+(mode==='emissor'||mode==='crediario'?' Encargos do aluno devem ser conferidos no terminal.':'');
}
cardValue.oninput=installments.onchange=calculateCard;
calculateCard();
const lastTab=sessionStorage.getItem('rv-active-tab');
const initialTab=['overview','students','recycling','contracts','cash','personal','card'].includes(lastTab)?lastTab:'overview';
if(['cash','personal'].includes(initialTab)) void unlockCash(initialTab); else selectTab(initialTab);
load();

