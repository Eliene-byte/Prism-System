import type { PropsOf } from '../../src/assistant/generative/schema';
// Synthetic worker responses only. Neither these requests nor programs are
// imported by the app. Both define their own fields, transitions and output.
export const radioAsk =
  'Na rádio da praça temos 15 minutos. Quero montar uma grade: uma pauta por linha, blocos de 2 ou 4 minutos e vinheta opcional de um minuto. Não deixe ultrapassar o tempo e me deixe retirar uma pauta pelo nome.';
export const radio = {
  titulo: 'Rádio da praça · grade de 15 minutos',
  resumo:
    'Escolha a duração, escreva as pautas e encaixe os blocos em 15 minutos. A vinheta ocupa mais um minuto por bloco.',
  html: '<label for="pautas">Pautas, uma por linha</label><textarea id="pautas" rows="2">Feira da praça\nOficina de som</textarea><label for="duracao">Duração do bloco</label><select id="duracao"><option value="2">2 minutos</option><option value="4">4 minutos</option></select><label><input id="vinheta" type="checkbox" checked> Incluir vinheta</label><button id="incluir">Incluir na grade</button><output aria-label="Tempo da grade"></output>',
  css: 'button {background-color: #e8efe5; font-weight: 600;}',
  js: `let grade=[],proximo=0;
function atualizar(acao,campos){
 if(acao.startsWith('tirar_')) grade=grade.filter(p=>p.id!==acao);
 let tempo=grade.reduce((t,p)=>t+p.d,0),aviso='';
 if(acao==='incluir'){
  const nomes=campos.pautas.split('\\n').map(s=>s.trim().slice(0,42)).filter(Boolean),d=Number(campos.duracao)+(campos.vinheta==='true'?1:0);
  if(!nomes.length) aviso=' Escreva uma pauta.';
  else if(tempo+d*nomes.length>15) aviso=' Esse lote não cabe.';
  else for(const nome of nomes){grade.push({id:'tirar_'+proximo++,nome,d});tempo+=d}
 }
 let fim=0;
 return {texto:tempo+' de 15 minutos. Restam '+(15-tempo)+'.'+aviso,tabela:{colunas:['Pauta','Duração','Fim'],linhas:grade.map(p=>[p.nome,p.d+' min',(fim+=p.d)+' min'])},acoes:grade.map(p=>({id:p.id,rotulo:'Retirar '+p.nome}))};
}`,
} satisfies PropsOf<'miniapp'>;
export const fitaAsk =
  'Inventei um jogo de selos. A fita precisa de quatro peças, nunca duas seguidas da mesma cor. Quero escolher os selos, ver a fita mudar de cor e poder desfazer a última jogada.';
export const fita = {
  titulo: 'A fita de quatro selos',
  resumo:
    'Complete a fita sem repetir a última cor. Você pode voltar uma jogada ou começar outra fita.',
  html: '<p>Escolha a próxima cor entre as que ainda valem.</p><output aria-label="Progresso da fita"></output>',
  css: '',
  js: `let fita=[];const nomes={azul:'Azul',ouro:'Ouro',uva:'Uva'};
function atualizar(a,c){if(a==='zerar')fita=[];else if(a==='voltar')fita.pop();else if(nomes[a]&&a!==fita[fita.length-1]&&fita.length<4)fita.push(a);
let acoes=(fita.length===4?[]:Object.keys(nomes).filter(k=>k!==fita[fita.length-1])).map(k=>({id:k,rotulo:'Usar '+nomes[k]}));if(fita.length)acoes.push({id:'voltar',rotulo:'Desfazer selo'},{id:'zerar',rotulo:'Nova fita'});
return {texto:fita.length===4?'Fita completa!':fita.length+' de 4 selos.',acoes,desenho:[{forma:'linha',x1:12,y1:54,x2:188,y2:54,cor:'verde'},...fita.map((cor,i)=>({forma:'circulo',x:35+42*i,y:53,r:15,cor}))]};}`,
} satisfies PropsOf<'miniapp'>;
