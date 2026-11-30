export const prices = {
  B: {3: 950, 5: 1100, 10: 1450, 15: 1925},
  AB: {3: 1150, 5: 1475, 10: 1850, 15: 2175}
};

const money = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const modes = ['Primeira habilitação','Adição de categoria','Mudança de categoria','Aulas avulsas'];
export {modes};

export function directCosts(category, mode) {
  if (mode !== modes[0]) return [];
  const items = [
    ['Aptidão física e mental e avaliação psicológica • clínica',323.79],
    ['Exame toxicológico • laboratório',100]
  ];
  const detran = {B:199.76,AB:253.96}[category];
  items.push(['Taxas da categoria '+category+' • DETRAN-PR',detran]);
  return items;
}

export function costsText(category, mode) {
  const costs = directCosts(category, mode);
  if (!costs.length) return 'Taxas e exames aplicáveis devem ser confirmados diretamente com os prestadores.';
  return costs.map(([label, amount]) => label + ' — ' + (amount === undefined ? 'consultar' : money.format(amount))).join('\n');
}

const clauses = "1. Objeto e limites\n\nO CFC prestará os serviços discriminados no quadro-resumo, que integra este contrato. Em pacotes AB, as quantidades e a duração serão discriminadas por categoria. A unidade comercial e a carga horária registrada obedecerão à regulamentação aplicável. A quantidade contratada resulta da oferta aceita pelo aluno. A obtenção da habilitação depende do cumprimento dos requisitos legais e da aprovação nos exames conduzidos pelo órgão competente.\n\nO preço do CFC cobre apenas as aulas contratadas. Aulas extras e troca de pacote dependem de preço previamente informado e aceite específico.\n\n2. Obrigações do CFC\n\nO CFC fornecerá instrutor autorizado, veículo regular e em condições de segurança, cumprirá a duração e a modalidade contratadas e registrará apenas aulas efetivamente ministradas. Entregará ao aluno via do contrato e dos aditivos, comprovantes de pagamento e, quando solicitado, demonstrativo dos serviços prestados e do saldo.\n\nSe o CFC precisar substituir veículo ou instrutor, avisará o aluno e oferecerá alternativa compatível. Quando a substituição mudar o câmbio ou outra condição essencial contratada, dependerá do aceite do aluno. Se o aluno preferir manter a condição original, poderá remarcar sem custo.\n\n3. Obrigações do aluno\n\nO aluno manterá cadastro e contatos atualizados, apresentará os documentos e a licença de aprendizagem exigidos, comparecerá no horário confirmado e cumprirá o plano de pagamento. Durante a aula, deverá seguir as instruções do profissional, usar os equipamentos exigidos, comunicar impedimento relevante à segurança e evitar celular, comandos indevidos e condução sob efeito de substâncias que comprometam a direção.\n\nO instrutor poderá pausar ou encerrar a atividade diante de risco concreto, registrando o motivo e o tempo efetivamente ministrado. O acerto da aula ou a remarcação observará a causa da interrupção, os serviços efetivamente prestados e as condições do contrato.\n\n4. Agenda, atrasos, faltas e remarcações\n\nO CFC confirmará dia, horário, local, categoria e duração. O aluno poderá remarcar sem custo se avisar pelo canal oficial com pelo menos 24 horas de antecedência. Emergência justificável, força maior ou impedimento de segurança serão tratados com prioridade de remarcação sem penalidade.\n\nEm falta injustificada ou cancelamento tardio, o CFC poderá cobrar somente se a reserva tiver sido confirmada, a taxa estiver expressa no quadro-resumo e houver custo de reserva efetivo, razoável e demonstrável. A cobrança fica limitada ao menor valor entre o custo demonstrado e o teto de R$ 60,00 por aula reservada, com abatimento do que tiver sido recuperado pelo reaproveitamento do horário. O CFC preservará o crédito da aula não ministrada e fornecerá a memória de cálculo. Atrasos serão avaliados conforme o tempo disponível e as exigências de registro e segurança.\n\nSe o CFC cancelar, atrasar a ponto de inviabilizar ou interromper a aula por motivo de sua responsabilidade, oferecerá reposição sem custo ou restituição proporcional do serviço não prestado, conforme o caso e a escolha legalmente assegurada ao aluno. Impedimentos externos de segurança ou falhas sistêmicas serão comunicados e tratados por remarcação, preservados os direitos de ambas as partes.\n\n5. Preço, vencimentos e atraso de pagamento\n\nO preço, os descontos e os vencimentos são os do quadro-resumo. O CFC discriminará repasses autorizados a terceiros e fornecerá comprovantes. Compras efetuadas no site terão confirmação, cópia do contrato e canal eletrônico para solicitações.\n\nEm atraso de parcela direta ao CFC, poderá incidir multa única de 2% sobre a parcela vencida e juros simples de 1% ao mês, proporcionais aos dias de atraso. Após comunicação e prazo razoável para regularização, novos serviços ainda não pagos poderão ter o agendamento suspenso quando cabível. Documentos, comprovantes e registros de aulas realizadas ficarão disponíveis ao aluno. A cobrança observará a privacidade e as regras de defesa do consumidor.\n\n6. Desistência, transferência e devolução\n\nEm contratação fora do estabelecimento, inclusive pelo site ou WhatsApp, o aluno poderá exercer o direito legal de arrependimento em até sete dias, com restituição integral e imediata dos valores pagos, pelos canais de contratação ou atendimento. O CFC confirmará o pedido e providenciará o estorno junto à operadora quando aplicável.\n\nNos demais cancelamentos solicitados pelo aluno, o CFC confirmará a solicitação e enviará demonstrativo. Do valor já pago serão abatidos os serviços efetivamente prestados pelo preço proporcional do pacote, as despesas de terceiros expressamente autorizadas, comprovadas e irrecuperáveis e eventual taxa de falta já devida conforme a cláusula 4, sem duplicidade. As aulas utilizadas serão calculadas pelo subtotal contratado da categoria dividido pela quantidade adquirida naquela categoria, multiplicado pelas aulas prestadas. Se houver saldo a devolver, o CFC iniciará a devolução em até 10 dias úteis da solicitação, ressalvados os prazos legais mais favoráveis e o processamento pela operadora.\n\nA transferência do processo seguirá o procedimento do DETRAN-PR, com disponibilização dos registros e documentos cabíveis. Se o encerramento decorrer de falha do CFC, o aluno poderá exigir a solução prevista em lei, inclusive restituição cabível e sem penalidade de cancelamento. O prazo estimado do pacote, por si só, não extingue aulas pagas e pendentes.\n\n7. Exames e serviços de terceiros\n\nDatas de exames, retestes, emissão de documentos e taxas públicas dependem do órgão competente. O CFC cumprirá os agendamentos e demais providências sob sua responsabilidade e informará previamente os requisitos, valores e condições aplicáveis. Em reprovação ou falta à prova oficial, eventual aula extra, reteste ou uso adicional de veículo depende de orçamento e aceite. Se falha do CFC causar perda de exame já contratado, o CFC providenciará nova apresentação sem custo ao aluno e arcará com os custos adicionais comprovados que lhe forem legalmente atribuíveis.\n\n8. Segurança, acidentes e danos\n\nO instrutor supervisionará a condução e poderá intervir diante de risco. Em veículo automático ou elétrico, dará orientação específica sobre os comandos relevantes. O CFC responderá pela manutenção, pela regularidade do veículo, pela supervisão e pelos danos que lhe forem legalmente atribuíveis.\n\nEm ocorrência, as partes priorizarão o atendimento e a segurança. O CFC registrará data, local, veículo, instrutor, fatos, testemunhas e medidas adotadas, quando disponíveis, e permitirá que o aluno apresente sua versão e receba cópia. Eventual ressarcimento pelo aluno exige prova de conduta juridicamente imputável, nexo causal e prejuízo efetivo, considerada a responsabilidade do CFC, do instrutor e de terceiros. Reparos e franquia de seguro somente serão considerados na medida do custo comprovado e legalmente atribuível, descontados os valores já recuperados. O registro da ocorrência e a assinatura de ciência não constituem confissão de culpa ou reconhecimento de dívida.\n\n9. Infrações de trânsito\n\nA identificação do responsável por eventual infração seguirá a legislação de trânsito. O CFC apresentará a autuação e dará oportunidade de esclarecimento. Qualquer ressarcimento dependerá de fundamento legal e prova da responsabilidade, respeitados os prazos e meios de defesa perante a autoridade competente.\n\n10. Dados pessoais, aditivos e atendimento\n\nO CFC tratará os dados necessários à matrícula, execução do contrato, cobrança, registro de aulas e cumprimento de obrigações legais. O compartilhamento com órgãos públicos e prestadores será limitado ao necessário para essas finalidades. O aluno poderá exercer seus direitos pelo canal de privacidade do quadro-resumo. Uso de imagem, voz ou depoimento em publicidade dependerá de autorização específica e separada.\n\nAlterações de pacote, veículo contratado, quantidade ou preço serão registradas com aceite das partes. O aluno poderá recorrer aos canais do CFC, ao Procon, aos órgãos competentes e ao Judiciário, conforme as regras de competência aplicáveis.\n\nAssinaturas\n\nO aluno declara que recebeu o quadro-resumo preenchido, teve acesso ao texto antes da contratação e receberá uma via integral assinada. A assinatura poderá ser física ou eletrônica, por meio que permita identificar as partes e verificar a integridade do contrato.\n\nReserva–PR, ____ de __________________ de ______.\n\nAluno · ________________________________________\n\nRepresentante do CFC · ________________________________________\n\nResponsável financeiro, se aplicável · ________________________________________\n\nTestemunha 1, se utilizada · Nome e CPF ________________________________________\n\nTestemunha 2, se utilizada · Nome e CPF ________________________________________";

