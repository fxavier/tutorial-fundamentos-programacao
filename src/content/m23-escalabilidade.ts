import type { Module } from '../types';

// As saídas mostradas foram obtidas a correr os exemplos em Node 24. Ao alterar um exemplo, corre-o outra vez.
export const m23: Module = {
  id: 'escalabilidade',
  number: 23,
  title: 'Escalabilidade e balanceamento de carga',
  subtitle: 'Como um sistema passa de dez para um milhão de utilizadores: crescer, encolher e repartir o trabalho',
  icon: '⚖️',
  minutes: 110,
  goals: [
    'Distinguir escalabilidade vertical de horizontal e escolher entre as duas',
    'Preparar uma aplicação para correr em várias instâncias',
    'Explicar o que é elasticidade e configurar um autoscaler que não oscile',
    'Saber o que um load balancer de camada 4 vê, o que um de camada 7 vê, e quando usar cada um',
    'Comparar os algoritmos de balanceamento e prever como reagem a um servidor lento',
  ],
  sections: [
    {
      id: 'o-que-e-escalar',
      title: 'O que é escalar, e quando é preciso',
      blocks: [
        { type: 'p', text: 'Um sistema é **escalável** quando aguenta mais trabalho se lhe deres mais recursos, sem teres de o reescrever. Repara no que a definição não diz: não diz que é rápido. Um sistema pode responder em 5 ms a um utilizador e cair com cem.' },
        {
          type: 'terms', items: [
            { term: 'Débito (throughput)', def: 'Quantos pedidos o sistema trata por segundo. Mede-se em pedidos/s (*rps*).' },
            { term: 'Latência', def: 'Quanto tempo demora um pedido. Olha para os percentis: um p99 de 800 ms quer dizer que 1 em cada 100 pedidos demora mais do que isso.' },
            { term: 'Utilização', def: 'Que parte da capacidade está ocupada. A 100 % não há folga nenhuma.' },
            { term: 'Gargalo', def: 'O recurso que se esgota primeiro: CPU, memória, disco, rede ou ligações à base de dados.' },
            { term: 'Instância', def: 'Uma cópia da aplicação a correr: um processo, um contentor ou uma máquina virtual.' },
          ],
        },
        { type: 'h', text: 'Porque tudo piora de repente' },
        { type: 'p', text: 'Os sistemas não abrandam de forma gradual. Com pouca carga, um pedido é atendido logo. Com muita, tem de esperar pelos que chegaram antes, e essa fila cresce cada vez mais depressa. O modelo mais simples da teoria das filas (um servidor, chegadas aleatórias) dá uma boa intuição:' },
        { type: 'code', lang: 'text', caption: 'tempo médio de resposta', code: `tempo de resposta = tempo de serviço / (1 - utilização)` },
        {
          type: 'table',
          head: ['Utilização', 'Um pedido de 100 ms passa a demorar, em média'],
          rows: [
            ['50 %', '200 ms'],
            ['80 %', '500 ms'],
            ['90 %', '1 segundo'],
            ['95 %', '2 segundos'],
            ['99 %', '10 segundos'],
          ],
          caption: 'Modelo teórico. Os números reais variam, mas a forma da curva é esta.',
        },
        { type: 'callout', tone: 'key', text: 'Entre 50 % e 80 % quase ninguém nota. Entre 90 % e 99 % o sistema deixa de ser utilizável. É por isso que se trabalha com folga, com alvos de 60 a 70 %, e que se escala **antes** de chegar ao limite.' },
        { type: 'h', text: 'Antes de escalar, mede' },
        { type: 'p', text: 'Acrescentar máquinas só ajuda se o que falta é capacidade no sítio onde as acrescentas. Se cada página faz 200 consultas SQL, dez servidores fazem 2000 e quem cai é a base de dados. Um índice em falta, uma cache ou um ciclo de consultas corrigido rendem muitas vezes mais do que duplicar a infraestrutura, e não aparecem na fatura todos os meses.' },
      ],
    },
    {
      id: 'vertical-horizontal',
      title: 'Escalabilidade vertical e horizontal',
      blocks: [
        { type: 'p', text: 'Um restaurante está sempre cheio. Podes trocar o fogão por um maior e contratar um cozinheiro mais rápido: é escalar na **vertical** (*scale up*). Ou podes abrir mais cozinhas iguais: é escalar na **horizontal** (*scale out*).' },
        {
          type: 'table',
          head: ['', 'Vertical: uma máquina maior', 'Horizontal: mais máquinas'],
          rows: [
            ['**O que muda**', 'Mais CPU, memória ou disco mais rápido', 'Mais cópias da aplicação, com um load balancer à frente'],
            ['**Alterações no código**', 'Normalmente nenhuma', 'A aplicação não pode guardar estado local'],
            ['**Limite**', 'A maior máquina que conseguires comprar', 'Muito mais alto; passa a ser a parte partilhada, quase sempre a base de dados'],
            ['**Se uma máquina avaria**', 'Para tudo', 'As outras continuam'],
            ['**Custo**', 'Sobe mais do que a potência nas máquinas de topo', 'Cresce aos poucos, mas há mais coisas para operar'],
            ['**Aumentar**', 'Costuma obrigar a reiniciar', 'Acrescenta-se a quente'],
            ['**Complexidade**', 'Baixa', 'Rede, balanceamento, deploys e diagnóstico distribuído'],
          ],
        },
        { type: 'h', text: 'A redundância vem de graça' },
        { type: 'p', text: 'Uma instância disponível 99 % do tempo está em baixo 3,65 dias por ano. Com duas, se as falhas forem independentes, só ficas sem serviço quando caem ao mesmo tempo: 1 − 0,01² = 99,99 %, cerca de 53 minutos por ano. Na prática as falhas raramente são totalmente independentes (o mesmo deploy com erro derruba as duas), mas a melhoria é real. Muitas equipas passam para duas instâncias por este motivo, e não por falta de capacidade.' },
        { type: 'callout', tone: 'warn', title: 'Conta com a perda de uma', text: 'Três instâncias a 60 % parecem folgadas. Se uma cair, as outras duas ficam a 90 %. Com quatro a 80 %, a queda de uma deixa as restantes a 107 %: também caem, uma a seguir à outra. É uma **falha em cascata**. Dimensiona para N+1: a carga tem de caber mesmo sem uma das instâncias.' },
        { type: 'h', text: 'O que impede uma aplicação de escalar na horizontal' },
        { type: 'p', text: 'O problema tem quase sempre o mesmo nome: **estado local**. Este programa arranca duas instâncias que guardam as sessões em memória e alterna entre elas:' },
        { type: 'code', lang: 'js', caption: 'sessao.js (Node.js)', code: `const http = require("node:http");

// Cada instância guarda as sessões na SUA memória
function criarInstancia(nome) {
  const sessoes = new Set();
  return http.createServer((req, res) => {
    if (req.url === "/login") {
      sessoes.add("ana");
      res.end(nome + ": sessão iniciada");
    } else {
      res.end(nome + (sessoes.has("ana") ? ": olá, Ana" : ": 401, quem és tu?"));
    }
  });
}

async function main() {
  const instancias = [criarInstancia("A"), criarInstancia("B")];
  for (const s of instancias) await new Promise((ok) => s.listen(0, ok));

  let vez = 0;                                 // round robin
  const pedir = async (caminho) => {
    const { port } = instancias[vez++ % instancias.length].address();
    const r = await fetch(\`http://localhost:\${port}\${caminho}\`);
    console.log(caminho.padEnd(8), "->", await r.text());
  };

  for (const caminho of ["/login", "/perfil", "/perfil", "/perfil"]) await pedir(caminho);
  for (const s of instancias) { s.close(); s.closeAllConnections(); }
}
main();` },
        { type: 'code', lang: 'text', caption: 'saída', code: `/login   -> A: sessão iniciada
/perfil  -> B: 401, quem és tu?
/perfil  -> A: olá, Ana
/perfil  -> B: 401, quem és tu?` },
        { type: 'p', text: 'A Ana iniciou sessão na instância A, e a B não a conhece. Em produção, isto aparece como "às vezes o site pede-me para entrar outra vez", e desaparece quando tentas reproduzir no teu computador, onde só há uma instância.' },
        {
          type: 'table',
          head: ['Estado local', 'O que acontece com várias instâncias', 'Para onde vai'],
          rows: [
            ['Sessões em memória', 'O utilizador perde a sessão ao acaso', 'Redis, base de dados ou um token assinado (JWT)'],
            ['Ficheiros enviados, no disco local', 'Só uma instância os encontra', 'Armazenamento de objetos (S3 ou equivalente)'],
            ['Cache em memória', 'Cada instância responde com dados diferentes', 'Cache partilhada, ou aceitar a diferença com um prazo curto'],
            ['Tarefas agendadas dentro da aplicação', 'O relatório diário é enviado cinco vezes', 'Um agendador externo, ou um lock na base de dados'],
            ['Contadores e limites de pedidos', 'O limite real é multiplicado pelo número de instâncias', 'Contador partilhado (Redis)'],
          ],
        },
        { type: 'p', text: 'Uma aplicação sem estado local diz-se **stateless**: qualquer instância pode atender qualquer pedido, e qualquer uma pode ser desligada sem se perder nada. É a condição para tudo o que vem a seguir.' },
        { type: 'h', text: 'E a base de dados?' },
        { type: 'p', text: 'É a parte difícil, porque o trabalho dela **é** guardar estado. A ordem habitual é esta:' },
        {
          type: 'steps', items: [
            { title: 'Otimizar', text: 'Índices, consultas e um *pool* de ligações bem dimensionado.' },
            { title: 'Escalar na vertical', text: 'Para bases de dados relacionais é uma excelente opção: simples e sem mudar o código. Leva muitos sistemas bastante longe.' },
            { title: 'Cache', text: 'Uma leitura que não chega à base de dados é a mais barata de todas. O preço é teres de decidir quando deixa de ser válida.' },
            { title: 'Réplicas de leitura', text: 'As escritas vão para o servidor principal e as leituras repartem-se pelas cópias. Atenção ao atraso: acabaste de gravar e a réplica ainda mostra o valor antigo.' },
            { title: 'Particionar (sharding)', text: 'Cada servidor guarda uma parte dos dados, por exemplo por cliente. Escala também as escritas, mas complica consultas e transações entre partições. Só quando o resto não chega.' },
          ],
        },
        { type: 'callout', tone: 'trap', title: 'Escalar a aplicação e derrubar a base de dados', text: '20 instâncias com um *pool* de 20 ligações são 400 ligações. O PostgreSQL aceita 100 por omissão. O autoscaler que devia salvar o dia acaba por deixar toda a gente sem base de dados. Faz sempre esta conta com o número **máximo** de instâncias, ou põe um gestor de ligações como o PgBouncer pelo meio.' },
        { type: 'h', text: 'Qual escolher' },
        {
          type: 'table',
          head: ['Situação', 'Escolha', 'Porquê'],
          rows: [
            ['Projeto a começar, uma máquina pequena a 80 %', 'Vertical', 'Resolve em minutos, sem complexidade nova'],
            ['Site que não pode parar', 'Horizontal, com pelo menos duas instâncias', 'Uma máquina, por maior que seja, é um ponto único de falha'],
            ['Tráfego com picos muito diferentes do normal', 'Horizontal com autoscaling', 'Só pagas o pico enquanto ele dura'],
            ['Base de dados relacional no limite', 'Vertical, depois réplicas', 'Repartir escritas é caro em complexidade'],
            ['Cálculo que precisa de toda a informação em memória', 'Vertical', 'Dividir o problema pela rede pode sair mais lento'],
          ],
        },
        { type: 'p', text: 'Não são exclusivas. O mais comum é combinar: instâncias de tamanho médio, em número variável, à frente de uma base de dados grande.' },
      ],
    },
    {
      id: 'elasticidade',
      title: 'Elasticidade',
      blocks: [
        { type: 'p', text: 'Um sistema escalável **consegue** crescer. Um sistema **elástico** cresce e encolhe **sozinho**, acompanhando a procura. O NIST, na sua definição de computação em nuvem, coloca a elasticidade rápida entre as cinco características essenciais: a capacidade é fornecida e libertada à medida da procura, em alguns casos de forma automática.' },
        {
          type: 'table',
          head: ['', 'Escalabilidade', 'Elasticidade'],
          rows: [
            ['**Pergunta**', 'Aguenta 10 vezes mais, se for preciso?', 'Ajusta-se à procura de agora?'],
            ['**Direção**', 'Pensa-se em crescer', 'Crescer **e** encolher'],
            ['**Escala de tempo**', 'Meses: planeamento', 'Minutos: automatismo'],
            ['**Exemplo**', 'Passar de 2 para 20 servidores antes de abrir noutro país', 'Passar de 2 para 14 durante uma campanha e voltar a 2 à noite'],
          ],
        },
        { type: 'p', text: 'Um sistema pode ser escalável sem ser elástico: um conjunto de servidores comprados, instalados à mão, aguenta muito, mas às quatro da manhã estão todos ligados para ninguém.' },
        { type: 'h', text: 'O custo de não ser elástico' },
        {
          type: 'code', lang: 'text', caption: 'capacidade fixa e capacidade elástica',
          code: `fixa, para o pico                    elástica
████████████████████ capacidade             ┌────┐
          ▄▄▄▄                              │▄▄▄▄│
         ██████                            ┌┘████└┐
        ████████     desperdício          ┌┘██████└┐
▄▄▄▄▄▄▄▄████████▄▄▄▄                ──────┘████████└────
      procura                       ▄▄▄▄▄▄▄████████▄▄▄▄▄`,
        },
        {
          type: 'list', items: [
            '**Loja online**: uma campanha multiplica o tráfego por oito durante duas horas.',
            '**Plataforma de ensino**: cheia às 10h de um dia de exames, vazia em agosto.',
            '**Processamento de faturas**: um pico no último dia do mês, quase nada nos outros.',
            '**Ambientes de teste**: ninguém os usa à noite nem ao fim de semana. Desligá-los é a elasticidade mais fácil de conseguir.',
          ],
        },
        { type: 'h', text: 'O que é preciso para ser elástico' },
        {
          type: 'list', ordered: true, items: [
            '**Instâncias sem estado**, para poderem aparecer e desaparecer a qualquer momento.',
            '**Arranque rápido.** Se uma instância demora 5 minutos a ficar pronta, chega depois de o pico ter feito estragos. Imagens pequenas e pouco trabalho no arranque.',
            '**Fim limpo.** Ao receber o sinal de paragem (`SIGTERM`), deixa de aceitar pedidos novos, termina os que tem em curso e só depois sai. Sem isto, cada redução produz erros.',
            '**Registo automático.** O load balancer tem de descobrir as instâncias novas e esquecer as que saíram, sem ninguém editar ficheiros.',
            '**Uma métrica** que diga, com antecedência, que falta capacidade.',
          ],
        },
        { type: 'callout', tone: 'info', title: 'Escalar até zero', text: 'As plataformas *serverless* levam a ideia ao extremo: sem pedidos, não há instâncias a correr. O preço é o **arranque a frio** (*cold start*): o primeiro pedido espera que uma instância acorde. Ótimo para tarefas esporádicas, menos bom para uma API em que cada milissegundo conta.' },
      ],
    },
    {
      id: 'autoscaling',
      title: 'Autoscaling na prática',
      blocks: [
        { type: 'p', text: 'O **autoscaling** é o mecanismo que torna um sistema elástico. É um ciclo, parecido com um termóstato: mede, compara com o alvo, ajusta e repete.' },
        {
          type: 'table',
          head: ['Tipo', 'Como decide', 'Bom para'],
          rows: [
            ['**Reativo**', 'Uma métrica passou do alvo', 'O caso geral'],
            ['**Agendado**', 'Às 8h dos dias úteis, mínimo de 10 instâncias', 'Padrões conhecidos: horário laboral, campanhas marcadas'],
            ['**Preditivo**', 'Um modelo aprende com o histórico e antecipa', 'Ciclos regulares e instâncias lentas a arrancar'],
          ],
        },
        { type: 'p', text: 'E há três coisas que podem crescer. Em Kubernetes têm nomes próprios: o **HPA** muda o número de *pods*, o **VPA** muda a CPU e a memória de cada *pod*, e um *autoscaler* de nós acrescenta máquinas quando os *pods* já não cabem. O módulo *Kubernetes* mostra o manifesto de um HPA.' },
        { type: 'h', text: 'A conta que o autoscaler faz' },
        {
          type: 'code', lang: 'text', caption: 'a fórmula do HPA do Kubernetes',
          code: `desejadas = arredonda para cima( atuais × métrica atual / métrica alvo )

4 instâncias a 90 % de CPU, alvo 60 %   ->  4 × 90/60 = 6
6 instâncias a 25 % de CPU, alvo 60 %   ->  6 × 25/60 = 2,5  ->  3`,
        },
        { type: 'p', text: 'Por omissão, o HPA avalia a cada 15 segundos, ignora desvios inferiores a 10 % e, para reduzir, usa a recomendação mais alta dos últimos 5 minutos. Ou seja, **sobe depressa e desce devagar**.' },
        { type: 'h', text: 'Simular uma campanha' },
        { type: 'p', text: 'O programa aplica essa fórmula, minuto a minuto, a um pico de tráfego. Cada instância nova só fica pronta no minuto seguinte, como na vida real.' },
        { type: 'code', lang: 'js', caption: 'autoscaler.js', code: `// Pedidos por segundo, minuto a minuto: uma campanha começa no minuto 3
const trafego = [100, 100, 100, 400, 800, 800, 800, 800, 300, 100, 100, 100, 100, 100];
const CAPACIDADE = 100;      // pedidos/s que uma instância aguenta
const ALVO = 0.6;            // queremos 60 % de utilização
const MIN = 2, MAX = 20;
const ESPERA_DESCIDA = 3;    // só reduz com base no máximo dos últimos 3 cálculos

let ativas = 2;
let aArrancar = 0;           // pedidas agora, prontas no minuto seguinte
const historico = [];

for (const [minuto, rps] of trafego.entries()) {
  ativas += aArrancar;
  aArrancar = 0;

  const utilizacao = rps / (ativas * CAPACIDADE);
  const bruto = Math.ceil(ativas * (utilizacao / ALVO));
  const desejadas = Math.min(MAX, Math.max(MIN, bruto));
  historico.push(desejadas);

  const estado = utilizacao > 1 ? "SOBRECARGA" : "";
  console.log(\`min \${String(minuto).padStart(2)} | \${String(rps).padStart(3)} rps | \${String(ativas).padStart(2)} instâncias | \${String(Math.round(utilizacao * 100)).padStart(3)} % \${estado}\`.trimEnd());

  if (desejadas > ativas) aArrancar = desejadas - ativas;
  else ativas = Math.min(ativas, Math.max(...historico.slice(-ESPERA_DESCIDA)));
}` },
        { type: 'code', lang: 'text', caption: 'saída', code: `min  0 | 100 rps |  2 instâncias |  50 %
min  1 | 100 rps |  2 instâncias |  50 %
min  2 | 100 rps |  2 instâncias |  50 %
min  3 | 400 rps |  2 instâncias | 200 % SOBRECARGA
min  4 | 800 rps |  7 instâncias | 114 % SOBRECARGA
min  5 | 800 rps | 14 instâncias |  57 %
min  6 | 800 rps | 14 instâncias |  57 %
min  7 | 800 rps | 14 instâncias |  57 %
min  8 | 300 rps | 14 instâncias |  21 %
min  9 | 100 rps | 14 instâncias |   7 %
min 10 | 100 rps | 14 instâncias |   7 %
min 11 | 100 rps |  5 instâncias |  20 %
min 12 | 100 rps |  2 instâncias |  50 %
min 13 | 100 rps |  2 instâncias |  50 %` },
        {
          type: 'list', items: [
            '**Minutos 3 e 4: sobrecarga.** O autoscaler reagiu bem, mas só reagiu **depois** de o pico chegar, e as instâncias demoraram a arrancar. Houve clientes mal servidos.',
            '**Minutos 5 a 7: estável** a 57 %, perto do alvo.',
            '**Minutos 8 a 10: desce devagar.** O tráfego já caiu, mas o sistema espera para ter a certeza.',
            '**Custo.** Foram 108 minutos de instância. Ter 14 sempre ligadas custaria 196: quase o dobro.',
          ],
        },
        { type: 'callout', tone: 'key', title: 'O autoscaling não substitui a folga', text: 'Entre o pico começar e as máquinas novas ajudarem passa sempre algum tempo. Quem cobre esse intervalo é a folga das instâncias que já tens. Para um pico com hora marcada, aumenta o mínimo **antes** da hora.' },
        { type: 'h', text: 'Escolher a métrica certa' },
        {
          type: 'table',
          head: ['Métrica', 'Funciona bem em', 'Cuidado'],
          rows: [
            ['CPU', 'Trabalho CPU bound', 'Num serviço I/O bound a CPU fica baixa enquanto os pedidos esperam: nunca escala. E não passa de 100 %, por isso esconde o tamanho real da sobrecarga'],
            ['Pedidos por segundo, por instância', 'APIs com pedidos parecidos', 'Engana se uns pedidos custarem 100 vezes mais do que outros'],
            ['Pedidos em curso', 'Serviços I/O bound', 'Precisa de ser exposta pela aplicação ou pelo load balancer'],
            ['Tamanho ou idade da fila', '*Workers* assíncronos', 'A idade da mensagem mais antiga diz mais do que a quantidade'],
            ['Memória', 'Quase nunca', 'Muitas linguagens não devolvem a memória ao sistema: cresce e nunca mais reduz'],
          ],
        },
        { type: 'p', text: 'A distinção entre CPU bound e I/O bound, do módulo 21, decide aqui se o autoscaling funciona ou não.' },
        { type: 'h', text: 'Erros que aparecem em produção' },
        {
          type: 'steps', items: [
            { title: 'Oscilar (flapping)', text: 'Sobe, a utilização cai, desce, a utilização sobe, e recomeça. Cura-se com uma janela de estabilização na descida e com um alvo que não seja demasiado apertado.' },
            { title: 'Não definir um máximo', text: 'Um ataque ou um ciclo infinito de pedidos transforma-se numa fatura enorme. Define sempre um teto e um alerta quando lá chegas.' },
            { title: 'Escalar o sítio errado', text: 'Se o gargalo é a base de dados, mais instâncias mandam-lhe mais trabalho e pioram a situação.' },
            { title: 'Contar com instâncias que ainda não estão prontas', text: 'Uma instância que acabou de arrancar e já recebe tráfego responde com erros. Só deve entrar depois de passar a verificação de saúde.' },
            { title: 'Nunca ter testado', text: 'O primeiro teste de carga não deve ser a campanha de Natal. Ferramentas como o k6 ou o Locust simulam-na numa tarde.' },
          ],
        },
      ],
    },
    {
      id: 'load-balancer',
      title: 'O que faz um load balancer',
      blocks: [
        { type: 'p', text: 'Com várias instâncias, alguém tem de decidir qual atende cada cliente. O **load balancer** (balanceador de carga) recebe todo o tráfego num só endereço e reparte-o. É o funcionário à entrada do banco que te indica o balcão.' },
        {
          type: 'code', lang: 'text', caption: 'onde fica',
          code: `                     ┌──> instância A   (saudável)
clientes ──> load ───┼──> instância B   (saudável)
             balancer└─ ✗  instância C   (não responde: fora da lista)`,
        },
        {
          type: 'list', items: [
            '**Reparte a carga**, segundo um algoritmo.',
            '**Retira quem falha.** Deixa de enviar tráfego para instâncias que não respondem.',
            '**Esconde a infraestrutura.** Os clientes conhecem um endereço; atrás dele, as máquinas entram e saem.',
            '**Permite deploys sem paragem.** Atualiza-se uma instância de cada vez, fora da lista.',
          ],
        },
        { type: 'h', text: 'Verificações de saúde (health checks)' },
        {
          type: 'table',
          head: ['Tipo', 'Como funciona', 'Limitação'],
          rows: [
            ['**Ativa**', 'De poucos em poucos segundos, o balanceador faz um pedido a `/health`', 'Entre a falha e a deteção passam alguns segundos'],
            ['**Passiva**', 'Observa o tráfego real: após várias falhas seguidas, retira a instância', 'Alguns clientes verdadeiros apanham o erro'],
          ],
        },
        { type: 'callout', tone: 'trap', title: 'A verificação que derruba tudo', text: 'Se `/health` falhar sempre que a base de dados estiver lenta, uma lentidão de 10 segundos faz **todas** as instâncias saírem da lista ao mesmo tempo. Uma degradação passa a paragem total. A verificação deve responder à pergunta "esta instância é pior do que as outras?", e não "está tudo bem no mundo?".' },
        { type: 'h', text: 'Retirar uma instância sem cortar ninguém' },
        { type: 'p', text: 'Ao remover uma instância, o balanceador deixa de lhe enviar pedidos **novos**, mas espera que acabem os que estão em curso, até um limite de tempo. Chama-se *connection draining*. É o par do fim limpo que a aplicação tem de fazer do seu lado.' },
        { type: 'h', text: 'E se o load balancer avariar?' },
        { type: 'p', text: 'Seria o novo ponto único de falha, por isso também é redundante. Nos serviços geridos da nuvem isso já vem incluído. Em instalações próprias usam-se dois, com um endereço IP que passa para o segundo se o primeiro falhar.' },
        { type: 'p', text: 'Um nível acima, o **DNS** também reparte tráfego: o mesmo nome devolve vários endereços, ou o da região mais próxima. É grosseiro e lento a reagir, porque as respostas ficam guardadas em cache pelos clientes, mas serve bem para escolher a **região**. Dentro dela, decide o load balancer.' },
      ],
    },
    {
      id: 'camada-4-e-7',
      title: 'Load balancers de camada 4 e de camada 7',
      blocks: [
        { type: 'p', text: 'Os números vêm do modelo OSI, que viste no módulo *Redes e o modelo OSI*. A camada 4 é a do transporte (TCP e UDP); a 7 é a da aplicação (HTTP). A diferença está no que o balanceador **consegue ler** antes de decidir.' },
        { type: 'p', text: 'Imagina a receção de uma empresa. Um balanceador de **camada 4** olha só para o envelope: remetente, destinatário, e encaminha sem abrir. Um de **camada 7** abre a carta, lê o assunto e entrega-a ao departamento certo.' },
        {
          type: 'table',
          head: ['', 'Camada 4 (transporte)', 'Camada 7 (aplicação)'],
          rows: [
            ['**O que vê**', 'Endereços IP, portas, protocolo', 'Método, caminho, cabeçalhos, cookies, corpo'],
            ['**Unidade de decisão**', 'A ligação', 'Cada pedido'],
            ['**Encaminhar por URL ou domínio**', 'Não pelo URL', 'Sim'],
            ['**TLS (HTTPS)**', 'Normalmente passa cifrado, sem o abrir', 'Normalmente termina aqui: precisa de decifrar para ler'],
            ['**Protocolos**', 'Qualquer um sobre TCP ou UDP: bases de dados, jogos, email', 'HTTP, HTTP/2, gRPC, WebSocket'],
            ['**Custo por pedido**', 'Muito baixo', 'Maior: interpreta o protocolo e, em geral, decifra'],
            ['**Funções extra**', 'Poucas', 'Repetir pedidos, limitar, autenticar, comprimir, reescrever'],
            ['**Exemplos**', 'AWS NLB, Service do Kubernetes, HAProxy em modo TCP', 'AWS ALB, Ingress do Kubernetes, nginx, Envoy, HAProxy em modo HTTP'],
          ],
        },
        { type: 'h', text: 'Construir os dois para ver a diferença' },
        { type: 'p', text: 'Este programa cria três servidores (A, B e C), um balanceador de cada tipo, e um cliente que faz seis pedidos **pela mesma ligação TCP**, tal como os browsers e os clientes HTTP modernos fazem. O de camada 7 manda ainda tudo o que começa por `/imagens` para o servidor C.' },
        { type: 'code', lang: 'js', caption: 'camadas.js (Node.js)', code: `const http = require("node:http");
const net = require("node:net");

const ouvir = (s) => new Promise((ok) => s.listen(0, "127.0.0.1", () => ok(s.address().port)));

async function main() {
  // Três servidores que respondem com o seu nome
  const portas = [];
  for (const nome of ["A", "B", "C"]) {
    portas.push(await ouvir(http.createServer((req, res) => res.end(nome))));
  }

  // Camada 4: escolhe UMA vez, quando a ligação TCP abre, e copia bytes
  let i = 0;
  const l4 = net.createServer((cliente) => {
    const servidor = net.connect(portas[i++ % 3], "127.0.0.1");
    cliente.pipe(servidor).pipe(cliente);
  });

  // Camada 7: entende HTTP e escolhe em CADA pedido, até pelo caminho
  let j = 0;
  const l7 = http.createServer((req, res) => {
    const porta = req.url.startsWith("/imagens") ? portas[2] : portas[j++ % 2];
    const opcoes = { host: "127.0.0.1", port: porta, path: req.url, method: req.method, headers: req.headers };
    req.pipe(http.request(opcoes, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    }));
  });

  // Um cliente que reutiliza sempre a mesma ligação (keep-alive)
  const agente = new http.Agent({ keepAlive: true, maxSockets: 1 });
  const pedir = (port, path) => new Promise((ok) =>
    http.get({ host: "127.0.0.1", port, path, agent: agente }, (r) => {
      let corpo = "";
      r.on("data", (d) => (corpo += d)).on("end", () => ok(corpo));
    }));

  const caminhos = ["/", "/", "/imagens/1", "/", "/", "/imagens/2"];
  for (const [nome, lb] of [["camada 4", l4], ["camada 7", l7]]) {
    const porta = await ouvir(lb);
    const respostas = [];
    for (const c of caminhos) respostas.push(await pedir(porta, c));
    console.log(nome + ":", respostas.join(" "));
  }
  process.exit();
}
main();` },
        { type: 'code', lang: 'text', caption: 'saída: que servidor respondeu a cada um dos seis pedidos', code: `camada 4: A A A A A A
camada 7: A B C A B C` },
        { type: 'p', text: 'O balanceador de camada 4 escolheu o A quando a ligação abriu e não voltou a decidir: os seis pedidos foram para o mesmo sítio. O de camada 7 escolheu a cada pedido e reconheceu os caminhos das imagens, que foram os dois para o C.' },
        { type: 'callout', tone: 'trap', title: 'A armadilha do gRPC', text: 'O gRPC usa HTTP/2, que mantém **uma** ligação aberta durante muito tempo e envia por ela todos os pedidos. Com um balanceador de camada 4, como um Service normal do Kubernetes, todo o tráfego de um cliente fica preso a um só *pod*. Acrescentas réplicas e elas ficam paradas. A solução é balancear na camada 7 (Envoy, uma *service mesh*) ou no próprio cliente.' },
        { type: 'h', text: 'O que a camada 7 permite fazer' },
        {
          type: 'list', items: [
            '**Encaminhar por caminho:** `/api` para um serviço, `/imagens` para outro, e o resto para o site.',
            '**Encaminhar por domínio:** `loja.pt` e `admin.loja.pt` no mesmo endereço IP.',
            '**Lançamento gradual (canary):** 5 % dos pedidos vão para a versão nova; se os erros subirem, volta-se atrás.',
            '**Afinidade por cookie:** o mesmo utilizador vai sempre para a mesma instância.',
            '**Proteger:** limitar pedidos por cliente, ou recusar padrões de ataque conhecidos.',
          ],
        },
        { type: 'callout', tone: 'warn', title: 'Quem é o cliente?', text: 'Atrás de um balanceador de camada 7, a aplicação vê o IP do balanceador. O original vem no cabeçalho `X-Forwarded-For`. Mas qualquer pessoa pode enviar esse cabeçalho já preenchido: confia apenas no valor acrescentado pelo **teu** balanceador, ou os limites por IP serão fáceis de contornar.' },
        { type: 'h', text: 'Qual usar' },
        {
          type: 'table',
          head: ['Necessidade', 'Camada'],
          rows: [
            ['Site ou API HTTP, com vários serviços atrás do mesmo domínio', '7'],
            ['Repartir ligações a réplicas de uma base de dados', '4'],
            ['Servidor de jogos por UDP', '4'],
            ['gRPC entre serviços', '7, ou balanceamento no cliente'],
            ['O tráfego tem de seguir cifrado até à aplicação', '4'],
            ['Lançar uma versão para 5 % dos utilizadores', '7'],
          ],
        },
        { type: 'p', text: 'Os sistemas grandes usam os dois em série: a camada 4 à frente, para absorver um volume enorme de ligações, e atrás dela vários balanceadores de camada 7, que tomam as decisões inteligentes.' },
        { type: 'code', lang: 'text', caption: 'arquitetura típica', code: `cliente ─> DNS (região) ─> camada 4 ─┬─> camada 7 ─┬─> serviço de catálogo
                                     └─> camada 7 ─┴─> serviço de pagamentos` },
      ],
    },
    {
      id: 'algoritmos',
      title: 'Algoritmos de balanceamento',
      blocks: [
        { type: 'p', text: 'Falta a pergunta central: **como se escolhe** a instância? Há duas famílias: os algoritmos que ignoram o estado dos servidores e os que o têm em conta.' },
        {
          type: 'table',
          head: ['Algoritmo', 'Como escolhe', 'Bom para', 'Fraqueza'],
          rows: [
            ['**Round robin**', 'Um a seguir ao outro, em roda', 'Servidores iguais e pedidos parecidos', 'Não repara num servidor lento'],
            ['**Round robin com pesos**', 'Em roda, mas quem tem peso 3 recebe o triplo', 'Máquinas de tamanhos diferentes; lançamentos graduais', 'Os pesos são fixos e ficam desatualizados'],
            ['**Aleatório**', 'À sorte', 'Muitos pedidos; não precisa de memória nenhuma', 'Com poucos pedidos, reparte mal'],
            ['**Menos ligações**', 'Quem tiver menos pedidos em curso', 'Pedidos com durações muito diferentes; WebSockets', 'Exige contar, e cada balanceador só conhece os seus'],
            ['**Menor tempo de resposta**', 'Quem tem respondido mais depressa', 'Servidores em regiões ou com hardware diferentes', 'Pode atirar toda a gente para o mesmo e sobrecarregá-lo'],
            ['**Melhor de dois**', 'Sorteia dois e fica com o menos ocupado', 'Muitos servidores e vários balanceadores', 'Ligeiramente pior do que conhecer todos'],
            ['**Hash do IP ou de uma chave**', 'Uma conta sobre o cliente dá sempre o mesmo servidor', 'Caches e afinidade de sessão', 'Um cliente gigante sobrecarrega um só servidor'],
            ['**Hashing consistente**', 'Como o anterior, mas resiste a mudanças no número de servidores', 'Caches distribuídas, *sharding*', 'Mais complexo de implementar'],
          ],
        },
        { type: 'h', text: 'A experiência: um servidor doente' },
        { type: 'p', text: 'Com dez servidores saudáveis, quase todos os algoritmos parecem bons. A diferença aparece quando um se degrada, o que em produção acontece todas as semanas. Aqui, o décimo servidor demora cinco vezes mais:' },
        { type: 'code', lang: 'js', caption: 'algoritmos.js', code: `// Gerador pseudoaleatório com semente: todas as execuções dão o mesmo resultado
let semente = 42;
const aleatorio = () => (semente = (semente * 48271) % 2147483647) / 2147483647;

const algoritmos = {
  "round robin": (s, n) => s[n % s.length],
  "aleatório": (s) => s[Math.floor(aleatorio() * s.length)],
  "menos ligações": (s) => s.reduce((a, b) => (b.fila.length < a.fila.length ? b : a)),
  "melhor de dois": (s) => {
    const a = s[Math.floor(aleatorio() * s.length)];
    const b = s[Math.floor(aleatorio() * s.length)];
    return b.fila.length < a.fila.length ? b : a;
  },
};

// 10 servidores; o último está degradado e demora 5 vezes mais
function simular(escolher) {
  semente = 42;
  const servidores = Array.from({ length: 10 }, (_, i) => ({ lento: i === 9 ? 5 : 1, livreEm: 0, fila: [] }));
  const tempos = [];
  for (let n = 0; n < 20_000; n++) {
    const agora = n * 2;                                   // um pedido a cada 2 ms
    for (const s of servidores) while (s.fila[0] <= agora) s.fila.shift();
    const s = escolher(servidores, n);
    const duracao = (5 + aleatorio() * 10) * s.lento;      // 5 a 15 ms
    s.livreEm = Math.max(s.livreEm, agora) + duracao;      // um pedido de cada vez
    s.fila.push(s.livreEm);
    tempos.push(s.livreEm - agora);
  }
  tempos.sort((a, b) => a - b);
  return (p) => Math.round(tempos[Math.floor(tempos.length * p)]) + " ms";
}

for (const [nome, escolher] of Object.entries(algoritmos)) {
  const percentil = simular(escolher);
  console.log(nome.padEnd(15), "mediana", percentil(0.5).padEnd(7), "p99", percentil(0.99));
}` },
        { type: 'code', lang: 'text', caption: 'saída', code: `round robin     mediana 10 ms   p99 55098 ms
aleatório       mediana 13 ms   p99 53286 ms
menos ligações  mediana 10 ms   p99 15 ms
melhor de dois  mediana 11 ms   p99 105 ms` },
        {
          type: 'list', items: [
            '**As medianas são quase iguais.** Quem só olha para a mediana conclui que está tudo bem.',
            '**Round robin e aleatório: 1 em cada 100 pedidos demora mais de 50 segundos.** O servidor doente recebe um pedido a cada 20 ms e precisa de 50 ms para cada um. A fila dele nunca mais para de crescer.',
            '**Menos ligações: resolve.** O servidor lento acumula pedidos em curso e deixa de ser escolhido.',
            '**Melhor de dois: fica muito perto**, olhando apenas para dois servidores em vez de dez.',
          ],
        },
        { type: 'p', text: 'Porque não usar sempre "menos ligações"? Com **vários** balanceadores, cada um só vê as suas contagens. Se todos partilharem a mesma informação, e ela estiver um pouco atrasada, todos concluem que o servidor 7 está livre e atiram-se a ele ao mesmo tempo. O sorteio do "melhor de dois" desfaz essa manada, e o resultado matemático é notável: olhar para dois em vez de um reduz drasticamente a fila máxima, e olhar para três já pouco acrescenta.' },
        { type: 'callout', tone: 'trap', title: 'O buraco negro', text: 'Um servidor avariado que responde com erro em 1 ms está sempre livre. Para o algoritmo de "menos ligações" é o melhor de todos, e recebe cada vez mais tráfego, que transforma em erros. A Google descreve este caso no seu livro sobre SRE. A defesa é contar os erros recentes como se fossem carga e ter verificações de saúde que olhem para a taxa de erros.' },
        { type: 'h', text: 'Hashing: mandar o mesmo cliente para o mesmo sítio' },
        { type: 'p', text: 'Às vezes queres que a mesma chave vá sempre para o mesmo servidor, por exemplo numa cache. A solução óbvia é `hash(chave) % número de servidores`. Funciona até ao dia em que acrescentas um:' },
        { type: 'code', lang: 'js', caption: 'hash.js', code: `const { createHash } = require("node:crypto");
const hash = (texto) => createHash("md5").update(texto).digest().readUInt32BE(0);

// 1. Resto da divisão: simples, mas depende do número de servidores
const porResto = (chave, servidores) => servidores[hash(chave) % servidores.length];

// 2. Hashing consistente: cada servidor ocupa 200 pontos num anel
function criarAnel(servidores) {
  const pontos = servidores
    .flatMap((s) => Array.from({ length: 200 }, (_, i) => [hash(s + "#" + i), s]))
    .sort((a, b) => a[0] - b[0]);
  return (chave) => {
    const h = hash(chave);
    return (pontos.find(([p]) => p >= h) ?? pontos[0])[1];   // o primeiro ponto a seguir
  };
}

const quatro = ["s1", "s2", "s3", "s4"];
const cinco = [...quatro, "s5"];
const chaves = Array.from({ length: 10_000 }, (_, i) => "cliente-" + i);
const mudaram = (antes, depois) =>
  (chaves.filter((c) => antes(c) !== depois(c)).length / chaves.length * 100).toFixed(1) + " %";

console.log("resto:      ", mudaram((c) => porResto(c, quatro), (c) => porResto(c, cinco)));
console.log("consistente:", mudaram(criarAnel(quatro), criarAnel(cinco)));` },
        { type: 'code', lang: 'text', caption: 'saída: chaves que mudaram de servidor ao passar de 4 para 5', code: `resto:       80.3 %
consistente: 16.8 %` },
        { type: 'p', text: 'Com o resto da divisão, 80 % das chaves mudaram de sítio: numa cache, seriam 80 % de falhas de uma só vez, todas a cair em cima da base de dados. Com **hashing consistente** mudaram cerca de 17 %, perto do mínimo possível, que é 1/5: só as chaves que passam para o servidor novo.' },
        { type: 'code', lang: 'text', caption: 'a ideia do anel', code: `        s1
    ·        ·        cada chave cai num ponto do anel
  s4          s2      e pertence ao primeiro servidor a seguir
    ·        ·
        s3            um servidor novo só tira chaves ao vizinho;
                      as outras ficam onde estavam` },
        { type: 'p', text: 'Cada servidor ocupa muitos pontos do anel (200 no exemplo) para a divisão ficar equilibrada. É a técnica usada por caches distribuídas, por bases de dados como o Cassandra e por balanceadores de grande escala.' },
        { type: 'h', text: 'Sessões coladas (sticky sessions)' },
        { type: 'p', text: 'A afinidade de sessão manda o mesmo utilizador sempre para a mesma instância. Resolve o problema da sessão em memória **sem mexer no código**, e por isso é tentadora. Mas a carga fica desequilibrada, as instâncias novas não aliviam as antigas, e quando uma cai os utilizadores dela perdem a sessão. Usa-a como remendo temporário, enquanto tiras o estado para fora.' },
        { type: 'h', text: 'Como se configura' },
        {
          type: 'code', lang: 'text', caption: 'nginx (excerto)',
          code: `upstream loja {
    least_conn;                        # sem esta linha: round robin
    server 10.0.0.11:8080 weight=2;    # máquina com o dobro da capacidade
    server 10.0.0.12:8080;
    server 10.0.0.13:8080 max_fails=3 fail_timeout=10s;
    server 10.0.0.20:8080 backup;      # só se os outros falharem
}

server {
    listen 80;
    location / { proxy_pass http://loja; }
}

# Alternativas a least_conn:
#   random two least_conn;             melhor de dois
#   ip_hash;                           afinidade pelo IP do cliente
#   hash $request_uri consistent;      hashing consistente pelo URL`,
        },
        { type: 'h', text: 'Como escolher' },
        {
          type: 'steps', items: [
            { title: 'Começa por round robin', text: 'Servidores iguais e pedidos curtos: chega perfeitamente.' },
            { title: 'Durações muito diferentes?', text: 'Passa para "menos ligações". Para a maioria das APIs é a melhor escolha por omissão.' },
            { title: 'Muitos servidores e vários balanceadores?', text: 'Melhor de dois.' },
            { title: 'Máquinas de tamanhos diferentes?', text: 'Acrescenta pesos ao algoritmo que já usas.' },
            { title: 'O mesmo cliente tem de ir para o mesmo sítio?', text: 'Hashing consistente. Mas pergunta primeiro se tem mesmo de ser.' },
          ],
        },
      ],
    },
    {
      id: 'caso-real',
      title: 'Caso real: preparar uma loja para a Black Friday',
      blocks: [
        { type: 'p', text: 'Uma loja corre numa máquina: aplicação, base de dados e imagens, tudo junto. Aguenta 100 pedidos por segundo. A campanha deve trazer 800. Faltam seis semanas.' },
        {
          type: 'steps', items: [
            { title: 'Medir', text: 'Um teste de carga mostra que, aos 100 pedidos/s, a CPU está a 95 %. Metade do tempo vai para uma consulta sem índice, e um terço para servir imagens.' },
            { title: 'Corrigir o óbvio', text: 'Criar o índice e passar as imagens para uma CDN. Sem nenhum servidor novo, a capacidade sobe para 250 pedidos/s.' },
            { title: 'Separar a base de dados', text: 'Passa para uma máquina só dela, maior. É escalar na vertical a parte que tem estado.' },
            { title: 'Tirar o estado da aplicação', text: 'Sessões no Redis, ficheiros no armazenamento de objetos, e a tarefa de envio de emails passa para uma fila.' },
            { title: 'Escalar na horizontal', text: 'Um balanceador de camada 7, com "menos ligações", à frente de três instâncias em zonas diferentes.' },
            { title: 'Ligar o autoscaling', text: 'Mínimo 3, máximo 12, alvo de 60 %. O máximo respeita o limite de ligações da base de dados.' },
            { title: 'Antecipar', text: 'A hora da campanha é conhecida: um agendamento sobe o mínimo para 8, meia hora antes.' },
            { title: 'Ensaiar', text: 'Teste de carga a 1 000 pedidos/s e, a meio, desligar uma instância de propósito. Só depois disto se confia no sistema.' },
          ],
        },
        {
          type: 'code', lang: 'text', caption: 'antes e depois',
          code: `antes    clientes ─> [ aplicação + base de dados + imagens ]

depois   clientes ─┬─> CDN (imagens)
                   └─> camada 7 ─┬─> aplicação 1 ─┐
                                 ├─> aplicação 2 ─┼─> base de dados ─> réplica
                                 ├─> aplicação 3 ─┤   Redis (sessões, cache)
                                 └─> ... até 12  ─┘   fila ─> workers (emails)`,
        },
        { type: 'h', text: 'E quando nem assim chega' },
        { type: 'p', text: 'Um sistema bem desenhado também sabe **degradar-se**. Mais vale recusar depressa alguns pedidos do que responder tarde a todos:' },
        {
          type: 'list', items: [
            '**Recusar cedo** (*load shedding*): acima do limite, responde `503` com `Retry-After`, em vez de aceitar e deixar a fila crescer.',
            '**Desligar o acessório**: sem recomendações nem avaliações, a loja continua a vender.',
            '**Sala de espera**: uma página leve que deixa entrar os clientes ao ritmo que o sistema aguenta.',
            '**Repetir com calma**: clientes que repetem de imediato multiplicam a carga no pior momento. Espera crescente, com um pouco de acaso.',
          ],
        },
        { type: 'callout', tone: 'key', title: 'O resumo do módulo', text: 'Mede antes de escalar. Vertical primeiro, porque é simples; horizontal quando precisares de redundância ou de mais do que uma máquina dá. Tira o estado da aplicação. Autoscaling com mínimo, máximo e folga. Camada 4 para ligações, camada 7 para pedidos. E escolhe o algoritmo a pensar no dia em que um servidor ficar doente.' },
      ],
    },
  ],
  quiz: [
    { id: 'q1', prompt: 'Trocas o servidor por outro com o dobro da CPU e da memória. O que fizeste?', options: ['Escalaste na horizontal', 'Escalaste na vertical', 'Tornaste o sistema elástico', 'Balanceaste a carga'], answer: 1, explain: 'Uma máquina maior é escalar na vertical. Na horizontal acrescentarias mais máquinas, mantendo o tamanho.' },
    { id: 'q2', prompt: 'Depois de passares de uma para três instâncias, alguns utilizadores perdem a sessão ao acaso. Qual é a causa mais provável?', options: ['O load balancer é de camada 4', 'A base de dados precisa de mais memória', 'O autoscaler está a oscilar', 'As sessões estão guardadas na memória de cada instância'], answer: 3, explain: 'Cada instância só conhece as sessões que criou. A solução é guardá-las num sítio partilhado, como o Redis, ou usar um token assinado.' },
    { id: 'q3', prompt: 'Qual é a diferença entre escalabilidade e elasticidade?', options: ['Elasticidade é ajustar a capacidade à procura, para cima e para baixo, de forma automática', 'Escalabilidade é para bases de dados e elasticidade para aplicações', 'São sinónimos', 'Elasticidade é o nome da escalabilidade vertical'], answer: 0, explain: 'Um sistema escalável consegue crescer. Um elástico faz isso sozinho, e também encolhe quando a procura cai.' },
    { id: 'q4', prompt: 'Um serviço I/O bound está lento, com os pedidos a acumular, mas o autoscaler por CPU não faz nada. Porquê?', options: ['Porque o máximo de instâncias é demasiado alto', 'Porque a janela de estabilização está a bloquear a subida', 'Porque os pedidos estão à espera e a CPU continua baixa', 'Porque o autoscaling só funciona com camada 7'], answer: 2, explain: 'A métrica não reflete o problema. Escala por pedidos em curso ou por latência, e confirma que o gargalo não é a dependência de que todos esperam.' },
    { id: 'q5', prompt: 'Porque é que um autoscaler costuma reduzir devagar?', options: ['Porque desligar uma máquina é tecnicamente lento', 'Para não oscilar: uma quebra curta pode ser seguida de novo aumento', 'Porque as instâncias pagas têm de ser usadas até ao fim', 'Para dar tempo ao DNS'], answer: 1, explain: 'Ter capacidade a mais durante uns minutos custa pouco. Tê-la a menos quando o tráfego volta custa clientes.' },
    { id: 'q6', prompt: 'O que consegue fazer um balanceador de camada 7 que um de camada 4 não consegue?', options: ['Repartir ligações TCP', 'Retirar servidores que não respondem', 'Trabalhar com UDP', 'Enviar `/api` e `/imagens` para serviços diferentes'], answer: 3, explain: 'O caminho do URL só existe na camada da aplicação. Um balanceador de camada 4 vê endereços e portas, mas não o conteúdo do pedido.' },
    { id: 'q7', prompt: 'Passas um serviço gRPC de 2 para 10 *pods*, atrás de um balanceador de camada 4, e os novos ficam quase parados. Porquê?', options: ['O HTTP/2 mantém uma ligação longa, e a camada 4 só escolhe o destino quando a ligação abre', 'O gRPC não suporta mais do que 2 réplicas', 'Os *pods* novos têm peso zero por omissão', 'A camada 4 usa sempre hashing consistente'], answer: 0, explain: 'Todos os pedidos seguem pela ligação já aberta, para o mesmo *pod*. É preciso balancear por pedido: camada 7 ou balanceamento no cliente.' },
    { id: 'q8', prompt: 'Um de dez servidores iguais fica cinco vezes mais lento, mas continua a responder. Qual destes algoritmos lida pior com isso?', options: ['Menos ligações', 'Melhor de dois', 'Round robin', 'Menor tempo de resposta'], answer: 2, explain: 'O round robin continua a dar-lhe a sua parte, e a fila desse servidor não para de crescer. Os outros três têm em conta o estado dos servidores.' },
    { id: 'q9', prompt: 'Porque se usa hashing consistente, em vez de `hash % N`, numa cache distribuída?', options: ['Porque calcula o hash mais depressa', 'Porque, ao mudar o número de servidores, só uma pequena parte das chaves muda de sítio', 'Porque garante que cada servidor tem exatamente a mesma carga', 'Porque dispensa o load balancer'], answer: 1, explain: 'Com o resto da divisão, mudar N muda quase todas as contas, e a cache fica praticamente vazia de um momento para o outro.' },
    { id: 'q10', prompt: 'Tens 4 instâncias a 80 % de utilização. O que acontece se uma cair?', options: ['As outras 3 ficam a 80 %, porque o balanceador compensa', 'As outras 3 ficam a 90 %', 'Nada, enquanto houver verificações de saúde', 'As outras 3 teriam de trabalhar a 107 %, e podem cair também'], answer: 3, explain: '4 × 80 / 3 ≈ 107 %. Não há folga para perder uma instância. Com N+1, a carga tem de caber nas que sobram.' },
  ],
  exercises: [
    { id: 'e23-1', difficulty: 1, kind: 'input', title: 'A conta do autoscaler', statement: 'Tens 5 instâncias com uma utilização média de 90 %, e o alvo é 60 %. Pela fórmula do HPA, quantas instâncias passas a ter?', accept: ['8', '8 instancias', 'oito'], hint: 'atuais × métrica atual / métrica alvo, arredondado para cima.', solution: '5 × 90 / 60 = 7,5, arredondado para cima: 8 instâncias. Arredonda-se para cima porque é preferível ter um pouco de folga a mais do que capacidade a menos.' },
    { id: 'e23-2', difficulty: 1, kind: 'input', title: 'Perder uma instância', statement: 'Tens 6 instâncias a 50 % de utilização, com a carga bem repartida. Uma avaria. A que percentagem ficam as restantes?', accept: ['60', '60%', '60 %'], hint: 'O trabalho total não muda: 6 × 50.', solution: '6 × 50 / 5 = 60 %. O sistema aguenta bem a perda. Se caísse outra, seriam 6 × 50 / 4 = 75 %, ainda aceitável.' },
    { id: 'e23-3', difficulty: 2, kind: 'input', title: 'Ligações à base de dados', statement: 'Cada instância da aplicação abre um *pool* de 15 ligações. A base de dados aceita 200, e queres deixar 20 livres para administração e relatórios. Qual é o número máximo de instâncias que podes configurar no autoscaler?', accept: ['12', '12 instancias', 'doze'], hint: 'Quantas ligações sobram para a aplicação?', solution: '(200 − 20) / 15 = 12 instâncias. É este o teto a configurar, mesmo que o tráfego peça mais. Para ir além, reduz o *pool* de cada instância ou usa um gestor de ligações como o PgBouncer. Atenção aos deploys: durante uma atualização gradual podem existir instâncias antigas e novas ao mesmo tempo.' },
    { id: 'e23-4', difficulty: 2, kind: 'open', title: 'Camada 4 ou camada 7?', statement: 'Escolhe a camada para cada caso e justifica: (a) um domínio com site, API e painel de administração em serviços diferentes; (b) ligações a três réplicas de leitura do PostgreSQL; (c) um jogo multijogador por UDP; (d) enviar 5 % dos utilizadores para uma versão nova; (e) um serviço bancário em que o tráfego não pode ser decifrado antes de chegar à aplicação.', hint: 'Que informação precisa o balanceador de ler para decidir?', solution: '(a) Camada 7: a decisão depende do caminho ou do domínio, que só existem no HTTP.\n(b) Camada 4: o protocolo do PostgreSQL não é HTTP, e o que se reparte são ligações.\n(c) Camada 4: é UDP, e não há pedidos HTTP para ler. Convém que os pacotes do mesmo jogador vão sempre para o mesmo servidor, com um hash do endereço e da porta.\n(d) Camada 7: permite usar um cookie para que cada utilizador veja sempre a mesma versão. Com pesos na camada 4 só se repartem ligações, e o utilizador podia saltar entre versões.\n(e) Camada 4: passa os bytes cifrados sem os abrir, e o TLS termina na aplicação. Perde-se o encaminhamento por URL.' },
    { id: 'e23-5', difficulty: 2, kind: 'open', title: 'O que impede esta aplicação de escalar?', statement: 'Uma aplicação guarda: (a) o carrinho de compras numa variável global; (b) as fotografias em `/var/uploads`; (c) um limite de 100 pedidos por minuto por cliente, contado em memória; (d) um agendador interno que envia a newsletter às 9h. Vais passar de 1 para 4 instâncias. O que corre mal em cada ponto, e como corriges?', hint: 'Imagina que cada pedido do mesmo utilizador vai para uma instância diferente.', solution: '(a) O carrinho aparece e desaparece conforme a instância. Passa para o Redis ou para a base de dados, associado ao utilizador.\n(b) Cada fotografia só existe numa instância: 3 em cada 4 pedidos dão 404. Além disso, perdem-se quando a instância é desligada. Passa para armazenamento de objetos, de preferência com uma CDN.\n(c) Cada instância conta à parte, por isso o limite real passa a ser de até 400. Usa um contador partilhado no Redis, ou aplica o limite no balanceador.\n(d) A newsletter é enviada 4 vezes. Usa um agendador externo que crie uma única tarefa numa fila, e torna o envio idempotente, registando a quem já foi enviado.' },
    { id: 'e23-6', difficulty: 3, kind: 'code', title: 'Round robin com pesos', statement: 'Escreve em JavaScript uma função `criarBalanceador(servidores)` que recebe `[{ nome: "A", peso: 3 }, { nome: "B", peso: 1 }]` e devolve uma função que, a cada chamada, diz o nome do servidor a usar. Em cada 4 chamadas, A deve sair 3 vezes e B uma. Como evitavas enviar os 3 pedidos seguidos para o A?', hint: 'A versão simples repete o nome tantas vezes quanto o peso. Para intercalar, vai somando o peso de cada um e escolhe o que tiver mais.', solution: `function criarBalanceador(servidores) {
  const total = servidores.reduce((soma, s) => soma + s.peso, 0);
  const estado = servidores.map((s) => ({ ...s, atual: 0 }));

  return () => {
    for (const s of estado) s.atual += s.peso;            // todos ganham o seu peso
    const escolhido = estado.reduce((a, b) => (b.atual > a.atual ? b : a));
    escolhido.atual -= total;                             // quem sai paga o total
    return escolhido.nome;
  };
}

const proximo = criarBalanceador([{ nome: "A", peso: 3 }, { nome: "B", peso: 1 }]);
console.log(Array.from({ length: 8 }, proximo).join(" "));

// Saída: A A B A A A B A
// Em cada 4 chamadas há 3 A e 1 B, com o B intercalado.` },
    { id: 'e23-7', difficulty: 3, kind: 'open', title: 'Autópsia de uma campanha', statement: 'Às 20h começou uma campanha anunciada na televisão. O tráfego multiplicou por 10 em 30 segundos. O autoscaler (mínimo 2, máximo 50, CPU a 80 %, instâncias que demoram 4 minutos a arrancar) começou a criar instâncias. Às 20h05 havia 40, a base de dados começou a recusar ligações e o site ficou em baixo até às 21h. Explica o que aconteceu e propõe pelo menos cinco alterações.', hint: 'Há dois problemas distintos: um antes das 20h04 e outro depois.', solution: '**O que aconteceu**\n\n1. Entre as 20h00 e as 20h04, duas instâncias receberam 10 vezes mais tráfego. Com um alvo de 80 %, quase não havia folga, e as novas demoravam 4 minutos.\n2. Os clientes sem resposta recarregaram a página, o que aumentou ainda mais a carga.\n3. Quando as 40 instâncias ficaram prontas, abriram todas o seu *pool* de ligações e ultrapassaram o limite da base de dados.\n4. Sem base de dados, as verificações de saúde falharam, as instâncias foram reiniciadas e voltaram a abrir ligações: um ciclo que se alimentou sozinho durante uma hora.\n\n**O que mudar**\n\n1. A hora era conhecida: subir o mínimo com um agendamento, por exemplo às 19h30.\n2. Baixar o alvo para cerca de 60 %, para haver folga durante o arranque.\n3. Reduzir o tempo de arranque: imagens mais pequenas, menos trabalho inicial.\n4. Calcular o máximo a partir das ligações da base de dados, ou pôr um gestor de ligações pelo meio.\n5. Servir as páginas mais vistas a partir de uma cache ou CDN, para que nem cheguem à aplicação.\n6. Recusar cedo o excesso, com 503 e `Retry-After`, ou usar uma sala de espera.\n7. Tirar a base de dados da verificação de saúde que reinicia as instâncias.\n8. Fazer um teste de carga com este cenário antes da próxima campanha.' },
  ],
  references: [
    'Kleppmann, M. (2017). *Designing Data-Intensive Applications*. O\'Reilly Media.',
    'Beyer, B., Jones, C., Petoff, J., & Murphy, N. R. (Eds.). (2016). *Site Reliability Engineering: How Google Runs Production Systems*. O\'Reilly Media. Capítulos 19 e 20 (balanceamento) gratuitos em [sre.google](https://sre.google/sre-book/load-balancing-datacenter/)',
    'Nygard, M. T. (2018). *Release It! Design and Deploy Production-Ready Software* (2.ª ed.). Pragmatic Bookshelf.',
    'Mell, P., & Grance, T. (2011). *The NIST Definition of Cloud Computing* (NIST SP 800-145). NIST. [doi:10.6028/NIST.SP.800-145](https://doi.org/10.6028/NIST.SP.800-145)',
    'Karger, D., Lehman, E., Leighton, T., Panigrahy, R., Levine, M., & Lewin, D. (1997). Consistent hashing and random trees. In *Proceedings of STOC \'97* (pp. 654–663). [doi:10.1145/258533.258660](https://doi.org/10.1145/258533.258660)',
    'Mitzenmacher, M. (2001). The power of two choices in randomized load balancing. *IEEE Transactions on Parallel and Distributed Systems*, 12(10), 1094–1104. [doi:10.1109/71.963420](https://doi.org/10.1109/71.963420)',
    'Dean, J., & Barroso, L. A. (2013). The tail at scale. *Communications of the ACM*, 56(2), 74–80. [doi:10.1145/2408776.2408794](https://doi.org/10.1145/2408776.2408794)',
    'Eisenbud, D. E., et al. (2016). Maglev: A fast and reliable software network load balancer. In *13th USENIX Symposium on Networked Systems Design and Implementation (NSDI 16)*. [usenix.org](https://www.usenix.org/conference/nsdi16/technical-sessions/presentation/eisenbud)',
    'The Kubernetes Authors. *Horizontal Pod Autoscaling*. [kubernetes.io](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/)',
    'NGINX. *Using nginx as HTTP load balancer* e *Module ngx_http_upstream_module*. [nginx.org](https://nginx.org/en/docs/http/load_balancing.html)',
    'HAProxy Technologies. *HAProxy 3.0 Configuration Manual* (secção `balance`). [docs.haproxy.org](https://docs.haproxy.org/3.0/configuration.html)',
    'Amazon Web Services. *What is Elastic Load Balancing?* [docs.aws.amazon.com](https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/what-is-load-balancing.html)',
    'The Kubernetes Authors. (2018). *gRPC Load Balancing on Kubernetes without Tears*. [kubernetes.io](https://kubernetes.io/blog/2018/11/07/grpc-load-balancing-on-kubernetes-without-tears/)',
    'Wiggins, A. *The Twelve-Factor App*. [12factor.net](https://12factor.net/)',
  ],
};