export const packages = ['3','5','10','15'];
export const vehicles = ['BYD Dolphin MINI','GOL 1.0 Manual'];
const toCents = value => /^\d+(?:\.\d{1,2})?$/.test(value || '') ? Math.round(Number(value)*100) : NaN;
const format = cents => money.format(cents/100);

export function paymentText(record) {
  const total = toCents(record.amount);
  if (!Number.isSafeInteger(total) || total <= 0) throw new Error('Informe o valor das aulas.');
  const count = Number(record.installments);
  let text;
  if (record.payType === 'Boleto') {
    const entry = toCents(record.entry);
    const parcel = toCents(record.parcel);
    if (!['1','2','3'].includes(record.installments) || !(entry > 0) || !(parcel > 0)) {
      throw new Error('No boleto, informe a entrada e o valor de cada uma das 1 a 3 parcelas.');
    }
    if (entry + count*parcel !== total) throw new Error('A entrada e as parcelas do boleto devem somar '+format(total)+'.');
    text = 'Boleto — entrada de '+format(entry)+' + '+count+'x de '+format(parcel);
  } else if (record.payType === 'À vista' && ['Dinheiro','Pix'].includes(record.cashMethod)) {
    text = 'À vista — '+record.cashMethod+' · '+format(total);
  } else if (record.payType === 'Crédito') {
    if (record.installments === '0') text = 'Crédito à vista — '+format(total);
    else {
      if (!Number.isInteger(count) || count < 1 || count > 12 || !record.installments || total < count) throw new Error('Selecione crédito à vista ou de 1x a 12x.');
      const parcel = Math.floor(total/count);
      const remainder = total%count;
      text = 'Crédito — '+(remainder
        ? (count-remainder)+'x de '+format(parcel)+' + '+remainder+'x de '+format(parcel+1)
        : count+'x de '+format(parcel));
    }
  } else throw new Error('Selecione uma forma de pagamento.');
  return text + (record.paymentDetails?.trim() ? '\n'+record.paymentDetails.trim() : '');
}

export function generateContract(record) {
  const {name,cpf,phone,address,category,mode,date,service,packageOption,vehicle} = record;
  if (!name.trim() || !cpf.trim() || !phone.trim() || !address.trim() || !date || !mode) {
    throw new Error('Preencha nome, CPF, WhatsApp, endereço, matrícula e modalidade.');
  }
  if (!['A','B','AB'].includes(category) || !packages.includes(packageOption)) throw new Error('Selecione a categoria e um pacote de aulas.');
  if (category !== 'A' && !vehicles.includes(vehicle)) throw new Error('Selecione o veículo das aulas de carro.');
  const payment = paymentText(record);
  const total = toCents(record.amount);
  const count = Number(packageOption);
  const aCount = Number(record.lessonsA);
  const bCount = Number(record.lessonsB);
  const aCents = toCents(record.subtotalA);
  if (category === 'AB' && (!Number.isInteger(aCount) || aCount < 1 || !Number.isInteger(bCount) || bCount < 1)) {
    throw new Error('No pacote AB, informe as quantidades contratadas de moto e de carro.');
  }
  if (category === 'AB' && (!(aCents > 0) || aCents >= total)) {
    throw new Error('Informe o subtotal das aulas de moto, menor que o valor total.');
  }
  const line = (cat, n, value) => 'Categoria '+cat+' — '+n+' aula(s) de 50 min · '+format(value);
  const rows = category === 'AB'
    ? [line('A',aCount,aCents),line('B',bCount,total-aCents)]
    : [line(category,count,total)];
  return [
    'CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE FORMAÇÃO DE CONDUTORES',
    'QUADRO-RESUMO DA MATRÍCULA',
    'CFC: AUTO ESCOLA RESERVA VIP LTDA · CNPJ 65.081.277/0001-31\nAv. Coronel Rogério Borba, 1297, Sala 2, Centro, Reserva–PR · CEP 84.320-000\nAgenda, cancelamento e atendimento: (42) 99923-0294 · Privacidade: cristianhotz@hotmail.com',
    'Aluno: '+name.trim()+' · CPF '+cpf.trim()+'\nEndereço: '+address.trim()+'\nWhatsApp: '+phone.trim(),
    'Matrícula: '+date.split('-').reverse().join('/')+' · '+mode+' · Categoria '+category+'\nOpção comercial: pacote '+count+' aulas',
    rows.join('\n')+(category !== 'A' ? '\nVeículo para aulas de carro: '+vehicle+'.' : ''),
    service.trim() ? 'Observações sobre as aulas: '+service.trim() : '',
    'VALOR DAS AULAS A PAGAR AO CFC: '+format(total)+'\n'+payment,
    'TAXAS E EXAMES PAGOS DIRETAMENTE AOS PRESTADORES\n'+costsText(category,mode)+
      '\nO CFC recebe somente o valor das aulas. Os valores de taxas e exames são referências e devem ser confirmados junto à clínica, ao laboratório ou ao DETRAN.',
    'REMARCAÇÃO E FALTA: aviso de 24 horas. Até R$ 60,00 por aula reservada, quando cabível, conforme a cláusula 4.',
    clauses
  ].filter(Boolean).join('\n\n');
}
