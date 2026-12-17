import type { Module } from '../types';

// As saídas mostradas foram obtidas a correr os exemplos num portátil com 8 núcleos
// físicos (16 lógicos), Java 25, Node 24 e Python 3.13. Ao alterar um exemplo, corre-o outra vez.
export const m21: Module = {
  id: 'concorrencia',
  number: 21,
  title: 'Processadores, concorrência e paralelismo',
  subtitle: 'Do pipeline da CPU ao async/await: porque é que um programa espera, e o que fazer enquanto espera',
  icon: '🧵',
  minutes: 120,
  goals: [
    'Explicar como um processador moderno executa instruções e porque a memória manda no desempenho',
    'Distinguir concorrência de paralelismo com exemplos concretos',
    'Descrever o que acontece num context switch e quanto custa',
    'Escrever e ler código síncrono e assíncrono sem confundir a ordem de execução',
    'Reconhecer uma operação bloqueante e saber o que ela prende',
    'Classificar uma tarefa como CPU bound ou I/O bound e escolher a solução certa para cada caso',
  ],
  sections: [
    {
      id: 'dentro-do-processador',
      title: 'Como os processadores funcionam',
      blocks: [
        { type: 'p', text: 'No módulo *Como funciona um computador* viste o ciclo **busca → descodificação → execução**. Aqui vamos olhar para ele com mais detalhe, porque tudo o resto deste módulo — threads, trocas de contexto, código assíncrono — é consequência do que o processador consegue e não consegue fazer.' },
        {
          type: 'terms', items: [
            { term: 'Núcleo (core)', def: 'Uma unidade que executa instruções de forma independente. Um processador de 8 núcleos tem 8 "cozinheiros" a trabalhar.' },
            { term: 'Registos', def: 'As variáveis internas do núcleo: poucas dezenas, acessíveis em menos de um nanossegundo. Todo o cálculo acontece aqui.' },
            { term: 'Contador de programa (PC)', def: 'O registo que guarda o endereço da próxima instrução. É o "dedo na receita".' },
            { term: 'Stack pointer (SP)', def: 'O registo que aponta para o topo da pilha de chamadas de função.' },
            { term: 'ULA', def: 'O circuito que soma, subtrai e compara.' },
            { term: 'Relógio (clock)', def: 'O sinal que marca o ritmo. A 3 GHz há 3 mil milhões de ciclos por segundo: cada ciclo dura cerca de 0,33 ns.' },
          ],
        },
        { type: 'widget', id: 'cpu-cycle' },
        { type: 'h', text: 'Uma linha de código não é uma instrução' },
        { type: 'p', text: 'O processador não conhece a tua linguagem. Uma linha tão simples como `contador++` transforma-se, em geral, em três passos:' },
        {
          type: 'code', lang: 'text', caption: 'contador++ visto pela CPU (simplificado)',
          code: `CARREGA  R1, [contador]    ; 1. copia o valor da memória para um registo
SOMA     R1, 1             ; 2. soma 1 dentro do registo
GUARDA   [contador], R1    ; 3. escreve o resultado na memória`,
        },
        { type: 'callout', tone: 'key', title: 'Guarda esta imagem', text: 'Entre o passo 1 e o passo 3 pode acontecer **qualquer coisa**: outra thread pode ler ou alterar o mesmo contador. Quase todos os bugs de concorrência nascem nesse intervalo. Voltamos a ele na secção das condições de corrida.' },
        { type: 'h', text: 'O estado de uma execução cabe em poucos bytes' },
        { type: 'p', text: 'Se fotografares os registos de um núcleo — o PC, o SP e os valores de trabalho — tens tudo o que é preciso para parar um programa a meio e continuá-lo mais tarde, como se nada tivesse acontecido. Essa fotografia chama-se **contexto**, e é o que torna possível ter centenas de programas abertos com apenas 8 núcleos.' },
      ],
    },
    {
      id: 'processador-moderno',
      title: 'Porque é que os processadores são rápidos',
      blocks: [
        { type: 'p', text: 'Executar uma instrução de cada vez, do princípio ao fim, seria um enorme desperdício. Os processadores modernos usam quatro truques para fazer mais trabalho por ciclo.' },
        {
          type: 'steps', items: [
            { title: 'Pipeline: linha de montagem', text: 'Enquanto uma instrução é executada, a seguinte já está a ser descodificada e a outra a ser lida. É como uma lavandaria: não esperas que a primeira carga seque para pôr a segunda a lavar.' },
            { title: 'Execução superescalar', text: 'Cada núcleo tem várias unidades de cálculo e consegue concluir várias instruções independentes no mesmo ciclo.' },
            { title: 'Execução fora de ordem', text: 'Se uma instrução está à espera da memória, o núcleo adianta outras que não dependam dela. O resultado final é o mesmo que pela ordem original.' },
            { title: 'Previsão de saltos', text: 'Num `if`, o processador adivinha o ramo e começa já a executá-lo. Se acertar, não perdeu tempo; se falhar, deita fora o trabalho e perde umas 10 a 20 vezes a duração de um ciclo.' },
          ],
        },
        {
          type: 'code', lang: 'text', caption: 'pipeline de 4 fases: 4 instruções em 7 ciclos, em vez de 16',
          code: `ciclo        1      2      3      4      5      6      7
instrução 1  busca  desc.  exec.  escr.
instrução 2         busca  desc.  exec.  escr.
instrução 3                busca  desc.  exec.  escr.
instrução 4                       busca  desc.  exec.  escr.`,
        },
        { type: 'h', text: 'O verdadeiro travão é a memória' },
        { type: 'p', text: 'O processador calcula muito mais depressa do que a RAM lhe entrega dados. Para perceber a escala, imagina que **1 nanossegundo durava 1 segundo**:' },
        {
          type: 'table',
          head: ['Operação', 'Tempo real (ordem de grandeza)', 'Se 1 ns fosse 1 segundo'],
          rows: [
            ['Ler da cache L1', '1 ns', '1 segundo'],
            ['Ler da cache L2', '4 ns', '4 segundos'],
            ['Ler da cache L3', '20–40 ns', 'meio minuto'],
            ['Ler da RAM', '100 ns', 'quase 2 minutos'],
            ['Ler de um SSD', '100 µs', 'pouco mais de 1 dia'],
            ['Ida e volta na rede do mesmo centro de dados', '500 µs', '6 dias'],
            ['Ler de um disco mecânico', '10 ms', '4 meses'],
            ['Pedido a um servidor noutro continente', '100 ms', '3 anos'],
          ],
          caption: 'Valores típicos, arredondados; variam com o hardware. Repara no salto entre a RAM e tudo o que está fora da máquina.',
        },
        { type: 'callout', tone: 'key', text: 'Uma consulta à base de dados custa ao processador o equivalente a **dias** de espera. Se a thread ficar parada a olhar, é tempo deitado fora. A programação assíncrona, as threads e as trocas de contexto existem para aproveitar esse tempo.' },
        { type: 'h', text: 'Exemplo prático: a mesma soma, dezenas de vezes mais lenta' },
        { type: 'p', text: 'Quando pedes um valor à RAM, o processador traz também os vizinhos (uma **linha de cache**, tipicamente 64 bytes). Se a seguir precisares do vizinho, já lá está. Este programa soma a mesma matriz de duas formas:' },
        {
          type: 'code', lang: 'java', caption: 'Matriz.java',
          code: `void main() {
    int n = 8_000;
    int[][] m = new int[n][n];

    for (int volta = 1; volta <= 3; volta++) {
        long soma = 0;
        long t = System.nanoTime();
        for (int l = 0; l < n; l++)
            for (int c = 0; c < n; c++) soma += m[l][c];   // vizinhos na memória
        long linhas = (System.nanoTime() - t) / 1_000_000;

        t = System.nanoTime();
        for (int c = 0; c < n; c++)
            for (int l = 0; l < n; l++) soma += m[l][c];   // salta de linha em linha
        long colunas = (System.nanoTime() - t) / 1_000_000;

        IO.println("por linhas: " + linhas + " ms | por colunas: " + colunas + " ms | soma " + soma);
    }
}`,
        },
        {
          type: 'code', lang: 'text', caption: 'saída num portátil com 8 núcleos',
          code: `por linhas: 50 ms | por colunas: 944 ms | soma 0
por linhas: 42 ms | por colunas: 938 ms | soma 0
por linhas: 20 ms | por colunas: 952 ms | soma 0`,
        },
        { type: 'p', text: 'As mesmas 64 milhões de somas, o mesmo O(n²), e uma versão demora cerca de 19 a 48 vezes mais. A diferença está sobretudo em aproveitar ou desperdiçar a cache. É por isso que bases de dados analíticas guardam os dados por coluna e motores de jogos organizam os objetos em vetores contíguos.' },
      ],
    },
    {
      id: 'nucleos-processos-threads',
      title: 'Núcleos, processos e threads',
      blocks: [
        { type: 'p', text: 'Até meados dos anos 2000, os programas ficavam mais rápidos todos os anos sem ninguém lhes tocar: a frequência dos processadores não parava de subir. Depois o calor tornou-se incomportável, e os fabricantes passaram a oferecer **mais núcleos** em vez de núcleos muito mais rápidos. A consequência é direta: um programa que usa uma só thread aproveita **um** núcleo, mesmo que a máquina tenha 16.' },
        {
          type: 'terms', items: [
            { term: 'Núcleo físico', def: 'Hardware real, com os seus registos e unidades de cálculo.' },
            { term: 'Núcleo lógico (SMT / Hyper-Threading)', def: 'Um núcleo físico que se apresenta como dois, para aproveitar unidades que estariam paradas. Rende mais, mas longe do dobro.' },
            { term: 'Núcleos P e E', def: 'Muitos processadores recentes misturam núcleos de desempenho (*performance*) com núcleos económicos (*efficiency*), que gastam menos bateria.' },
            { term: 'GPU', def: 'Milhares de unidades simples que aplicam a mesma operação a muitos dados. Ideal para gráficos e redes neuronais; péssima para lógica cheia de `if`.' },
          ],
        },
        { type: 'h', text: 'Processo e thread' },
        {
          type: 'table',
          head: ['', 'Processo', 'Thread (do sistema operativo)', 'Tarefa assíncrona / virtual thread'],
          rows: [
            ['O que é', 'Um programa em execução', 'Uma linha de execução dentro do processo', 'Uma linha de execução gerida pela linguagem'],
            ['Memória', 'Própria e isolada', 'Partilhada com as outras threads do processo', 'Partilhada'],
            ['Custo de criar', 'Alto (milissegundos)', 'Médio (dezenas de microssegundos ou mais)', 'Muito baixo'],
            ['Quantos são razoáveis', 'Dezenas', 'Centenas a poucos milhares', 'Centenas de milhares'],
            ['Se um rebenta', 'Os outros sobrevivem', 'Um erro grave pode derrubar o processo todo', 'Depende de como o erro é tratado'],
            ['Quem decide quando corre', 'O sistema operativo', 'O sistema operativo', 'A linguagem (*event loop* ou *runtime*)'],
          ],
        },
        { type: 'p', text: 'Uma analogia: o **processo** é uma casa, com as suas paredes e a sua despensa. As **threads** são as pessoas que lá vivem: partilham a cozinha, o que é prático, mas têm de combinar quem usa o fogão.' },
        {
          type: 'list', items: [
            '**Browser**: usa vários processos e isola os sites uns dos outros. Se uma página bloqueia ou é atacada, as restantes continuam protegidas. Paga-se em memória.',
            '**PostgreSQL**: cria um processo por ligação. É uma das razões para não lhe abrires milhares de ligações e usares um *pool*.',
            '**Servidor Java clássico (Tomcat)**: um processo com um conjunto de threads, por omissão até 200, cada uma a tratar um pedido.',
            '**Node.js**: um processo que executa o teu JavaScript numa única thread, com um event loop.',
          ],
        },
        {
          type: 'code', lang: 'bash', caption: 'ver isto na tua máquina',
          code: `nproc                     # Linux: número de núcleos lógicos
sysctl -n hw.ncpu         # macOS: o mesmo
ps -eLf | wc -l           # Linux: quantas threads existem agora (mais uma linha de cabeçalho)
top                       # quem está a usar a CPU`,
        },
        { type: 'p', text: 'Experimenta: vais encontrar centenas ou milhares de threads e apenas uma dúzia de núcleos. A maioria está a dormir, à espera de alguma coisa. Para as restantes, é preciso dividir o tempo.' },
      ],
    },
    {
      id: 'concorrencia-paralelismo',
      title: 'Concorrência e paralelismo',
      blocks: [
        { type: 'p', text: 'São as duas palavras mais trocadas desta área, e a diferença é simples.' },
        {
          type: 'table',
          head: ['Concorrência: lidar com várias coisas', 'Paralelismo: fazer várias coisas'],
          rows: [
            ['Várias tarefas **em curso** no mesmo período', 'Várias tarefas a **executar no mesmo instante**'],
            ['É uma forma de **organizar** o programa', 'É uma forma de **acelerar** o trabalho'],
            ['Funciona com um só núcleo, alternando', 'Exige vários núcleos (ou máquinas)'],
            ['Um cozinheiro: põe a massa a cozer e, enquanto espera, corta os legumes', 'Quatro cozinheiros, cada um a cortar legumes ao mesmo tempo'],
            ['Ganha quando há **esperas** para aproveitar', 'Ganha quando há **cálculo** para dividir'],
          ],
        },
        {
          type: 'code', lang: 'text', caption: 'duas tarefas, A e B, ao longo do tempo',
          code: `sequencial (1 núcleo)     núcleo 1  AAAAAAAABBBBBBBB

concorrente (1 núcleo)    núcleo 1  AAABBBAAABBBAABB    alternam; parece simultâneo

paralelo (2 núcleos)      núcleo 1  AAAAAAAA
                          núcleo 2  BBBBBBBB            mesmo instante; metade do tempo`,
        },
        { type: 'callout', tone: 'info', title: 'Repara', text: 'Na versão concorrente com um núcleo, o trabalho total demora o mesmo. Alternar não acelera cálculo. O que ganhas é que B não fica à espera que A acabe — e, se A estiver parada à espera da rede, B usa esse tempo.' },
        { type: 'h', text: 'As quatro combinações, no mundo real' },
        {
          type: 'table',
          head: ['', 'Sem paralelismo', 'Com paralelismo'],
          rows: [
            ['**Sem concorrência**', 'Um script que processa um ficheiro linha a linha', 'Uma operação matemática sobre uma matriz, dividida pela GPU'],
            ['**Com concorrência**', 'Um servidor Node.js com milhares de ligações numa thread', 'Um servidor Java ou Go a atender pedidos em todos os núcleos'],
          ],
        },
        { type: 'h', text: 'Lei de Amdahl: porque 16 núcleos não dão 16 vezes mais' },
        { type: 'p', text: 'Quase todo o trabalho tem uma parte que não se consegue dividir: ler o ficheiro de entrada, juntar resultados, escrever no fim. Essa parte limita o ganho total. Se `p` for a fração que se pode paralelizar e `n` o número de núcleos:' },
        { type: 'code', lang: 'text', caption: 'lei de Amdahl', code: `aceleração = 1 / ((1 - p) + p / n)` },
        {
          type: 'table',
          head: ['Parte paralelizável', '8 núcleos', '16 núcleos', 'Núcleos infinitos'],
          rows: [
            ['50 %', '1,8×', '1,9×', '2×'],
            ['90 %', '4,7×', '6,4×', '10×'],
            ['95 %', '5,9×', '9,1×', '20×'],
          ],
        },
        { type: 'p', text: '**Exemplo real.** Uma exportação de vídeo demora 100 minutos: 90 a codificar (divisível) e 10 a ler e a montar o ficheiro (não divisível). Com 8 núcleos passa a 10 + 90/8 ≈ 21 minutos. A partir daqui, comprar mais núcleos rende cada vez menos: os 10 minutos continuam lá. O melhor investimento passa a ser a parte sequencial.' },
      ],
    },
    {
      id: 'condicoes-de-corrida',
      title: 'O preço da concorrência: corridas e deadlocks',
      blocks: [
        { type: 'p', text: 'Assim que duas tarefas mexem no mesmo dado, a ordem em que o fazem passa a importar — e tu não a controlas. Quando o resultado depende dessa ordem, tens uma **condição de corrida** (*race condition*).' },
        { type: 'h', text: 'Exemplo 1: somas que desaparecem' },
        {
          type: 'code', lang: 'java', caption: 'Contador.java: duas threads, um milhão de incrementos cada',
          code: `import java.util.concurrent.atomic.AtomicInteger;

int simples = 0;
AtomicInteger atomico = new AtomicInteger();

void main() throws InterruptedException {
    Runnable tarefa = () -> {
        for (int i = 0; i < 1_000_000; i++) {
            simples++;                  // ler, somar, escrever: três passos
            atomico.incrementAndGet();  // um passo indivisível
        }
    };
    Thread a = new Thread(tarefa), b = new Thread(tarefa);
    a.start(); b.start();
    a.join();  b.join();
    IO.println("simples: " + simples + " | atómico: " + atomico.get());
}`,
        },
        {
          type: 'code', lang: 'text', caption: 'duas execuções seguidas do mesmo programa',
          code: `simples: 1064474 | atómico: 2000000
simples: 1131004 | atómico: 2000000`,
        },
        { type: 'p', text: 'O resultado certo é 2 000 000. O contador simples perdeu quase metade e deu **um valor diferente de cada vez**. É a história dos três passos da primeira secção: ambas leem 41, ambas somam 1, ambas escrevem 42 — e um incremento desaparece.' },
        { type: 'h', text: 'Exemplo 2: vender o mesmo artigo duas vezes' },
        { type: 'p', text: 'Muita gente acredita que em JavaScript isto não acontece, por haver uma só thread. Acontece: basta um `await` entre a leitura e a escrita.' },
        {
          type: 'code', lang: 'js', caption: 'versão com erro',
          code: `const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
let stock = 1;

async function comprar(cliente) {
  const lido = stock;              // 1. lê
  if (lido < 1) return console.log(cliente, "-> esgotado");
  await esperar(50);               // 2. paga (entretanto, outros correm)
  stock = lido - 1;                // 3. escreve com base num valor antigo
  console.log(cliente, "-> comprou");
}

async function main() {
  await Promise.all([comprar("Ana"), comprar("Rui")]);
  console.log("stock final:", stock);
}
main();`,
        },
        {
          type: 'code', lang: 'text', caption: 'saída: um artigo, duas vendas',
          code: `Ana -> comprou
Rui -> comprou
stock final: 0`,
        },
        { type: 'p', text: 'A correção é **verificar e reservar no mesmo passo**, sem nenhum `await` pelo meio, e devolver a reserva se o pagamento falhar:' },
        {
          type: 'code', lang: 'js', caption: 'versão corrigida',
          code: `async function comprar(cliente) {
  if (stock < 1) return console.log(cliente, "-> esgotado");
  stock--;                         // verifica e reserva sem nenhum await pelo meio
  try {
    await esperar(50);             // paga
    console.log(cliente, "-> comprou");
  } catch {
    stock++;                       // pagamento falhou: devolve a reserva
  }
}`,
        },
        {
          type: 'code', lang: 'text', caption: 'saída',
          code: `Rui -> esgotado
Ana -> comprou
stock final: 0`,
        },
        { type: 'callout', tone: 'warn', title: 'Em produção, o stock vive na base de dados', text: 'Com dois servidores, uma variável em memória já não protege nada. O mesmo princípio aplica-se em SQL: `UPDATE artigos SET stock = stock - 1 WHERE id = 7 AND stock > 0` verifica e reserva numa só instrução. Se não alterou nenhuma linha, está esgotado. O módulo *Transações, ACID e níveis de isolamento* aprofunda este assunto.' },
        { type: 'h', text: 'As ferramentas para te protegeres' },
        {
          type: 'table',
          head: ['Ferramenta', 'O que faz', 'Quando usar'],
          rows: [
            ['**Não partilhar**', 'Cada tarefa trabalha nos seus dados; juntam-se os resultados no fim', 'Sempre que der. É a opção mais segura'],
            ['**Dados imutáveis**', 'O que nunca muda pode ser lido por todos', 'Configurações, mensagens, *records*'],
            ['**Operações atómicas**', 'Ler, alterar e escrever num só passo indivisível', 'Contadores, indicadores simples'],
            ['**Lock / mutex**', 'Só uma tarefa de cada vez entra na zona crítica', 'Quando várias alterações têm de acontecer juntas'],
            ['**Filas**', 'Quem produz coloca, quem consome retira; não mexem no mesmo dado', 'Distribuir trabalho por *workers*'],
          ],
        },
        { type: 'h', text: 'Deadlock: cada um à espera do outro' },
        { type: 'p', text: 'Os locks trazem o seu próprio problema. Uma transferência de A para B tranca a conta A e depois a B. Ao mesmo tempo, outra de B para A tranca a B e depois a A. Cada uma segura o que a outra precisa, e nenhuma avança.' },
        {
          type: 'code', lang: 'python', caption: 'deadlock.py',
          code: `import threading, time

conta_a, conta_b = threading.Lock(), threading.Lock()

def transferir(origem, destino, nome):
    with origem:
        time.sleep(0.1)                       # dá tempo à outra thread
        if destino.acquire(timeout=1):        # sem timeout, ficava aqui para sempre
            destino.release()
            print(nome, "concluída")
        else:
            print(nome, "desistiu: o outro lock nunca ficou livre")

t1 = threading.Thread(target=transferir, args=(conta_a, conta_b, "A para B"))
t2 = threading.Thread(target=transferir, args=(conta_b, conta_a, "B para A"))
t1.start(); t2.start()
t1.join(); t2.join()`,
        },
        { type: 'code', lang: 'text', caption: 'saída (a vítima varia de execução para execução)', code: `A para B desistiu: o outro lock nunca ficou livre
B para A concluída` },
        { type: 'callout', tone: 'tip', title: 'A regra que evita este deadlock', text: 'Tranca **sempre pela mesma ordem** — por exemplo, primeiro a conta com o número mais baixo, seja qual for o sentido da transferência. Se todos seguirem a mesma ordem, nunca se forma um círculo. E mantém os locks pelo menor tempo possível: nunca faças um pedido de rede com um lock na mão.' },
      ],
    },
    {
      id: 'context-switching',
      title: 'Context switching',
      blocks: [
        { type: 'p', text: 'Tens 8 núcleos e centenas de threads. O **escalonador** (*scheduler*) do sistema operativo dá a cada uma uma fatia de tempo, na ordem dos milissegundos, e troca. Essa troca chama-se **context switch**, ou troca de contexto.' },
        {
          type: 'steps', items: [
            { title: 'Algo interrompe a thread A', text: 'Acabou a fatia de tempo, pediu dados ao disco, ou chegou uma tarefa mais prioritária. O controlo passa para o núcleo do sistema operativo (*kernel*).' },
            { title: 'Guarda o contexto de A', text: 'Os registos, incluindo o PC e o stack pointer, são copiados para a memória.' },
            { title: 'Escolhe a próxima', text: 'O escalonador decide quem corre a seguir, segundo prioridades e justiça.' },
            { title: 'Carrega o contexto de B', text: 'Repõe os registos de B. Se B pertencer a outro processo, muda também o mapa de memória.' },
            { title: 'B continua', text: 'Exatamente na instrução onde tinha parado, sem saber que esteve parada.' },
          ],
        },
        {
          type: 'code', lang: 'text', caption: 'um núcleo, duas threads',
          code: `thread A  ████████░░░░░░░░░░░░░░░░████████
thread B  ░░░░░░░░░░░░████████░░░░░░░░░░░░
kernel    ░░░░░░░░▓▓▓▓░░░░░░░░▓▓▓▓░░░░░░░░
                  ↑           ↑
                  guarda A,   guarda B,
                  carrega B   carrega A

▓ = trabalho que não serve nenhum dos programas (largura exagerada para se ver)`,
        },
        { type: 'h', text: 'Voluntária ou involuntária' },
        {
          type: 'table',
          head: ['Tipo', 'O que aconteceu', 'O que te diz'],
          rows: [
            ['**Voluntária**', 'A thread pediu algo que demora (rede, disco, lock, `sleep`) e cedeu o núcleo', 'O programa passa o tempo à espera: perfil I/O bound'],
            ['**Involuntária**', 'A fatia de tempo acabou e o sistema tirou-lhe o núcleo', 'Há mais threads com vontade de calcular do que núcleos: perfil CPU bound'],
          ],
        },
        { type: 'h', text: 'Quanto custa' },
        {
          type: 'list', items: [
            '**Custo direto**: guardar e repor registos, escolher a próxima. Na ordem de **1 a poucos microssegundos**, ou seja, milhares de ciclos em que nada de útil avança.',
            '**Custo indireto**, muitas vezes maior: a cache está cheia com os dados de A. B começa a frio e vai buscar tudo à RAM — as tais leituras 100 vezes mais lentas.',
            '**Entre threads do mesmo processo** é mais barato do que entre processos, porque o mapa de memória se mantém.',
            '**Entre tarefas assíncronas ou virtual threads** é muito mais barato ainda: a troca é feita pela própria linguagem, sem passar pelo escalonador do sistema operativo.',
          ],
        },
        { type: 'p', text: 'Faz as contas: a 5 µs por troca, 1 000 trocas por segundo gastam 0,5 % de um núcleo e ninguém dá por isso. Já 100 000 por segundo gastam 500 ms em cada segundo — **metade de um núcleo** só em trocas.' },
        { type: 'h', text: 'Exemplo prático: contar as trocas do teu programa' },
        {
          type: 'code', lang: 'python', caption: 'trocas.py (Linux e macOS)',
          code: `import resource, time

def trocas():
    r = resource.getrusage(resource.RUSAGE_SELF)
    return r.ru_nvcsw, r.ru_nivcsw      # voluntárias, involuntárias

def medir(nome, tarefa):
    v0, i0 = trocas()
    tarefa()
    v1, i1 = trocas()
    print(f"{nome}: {v1 - v0} voluntárias, {i1 - i0} involuntárias")

def calcular():
    sum(i * i for i in range(20_000_000))

def esperar():
    for _ in range(1000):
        time.sleep(0.001)

medir("calcular", calcular)
medir("esperar", esperar)`,
        },
        { type: 'p', text: 'Num Mac, `esperar` registou 1002 trocas para 1000 chamadas a `sleep`: praticamente **uma por espera**. O `calcular`, que correu durante mais tempo, registou 195. Nesse teste, o macOS contou todas como involuntárias; para veres a separação entre os dois tipos, corre-o em Linux.' },
        {
          type: 'code', lang: 'bash', caption: 'investigar num servidor Linux',
          code: `vmstat 1                              # coluna "cs": trocas por segundo em toda a máquina
pidstat -w 1                          # por processo: cswch/s (voluntárias) e nvcswch/s (involuntárias)
grep ctxt /proc/1234/status           # totais do processo com o PID 1234`,
        },
        { type: 'h', text: 'Onde isto te afeta no trabalho' },
        {
          type: 'list', items: [
            '**"O servidor está lento, vamos pôr 2 000 threads."** Se o trabalho for cálculo, 2 000 threads em 8 núcleos só acrescentam trocas e caches frias. Fica mais lento.',
            '**Uma thread por ligação.** Com 10 000 clientes, são 10 000 threads a ocupar memória e a disputar o escalonador. Foi este problema (conhecido por *C10k*) que popularizou servidores com event loop, como o nginx.',
            '**Contentores com limite de CPU.** Se o programa vê 64 núcleos na máquina mas só pode usar 2, e cria um conjunto de 64 threads, passa o tempo a trocar e a ser travado. Confirma sempre quantos núcleos o teu *runtime* julga ter.',
          ],
        },
        { type: 'callout', tone: 'info', title: 'O teu cérebro também troca de contexto', text: 'Programar, responder a uma mensagem e voltar ao código obriga-te a reconstruir o que tinhas na cabeça. O custo direto são segundos; o indireto, voltar à concentração, é muito maior. É a mesma ideia da cache fria.' },
      ],
    },
    {
      id: 'sincrono-assincrono',
      title: 'Programação síncrona e assíncrona',
      blocks: [
        { type: 'p', text: 'A pergunta aqui é: **depois de pedir uma coisa, esperas pelo resultado antes de passar à linha seguinte?**' },
        {
          type: 'table',
          head: ['Síncrono: como um telefonema', 'Assíncrono: como uma mensagem'],
          rows: [
            ['Pedes e ficas em linha até teres a resposta', 'Pedes, continuas a tua vida, e a resposta chega depois'],
            ['O código corre pela ordem em que se lê', 'A ordem de conclusão pode não ser a ordem do código'],
            ['Fácil de escrever, seguir e depurar', 'Exige cuidado com erros e dados partilhados'],
            ['O tempo total é a **soma** de todas as esperas', 'Esperas simultâneas: o total aproxima-se da **mais longa**'],
          ],
        },
        { type: 'h', text: 'Exemplo prático: carregar a página de um cliente' },
        { type: 'p', text: 'A página precisa do perfil, das encomendas e das sugestões. Nenhum dos pedidos depende dos outros.' },
        {
          type: 'code', lang: 'js', caption: 'um a um ou todos em simultâneo',
          code: `// Simula três pedidos HTTP que demoram 300, 500 e 400 ms
const pedir = (nome, ms) => new Promise((ok) => setTimeout(() => ok(nome), ms));

async function main() {
  let t = Date.now();
  await pedir("perfil", 300);
  await pedir("encomendas", 500);
  await pedir("sugestões", 400);
  console.log("um a um:", Date.now() - t, "ms");

  t = Date.now();
  await Promise.all([
    pedir("perfil", 300),
    pedir("encomendas", 500),
    pedir("sugestões", 400),
  ]);
  console.log("em simultâneo:", Date.now() - t, "ms");
}
main();`,
        },
        { type: 'code', lang: 'text', caption: 'saída', code: `um a um: 1203 ms
em simultâneo: 501 ms` },
        { type: 'callout', tone: 'trap', title: 'async não quer dizer simultâneo', text: 'A primeira versão usa `await` em todo o lado e é tão lenta como código síncrono, porque só faz o segundo pedido depois de o primeiro acabar. Vários `await` seguidos sobre pedidos independentes são um dos problemas de desempenho mais comuns em aplicações web. Se um pedido precisa do resultado do anterior, aí sim, têm de ser seguidos.' },
        { type: 'h', text: 'O event loop: como uma só thread dá conta de tudo' },
        { type: 'p', text: 'Em JavaScript, e no `asyncio` do Python, uma única thread corre um ciclo: tira uma tarefa pronta da fila, executa-a até ao fim ou até um `await`, e passa à próxima. Enquanto uma tarefa espera pela rede, quem vigia a ligação é o sistema operativo, sem ocupar a thread.' },
        {
          type: 'code', lang: 'js', caption: 'por que ordem aparecem as linhas?',
          code: `console.log("1. início");
setTimeout(() => console.log("2. temporizador"), 0);
Promise.resolve().then(() => console.log("3. promessa"));
console.log("4. fim");`,
        },
        { type: 'code', lang: 'text', caption: 'saída', code: `1. início
4. fim
3. promessa
2. temporizador` },
        {
          type: 'list', ordered: true, items: [
            'Primeiro corre **todo o código síncrono**, até ao fim.',
            'Depois, as **microtarefas**: os `.then` e o que vem a seguir a um `await`.',
            'Só então os **temporizadores** e os restantes eventos. Um `setTimeout` de 0 ms significa "assim que puderes", e não "já".',
          ],
        },
        { type: 'h', text: 'A evolução da sintaxe' },
        {
          type: 'code', lang: 'js', caption: 'o mesmo fluxo em três estilos (excerto)',
          code: `// 1. Callbacks: cada passo entra mais um nível para dentro
lerCliente(id, (erro, cliente) => {
  if (erro) return tratar(erro);
  lerEncomendas(cliente, (erro, encomendas) => {
    if (erro) return tratar(erro);
    mostrar(encomendas);
  });
});

// 2. Promessas: uma cadeia, com um só sítio para os erros
lerCliente(id).then(lerEncomendas).then(mostrar).catch(tratar);

// 3. async/await: lê-se como código síncrono
try {
  const cliente = await lerCliente(id);
  mostrar(await lerEncomendas(cliente));
} catch (erro) {
  tratar(erro);
}`,
        },
        { type: 'h', text: 'Assíncrono também é uma decisão de arquitetura' },
        { type: 'p', text: 'A ideia aplica-se entre sistemas inteiros. Quando finalizas uma compra, a loja só precisa de confirmar **já** o pagamento e o stock. O email, a fatura em PDF e a atualização das estatísticas podem ir para uma **fila** (RabbitMQ, SQS, Kafka) e ser tratados por outro programa, segundos depois.' },
        {
          type: 'table',
          head: ['Passo da compra', 'Como', 'Porquê'],
          rows: [
            ['Reservar stock', 'Síncrono', 'O cliente tem de saber se há artigo'],
            ['Cobrar o cartão', 'Síncrono', 'Sem resposta não há encomenda'],
            ['Email de confirmação', 'Assíncrono, por fila', 'Se o servidor de email estiver em baixo, a venda não se perde: tenta-se outra vez'],
            ['Gerar a fatura em PDF', 'Assíncrono, por fila', 'É lento e ninguém está a olhar para o ecrã à espera'],
            ['Exportar 2 anos de vendas', 'Assíncrono: responde `202 Accepted` e avisa no fim', 'Demora minutos; um pedido HTTP não deve ficar aberto tanto tempo'],
          ],
        },
        { type: 'callout', tone: 'warn', title: 'O que ganhas tem um preço', text: 'O trabalho na fila pode falhar depois de já teres dito "está feito" ao cliente, e a mesma mensagem pode chegar duas vezes. Precisas de novas tentativas, de registos e de **idempotência**, que viste no módulo de APIs.' },
      ],
    },
    {
      id: 'bloqueante-nao-bloqueante',
      title: 'Operações bloqueantes e não bloqueantes',
      blocks: [
        { type: 'p', text: 'Agora a pergunta é outra: **enquanto a operação não acaba, a thread fica presa?**' },
        {
          type: 'terms', items: [
            { term: 'Bloqueante', def: 'A chamada só devolve o controlo quando o resultado está pronto. Até lá, a thread dorme e não faz mais nada.' },
            { term: 'Não bloqueante', def: 'A chamada volta logo: com os dados, se já existirem, ou com um aviso de "ainda não". A thread fica livre.' },
          ],
        },
        { type: 'p', text: 'Podes ver os dois comportamentos diretamente num *socket*, o mecanismo com que os programas falam pela rede:' },
        {
          type: 'code', lang: 'python', caption: 'ler de um socket sem ficar preso',
          code: `import socket

a, b = socket.socketpair()      # dois sockets ligados um ao outro
a.setblocking(False)

try:
    a.recv(100)                 # ainda não chegou nada
except BlockingIOError:
    print("sem dados: a chamada voltou logo")

b.send("olá".encode())
print("com dados:", a.recv(100).decode())`,
        },
        { type: 'code', lang: 'text', caption: 'saída', code: `sem dados: a chamada voltou logo
com dados: olá` },
        { type: 'p', text: 'Sem a linha `setblocking(False)`, o primeiro `recv` ficaria parado para sempre. E como se vigiam 10 000 ligações sem perguntar a cada uma, em ciclo, "já tens dados?"? Pede-se ao sistema operativo: "avisa-me quando **alguma** delas estiver pronta". É o que fazem o `epoll` (Linux), o `kqueue` (macOS) e o IOCP (Windows), e é sobre eles que assentam o Node.js, o nginx e o `asyncio`.' },
        { type: 'h', text: 'Síncrono e bloqueante não são sinónimos' },
        { type: 'p', text: 'Andam quase sempre juntos, mas respondem a perguntas diferentes. **Síncrono/assíncrono** fala de como recebes o resultado; **bloqueante/não bloqueante** fala do que acontece à thread.' },
        {
          type: 'table',
          head: ['Combinação', 'Pizaria', 'Em código'],
          rows: [
            ['**Síncrono + bloqueante**', 'Ficas ao balcão, parado, até a pizza sair', '`readFileSync` no Node, JDBC numa thread normal'],
            ['**Síncrono + não bloqueante**', 'Vais ao balcão de minuto a minuto perguntar "já está?"', 'Um ciclo a tentar `recv` num socket não bloqueante (*polling*)'],
            ['**Assíncrono + não bloqueante**', 'Dás o número de telefone e avisam-te', '`await fetch(...)`, `asyncio`'],
            ['**Assíncrono + bloqueante**', 'Dão-te um aviso sonoro, mas ficas a olhar para ele', '`future.get()` logo a seguir a lançar a tarefa: perde-se a vantagem'],
          ],
        },
        { type: 'callout', tone: 'tip', title: 'O melhor de dois mundos', text: 'As **virtual threads** do Java, tal como as goroutines do Go, deixam-te escrever código com aspeto bloqueante enquanto o *runtime* liberta a thread do sistema operativo durante a espera. Lê-se como síncrono e escala como assíncrono.' },
        { type: 'h', text: 'O erro clássico: bloquear o event loop' },
        { type: 'p', text: 'Com uma só thread, uma operação bloqueante não atrasa apenas quem a pediu: atrasa **toda a gente**.' },
        {
          type: 'code', lang: 'js', caption: 'um cálculo pesado faz refém o resto do programa',
          code: `const inicio = Date.now();
setTimeout(() => {
  console.log("temporizador de 100 ms disparou aos", Date.now() - inicio, "ms");
}, 100);

// Trabalho de CPU na única thread do JavaScript
while (Date.now() - inicio < 2000) {}
console.log("cálculo terminado");`,
        },
        { type: 'code', lang: 'text', caption: 'saída', code: `cálculo terminado
temporizador de 100 ms disparou aos 2012 ms` },
        { type: 'p', text: 'Num browser, isto é a página congelada: os botões não respondem e as animações param. Num servidor Node.js, são 2 segundos em que **nenhum** cliente é atendido. Em Python acontece o mesmo quando se usa uma função bloqueante dentro de código assíncrono:' },
        {
          type: 'code', lang: 'python', caption: 'cinco tarefas de 1 segundo',
          code: `import asyncio, time

async def mau():
    time.sleep(1)            # bloqueia a thread: ninguém mais avança

async def bom():
    await asyncio.sleep(1)   # devolve o controlo ao event loop

async def medir(nome, tarefa):
    t = time.perf_counter()
    await asyncio.gather(*(tarefa() for _ in range(5)))
    print(f"{nome}: {time.perf_counter() - t:.1f} s")

async def main():
    await medir("time.sleep", mau)
    await medir("asyncio.sleep", bom)

asyncio.run(main())`,
        },
        { type: 'code', lang: 'text', caption: 'saída', code: `time.sleep: 5.0 s
asyncio.sleep: 1.0 s` },
        {
          type: 'table',
          head: ['Suspeitos habituais', 'Porque bloqueia', 'Alternativa'],
          rows: [
            ['`fs.readFileSync` num pedido HTTP', 'Prende a thread enquanto lê o disco', '`await fs.promises.readFile`'],
            ['`requests.get` dentro de `async def`', 'A biblioteca `requests` é síncrona', '`httpx.AsyncClient` ou `asyncio.to_thread`'],
            ['`JSON.parse` de um ficheiro de centenas de MB', 'É cálculo puro e não se divide', 'Processar em *streaming* ou numa *worker thread*'],
            ['Expressão regular mal construída', 'Pode explodir em tempo exponencial com certas entradas', 'Simplificar a expressão e limitar o tamanho da entrada'],
          ],
        },
        { type: 'callout', tone: 'info', title: 'Quando bloquear é perfeitamente aceitável', text: 'Num script que corre uma vez, numa ferramenta de linha de comandos ou ao ler a configuração no arranque, o código bloqueante é mais simples e ninguém está à espera. O problema é bloquear uma thread **partilhada**.' },
      ],
    },
    {
      id: 'cpu-io-bound',
      title: 'Operações CPU bound e I/O bound',
      blocks: [
        { type: 'p', text: 'Uma tarefa é *bound* ("limitada por") aquilo que a impede de acabar mais cedo. Faz-te esta pergunta: **se eu tivesse um processador duas vezes mais rápido, isto acabava em metade do tempo?**' },
        {
          type: 'table',
          head: ['Sim: é CPU bound', 'Não: é I/O bound'],
          rows: [
            ['O tempo vai para **calcular**', 'O tempo vai para **esperar** por rede, disco ou pessoas'],
            ['Um núcleo fica perto dos 100 %', 'A CPU está quase parada'],
            ['Comprimir vídeo, redimensionar imagens, cifrar, compilar, treinar modelos', 'Consultas SQL, chamadas a APIs, ler ficheiros, enviar emails'],
            ['Solução: melhor algoritmo e **paralelismo** (mais núcleos)', 'Solução: menos idas e voltas e **concorrência** (mais esperas simultâneas)'],
          ],
        },
        { type: 'h', text: 'Como descobrir: mede, não adivinhes' },
        { type: 'p', text: 'O comando `time` mostra o tempo de relógio (`real`) e o tempo em que a CPU trabalhou para ti (`user` + `sys`). Compara um cálculo com uma espera de 2 segundos:' },
        {
          type: 'code', lang: 'text', caption: 'saída de time para dois programas',
          code: `$ time python3 cpu.py           $ time python3 espera.py
real    0m2.828s                real    0m2.046s
user    0m2.811s                user    0m0.028s
sys     0m0.012s                sys     0m0.010s

user + sys ≈ real               user + sys quase zero
→ CPU bound                     → I/O bound`,
        },
        { type: 'p', text: 'Se `user + sys` for **maior** do que `real`, o programa usou vários núcleos ao mesmo tempo. Num servidor em Linux, o `top` dá-te a mesma pista: `us` alto indica cálculo; `wa` alto indica espera pelo disco. Esperar pela **rede** não aparece em `wa`: vês apenas uma CPU desocupada e pedidos lentos.' },
        { type: 'h', text: 'A experiência que resume o módulo' },
        { type: 'p', text: 'Oito tarefas de cada tipo, executadas de três formas. Antes de veres o resultado, tenta prever que combinação ganha em cada caso.' },
        {
          type: 'code', lang: 'python', caption: 'comparar.py',
          code: `import time
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor

def cpu(_):                      # só calcula
    total = 0
    for i in range(10_000_000):
        total += i * i
    return total

def io(_):                       # só espera (como um pedido HTTP)
    time.sleep(0.5)

def medir(nome, tarefa, executor=None):
    t = time.perf_counter()
    if executor is None:
        for i in range(8):
            tarefa(i)
    else:
        with executor(max_workers=8) as ex:
            list(ex.map(tarefa, range(8)))
    print(f"{nome:<16} {time.perf_counter() - t:5.2f} s")

if __name__ == "__main__":
    medir("CPU sequencial", cpu)
    medir("CPU threads", cpu, ThreadPoolExecutor)
    medir("CPU processos", cpu, ProcessPoolExecutor)
    medir("I/O sequencial", io)
    medir("I/O threads", io, ThreadPoolExecutor)
    medir("I/O processos", io, ProcessPoolExecutor)`,
        },
        {
          type: 'table',
          head: ['8 tarefas', 'Sequencial', '8 threads', '8 processos'],
          rows: [
            ['**CPU bound**', '8,14 s', '7,83 s', '**1,48 s**'],
            ['**I/O bound**', '4,03 s', '**0,51 s**', '0,67 s'],
          ],
          caption: 'Python 3.13 num portátil com 8 núcleos físicos.',
        },
        {
          type: 'list', items: [
            '**CPU com threads: quase sem ganho.** O CPython normal tem o **GIL**, um lock global que só deixa uma thread executar código Python de cada vez. Há concorrência, mas não há paralelismo. (Existem versões do Python sem GIL, a partir da 3.13, mas não são a instalação habitual.)',
            '**CPU com processos: 5,5 vezes mais rápido.** Cada processo tem o seu próprio GIL e usa um núcleo a sério. Não chega a 8 vezes: há o custo de criar processos, e os núcleos partilham recursos.',
            '**I/O com threads: 8 vezes mais rápido.** Uma thread à espera larga o GIL, e as oito esperas acontecem ao mesmo tempo.',
            '**I/O com processos: resulta, mas não compensa.** Paga-se a criação de oito processos só para os pôr a dormir.',
          ],
        },
        { type: 'callout', tone: 'info', title: 'Em Java, Go, C# ou Rust', text: 'Nestas linguagens não há GIL, por isso as threads também dão paralelismo de CPU. A regra geral mantém-se: para cálculo, tantas threads quantos os núcleos; para esperas, muitas mais.' },
        { type: 'h', text: 'Quantas threads?' },
        { type: 'p', text: 'Um bom ponto de partida, a confirmar com medições:' },
        {
          type: 'code', lang: 'text', caption: 'estimar o tamanho de um conjunto de threads',
          code: `threads ≈ núcleos × (1 + tempo de espera / tempo de cálculo)

CPU bound: 0 ms de espera                     8 × (1 + 0)     =  8 threads
pedido web: 90 ms de espera, 10 ms de cálculo 8 × (1 + 90/10) = 80 threads`,
        },
        { type: 'p', text: 'E quando a espera domina por completo, as virtual threads dispensam a conta. Dez mil tarefas que esperam 1 segundo cada:' },
        {
          type: 'code', lang: 'java', caption: 'Threads.java',
          code: `import java.util.concurrent.*;

void medir(String nome, ExecutorService executor) {
    long t = System.nanoTime();
    try (executor) {                              // close() espera por todas
        for (int i = 0; i < 10_000; i++) {
            executor.submit(() -> { Thread.sleep(1000); return null; });
        }
    }
    IO.println(nome + ": " + (System.nanoTime() - t) / 1_000_000 + " ms");
}

void main() {
    medir("200 threads do SO", Executors.newFixedThreadPool(200));
    medir("virtual threads", Executors.newVirtualThreadPerTaskExecutor());
}`,
        },
        { type: 'code', lang: 'text', caption: 'saída', code: `200 threads do SO: 50219 ms
virtual threads: 1120 ms` },
        { type: 'p', text: 'Com 200 threads, as 10 000 esperas fazem-se em 50 vagas de 1 segundo. Com virtual threads, esperam todas ao mesmo tempo. Se em vez de `sleep` fosse cálculo, as virtual threads **não ajudariam**: continuavas com os mesmos núcleos.' },
        { type: 'h', text: 'Exemplos reais classificados' },
        {
          type: 'table',
          head: ['Tarefa', 'Tipo', 'O que costuma resultar'],
          rows: [
            ['API que consulta a base de dados e devolve JSON', 'I/O', 'Código assíncrono ou virtual threads; índices na base de dados'],
            ['Recolher preços de 500 sites', 'I/O', '`asyncio` ou threads, com um limite de pedidos simultâneos'],
            ['Converter vídeo para vários formatos', 'CPU', 'Um processo por núcleo, GPU, ou máquinas dedicadas com uma fila'],
            ['Guardar palavras-passe com bcrypt ou Argon2', 'CPU, de propósito', 'Fora do event loop; é lento para travar ataques'],
            ['Treinar uma rede neuronal', 'CPU/GPU', 'GPU; e garantir que a leitura dos dados a acompanha'],
            ['Importar um CSV de 10 milhões de linhas', 'Misto', 'Ler em blocos, interpretar em paralelo, inserir em lotes'],
            ['Cópia de segurança comprimida', 'Misto', 'Comprimir num núcleo enquanto outro lê e escreve'],
          ],
        },
      ],
    },
    {
      id: 'caso-real',
      title: 'Juntar tudo: escolher a ferramenta certa',
      blocks: [
        {
          type: 'steps', items: [
            { title: 'Mede primeiro', text: 'Está mesmo lento? Onde? Se a causa é uma consulta SQL sem índice, nenhuma thread a resolve.' },
            { title: 'Classifica', text: 'CPU no máximo: é CPU bound. CPU parada e utilizador à espera: é I/O bound.' },
            { title: 'Se é I/O bound', text: 'Junta pedidos para reduzir idas e voltas, faz em simultâneo os que forem independentes (`Promise.all`, `asyncio.gather`, virtual threads) e guarda em cache o que se repete.' },
            { title: 'Se é CPU bound', text: 'Melhora o algoritmo. Depois divide por núcleos: processos em Python, *worker threads* em Node, um conjunto de threads em Java.' },
            { title: 'Se ninguém precisa da resposta já', text: 'Põe numa fila e trata depois, noutro processo.' },
            { title: 'Põe limites em tudo', text: 'Número máximo de tarefas simultâneas, tempo máximo de espera e tamanho máximo das filas.' },
          ],
        },
        { type: 'h', text: 'Caso real: um site onde se carregam fotografias' },
        { type: 'p', text: 'A primeira versão, em Node.js, recebe a foto, guarda-a, cria três miniaturas e responde. Com um utilizador funciona. Com cinquenta, o site inteiro congela, **até para quem só está a ver a página inicial**.' },
        {
          type: 'table',
          head: ['Passo', 'Tipo', 'Problema', 'Correção'],
          rows: [
            ['Receber o ficheiro', 'I/O', 'Nenhum: já é não bloqueante', '—'],
            ['Guardar no armazenamento', 'I/O', 'Nenhum, se for com `await`', 'Enviar em *streaming*, sem ter a foto toda em memória'],
            ['Criar 3 miniaturas', 'CPU', 'Se for JavaScript puro, **bloqueia o event loop**', 'Colocar numa fila; tratar em *workers*, um por núcleo'],
            ['Gravar na base de dados', 'I/O', 'Três `await` seguidos', 'Uma só instrução com as três linhas'],
            ['Avisar os seguidores', 'I/O', 'Faz o utilizador esperar sem necessidade', 'Fila, depois de responder'],
          ],
        },
        {
          type: 'code', lang: 'text', caption: 'antes e depois',
          code: `antes   recebe → guarda → miniaturas → base de dados → avisa → responde
                          ^^^^^^^^^^ toda a gente à espera

depois  recebe → guarda → base de dados → responde "a processar"
                              │
                              └→ fila → worker 1: miniaturas
                                        worker 2: miniaturas
                                        worker 3: avisar seguidores`,
        },
        { type: 'h', text: 'Tirar o cálculo da thread principal' },
        {
          type: 'code', lang: 'js', caption: 'trabalhador.js (Node.js)',
          code: `const { Worker, isMainThread, parentPort } = require("node:worker_threads");

if (isMainThread) {
  let batidas = 0;
  const relogio = setInterval(() => batidas++, 100);

  new Worker(__filename).on("message", () => {
    clearInterval(relogio);
    console.log("cálculo pronto; batidas do relógio entretanto:", batidas);
  });
} else {
  // Isto corre noutra thread, que pode usar outro núcleo
  let total = 0;
  for (let i = 0; i < 2e8; i++) total += i % 7;
  parentPort.postMessage(total);
}`,
        },
        { type: 'p', text: 'O número de batidas depende da tua máquina, mas o importante é que é maior do que zero: a thread principal **continuou a responder** durante o cálculo. Compara com o temporizador que disparou 2 segundos atrasado.' },
        { type: 'h', text: 'Limitar o que corre em simultâneo' },
        { type: 'p', text: 'Um `Promise.all` sobre 10 000 endereços dispara 10 000 pedidos de uma vez. O resultado típico é o outro serviço bloquear-te, ou ficares sem ligações. Um limite resolve:' },
        {
          type: 'code', lang: 'js', caption: 'no máximo 5 de cada vez',
          code: `// No máximo "limite" tarefas em curso ao mesmo tempo
async function comLimite(itens, limite, tarefa) {
  const fila = [...itens];
  const trabalhador = async () => {
    while (fila.length > 0) await tarefa(fila.shift());
  };
  await Promise.all(Array.from({ length: limite }, trabalhador));
}

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function main() {
  const t = Date.now();
  await comLimite(Array.from({ length: 20 }, (_, i) => i), 5, () => esperar(100));
  console.log("20 pedidos, 5 de cada vez:", Date.now() - t, "ms");
}
main();`,
        },
        { type: 'code', lang: 'text', caption: 'saída: 4 vagas de 100 ms', code: `20 pedidos, 5 de cada vez: 404 ms` },
        { type: 'h', text: 'Resumo numa tabela' },
        {
          type: 'table',
          head: ['Conceito', 'A pergunta a que responde'],
          rows: [
            ['**Concorrência / paralelismo**', 'Estão várias tarefas em curso, ou a executar no mesmo instante?'],
            ['**Context switch**', 'Quanto custa largar uma tarefa e pegar noutra?'],
            ['**Síncrono / assíncrono**', 'Espero pelo resultado antes de passar à linha seguinte?'],
            ['**Bloqueante / não bloqueante**', 'A thread fica presa durante a espera?'],
            ['**CPU bound / I/O bound**', 'O tempo vai para calcular ou para esperar?'],
          ],
        },
        { type: 'callout', tone: 'key', text: 'Para **esperas**, usa concorrência. Para **cálculo**, usa paralelismo. E, antes de qualquer uma, confirma que o programa simples não chega: o código mais fácil de manter continua a ser o que faz uma coisa de cada vez.' },
      ],
    },
  ],
  quiz: [
    { id: 'cc1', prompt: 'Um computador com um único núcleo consegue ter concorrência?', options: ['Não, são precisos pelo menos dois núcleos', 'Só se o programa for escrito em JavaScript', 'Sim, alternando entre tarefas; o que não consegue é executá-las no mesmo instante', 'Sim, e executa-as no mesmo instante graças ao sistema operativo'], answer: 2, explain: 'Concorrência é ter várias tarefas em curso, e isso faz-se alternando. O paralelismo, executar no mesmo instante, é que exige vários núcleos.' },
    { id: 'cc2', prompt: 'O que é guardado durante um context switch?', options: ['Os registos da thread, incluindo o contador de programa e o stack pointer', 'Uma cópia completa da RAM usada pelo programa', 'O código-fonte e o número da linha atual', 'O conteúdo das caches L1, L2 e L3'], answer: 0, explain: 'Basta o estado dos registos para retomar a thread onde parou. A RAM fica onde está. A cache não é guardada, e por isso a thread seguinte começa com ela fria.' },
    { id: 'cc3', prompt: 'Porque pode um programa ficar mais lento quando passas de 8 para 800 threads, numa tarefa só de cálculo e com 8 núcleos?', options: ['Porque cada thread usa uma frequência de relógio mais baixa', 'Porque o compilador desliga as otimizações', 'Porque as threads passam a correr no disco', 'Porque só 8 executam de cada vez; as restantes acrescentam trocas de contexto e caches frias'], answer: 3, explain: 'O cálculo é limitado pelo número de núcleos. Threads a mais não criam capacidade, apenas disputam a que existe.' },
    { id: 'cc4', prompt: 'Três pedidos independentes demoram 200, 300 e 400 ms. Quanto demoram, aproximadamente, com `await Promise.all([...])`?', options: ['900 ms', '400 ms', '300 ms', '200 ms'], answer: 1, explain: 'As esperas acontecem ao mesmo tempo, por isso o total aproxima-se da mais longa. Com três `await` seguidos seria a soma: 900 ms.' },
    { id: 'cc5', prompt: 'Um servidor Node.js faz um cálculo de 3 segundos dentro de um pedido. O que acontece aos outros clientes?', options: ['Ficam todos à espera, porque a thread que os atende está ocupada', 'Nada: cada cliente tem a sua thread', 'São atendidos, mas com respostas incompletas', 'Nada, desde que a função esteja marcada como `async`'], answer: 0, explain: 'O JavaScript corre numa só thread. Marcar a função como `async` não ajuda: o cálculo continua a ocupar essa thread até acabar.' },
    { id: 'cc6', prompt: 'Corres `time` e obtens `real 10s`, `user 0.2s`, `sys 0.1s`. O programa é…', options: ['CPU bound: precisa de um processador melhor', 'Paralelo: usou vários núcleos', 'I/O bound: passou quase todo o tempo à espera', 'Impossível: os três valores têm de ser iguais'], answer: 2, explain: 'A CPU trabalhou 0,3 s em 10 s. O resto foi espera, por isso um processador mais rápido quase não mudaria nada.' },
    { id: 'cc7', prompt: 'Qual é a diferença entre "assíncrono" e "não bloqueante"?', options: ['Nenhuma, são sinónimos exatos', 'Assíncrono descreve como recebes o resultado; não bloqueante, que a thread não fica presa na chamada', 'Assíncrono é para a rede; não bloqueante é para o disco', 'Assíncrono usa vários núcleos; não bloqueante usa só um'], answer: 1, explain: 'Andam quase sempre juntos, mas são independentes: fazer polling a um socket não bloqueante é síncrono e não bloqueante.' },
    { id: 'cc8', prompt: 'Duas threads executam `contador++` ao mesmo tempo sobre o mesmo valor. Porque se podem perder incrementos?', options: ['Porque os inteiros têm overflow', 'Porque a segunda thread é cancelada pelo sistema operativo', 'Porque a cache L1 só guarda um valor de cada vez', 'Porque a operação são três passos (ler, somar, escrever) e ambas podem ler o mesmo valor antigo'], answer: 3, explain: 'Se as duas leem 41, as duas escrevem 42. Resolve-se com uma operação atómica, um lock ou, melhor ainda, sem partilhar o contador.' },
    { id: 'cc9', prompt: 'Em CPython com GIL, o que escolhes para acelerar um cálculo pesado em código Python puro?', options: ['`asyncio`', 'Vários processos', 'Muitas threads', '`time.sleep` entre iterações'], answer: 1, explain: 'O GIL só deixa uma thread executar código Python de cada vez. Cada processo tem o seu GIL, por isso usam-se vários núcleos a sério.' },
    { id: 'cc10', prompt: 'Uma tarefa é 90 % paralelizável. Qual é a aceleração máxima, mesmo com núcleos infinitos?', options: ['90×', 'Não tem limite', '10×', '9×'], answer: 2, explain: 'Pela lei de Amdahl, os 10 % sequenciais ficam sempre: 1 / 0,1 = 10. Por mais núcleos que compres, essa parte não encolhe.' },
  ],
  exercises: [
    { id: 'e21-1', difficulty: 1, kind: 'open', title: 'Classifica as tarefas', statement: 'Diz se cada tarefa é CPU bound, I/O bound ou mista, e justifica: (a) descarregar 200 imagens; (b) calcular os primeiros 10 milhões de números primos; (c) esperar que o utilizador escreva o nome; (d) comprimir uma pasta de 20 GB; (e) um login que consulta a base de dados e verifica a palavra-passe com bcrypt.', hint: 'Se o processador fosse duas vezes mais rápido, acabava em metade do tempo?', solution: '(a) I/O bound: o tempo vai para a rede. Resolve-se com vários downloads simultâneos, com limite.\n(b) CPU bound: é só cálculo. Primeiro um bom algoritmo (crivo de Eratóstenes), depois dividir por núcleos.\n(c) I/O bound no extremo: a CPU não faz nada durante segundos.\n(d) Mista: ler e escrever 20 GB é I/O, comprimir é CPU. Com um SSD rápido, o limite costuma ser a compressão; com um disco lento, o disco.\n(e) Mista: a consulta é I/O, mas o bcrypt é CPU de propósito. Num servidor com event loop, o bcrypt tem de correr fora da thread principal.' },
    { id: 'e21-2', difficulty: 1, kind: 'input', title: 'Ordem de execução', statement: 'Que letras escreve este código JavaScript, por ordem e sem espaços? `console.log("A"); setTimeout(() => console.log("B"), 0); Promise.resolve().then(() => console.log("C")); console.log("D");`', accept: ['ADCB'], hint: 'Primeiro todo o código síncrono, depois as microtarefas, por fim os temporizadores.', solution: 'ADCB. A e D são síncronos. C é uma microtarefa (promessa) e corre logo a seguir. B é um temporizador: mesmo com 0 ms, fica para o fim.' },
    { id: 'e21-3', difficulty: 2, kind: 'input', title: 'Tamanho do conjunto de threads', statement: 'Um servidor tem 4 núcleos. Cada pedido gasta 5 ms a calcular e 45 ms à espera da base de dados. Pela fórmula `núcleos × (1 + espera / cálculo)`, quantas threads usarias como ponto de partida?', accept: ['40', '40 threads'], hint: 'Calcula primeiro 45 / 5.', solution: '4 × (1 + 45/5) = 4 × 10 = 40 threads. É um ponto de partida: confirma com testes de carga e garante que a base de dados aguenta 40 ligações simultâneas, porque o limite pode estar do outro lado.' },
    { id: 'e21-4', difficulty: 2, kind: 'input', title: 'Lei de Amdahl', statement: 'Um relatório demora 60 minutos: 12 são sequenciais e 48 dividem-se perfeitamente por núcleos. Quantos minutos demora com 8 núcleos?', accept: ['18', '18 minutos', '18 min'], hint: 'A parte sequencial não muda. Divide apenas a outra.', solution: '12 + 48/8 = 12 + 6 = 18 minutos. É uma aceleração de 60/18 ≈ 3,3 vezes, longe de 8. Mesmo com núcleos infinitos, nunca desceria dos 12 minutos.' },
    { id: 'e21-5', difficulty: 2, kind: 'code', title: 'Acelera o painel', statement: 'Esta função demora 1,5 s: `const u = await lerUtilizador(id); const e = await lerEncomendas(u.id); const n = await lerNoticias(); const t = await lerTempo();`. As encomendas precisam do utilizador; as notícias e o tempo não dependem de nada. Reescreve-a para demorar o mínimo possível.', hint: 'Que pedidos dependem de outros? Só esses têm de ser seguidos.', solution: 'async function painel(id) {\n  // utilizador e encomendas são uma cadeia; corre ao lado do resto\n  const cliente = lerUtilizador(id).then(async (u) => ({\n    utilizador: u,\n    encomendas: await lerEncomendas(u.id),\n  }));\n\n  const [dados, noticias, tempo] = await Promise.all([\n    cliente,\n    lerNoticias(),\n    lerTempo(),\n  ]);\n\n  return { ...dados, noticias, tempo };\n}\n\n// O total passa a ser o maior entre:\n//   utilizador + encomendas, notícias, tempo\n// Se as notícias forem opcionais, usa Promise.allSettled\n// para uma falha não derrubar o painel inteiro.' },
    { id: 'e21-6', difficulty: 3, kind: 'open', title: 'O último bilhete', statement: 'Uma bilheteira faz `SELECT livres FROM evento`, verifica em código se é maior que zero, cobra o cartão e faz `UPDATE evento SET livres = <valor lido> - 1`. Com muita procura, vende bilhetes a mais. Explica a sequência exata que causa o erro e propõe uma correção que funcione com vários servidores.', hint: 'O que pode acontecer entre a leitura e a escrita? E uma variável em memória protege dois servidores?', solution: 'O que acontece: o pedido 1 lê livres = 1. Antes de escrever, o pedido 2 também lê 1. Ambos passam a verificação, ambos cobram, ambos escrevem 0. Foram vendidos dois bilhetes e havia um.\n\nUm lock em memória não chega, porque cada servidor teria o seu. A proteção tem de estar no sítio partilhado: a base de dados.\n\nCorreção:\n1. Reservar numa só instrução: `UPDATE evento SET livres = livres - 1 WHERE id = 7 AND livres > 0`.\n2. Ver quantas linhas foram alteradas. Se foram 0, está esgotado e não se cobra nada.\n3. Cobrar o cartão, fora de qualquer transação aberta.\n4. Se a cobrança falhar, devolver o lugar (livres + 1).\n5. Dar um prazo à reserva, para o caso de o servidor cair entre os passos 1 e 3: um processo periódico liberta as reservas expiradas.' },
    { id: 'e21-7', difficulty: 3, kind: 'open', title: 'Diagnóstico em produção', statement: 'Uma API em Java com 200 threads começa a responder em 8 segundos. A CPU está a 5 %. Um colega propõe comprar um servidor com o dobro dos núcleos. Concordas? O que achas que está a acontecer e que passos seguias?', hint: 'CPU parada e pedidos lentos: onde estão as 200 threads?', solution: 'Não. Com a CPU a 5 %, mais núcleos ficam igualmente parados: o problema é I/O bound.\n\nHipótese principal: as 200 threads estão bloqueadas à espera de algo lento (base de dados, API externa ou ligações do pool esgotadas). Os pedidos novos ficam na fila à espera de uma thread livre.\n\nPassos:\n1. Tirar um thread dump (`jstack` ou `jcmd`) e ver onde estão paradas. Se a maioria estiver no mesmo ponto, encontraste o culpado.\n2. Medir a dependência: tempo das consultas, ligações em uso no pool, latência da API externa.\n3. Corrigir a causa: um índice em falta, uma consulta repetida dentro de um ciclo, uma API externa sem tempo limite.\n4. Pôr tempos máximos de espera em todas as chamadas externas, para uma dependência lenta não prender tudo.\n5. Só depois pensar em capacidade: as virtual threads evitam esgotar as threads, mas se o gargalo for a base de dados apenas lhe mandam mais pedidos ao mesmo tempo.' },
  ],
  references: [
    'Hennessy, J. L., & Patterson, D. A. (2019). *Computer Architecture: A Quantitative Approach* (6.ª ed.). Morgan Kaufmann.',
    'Tanenbaum, A. S., & Bos, H. (2022). *Modern Operating Systems* (5.ª ed.). Pearson.',
    'Goetz, B., Peierls, T., Bloch, J., Bowbeer, J., Holmes, D., & Lea, D. (2006). *Java Concurrency in Practice*. Addison-Wesley.',
    'Amdahl, G. M. (1967). Validity of the single processor approach to achieving large scale computing capabilities. In *AFIPS Spring Joint Computer Conference* (pp. 483–485). [doi:10.1145/1465482.1465560](https://doi.org/10.1145/1465482.1465560)',
    'Drepper, U. (2007). *What Every Programmer Should Know About Memory*. Red Hat. [akkadia.org](https://www.akkadia.org/drepper/cpumemory.pdf)',
    'Kegel, D. *The C10K problem*. [kegel.com](http://www.kegel.com/c10k.html)',
    'OpenJS Foundation. *The Node.js Event Loop*. [nodejs.org](https://nodejs.org/learn/asynchronous-work/event-loop-timers-and-nexttick)',
    'OpenJS Foundation. *Don\'t Block the Event Loop (or the Worker Pool)*. [nodejs.org](https://nodejs.org/learn/asynchronous-work/dont-block-the-event-loop)',
    'Python Software Foundation. *asyncio: Asynchronous I/O* e *concurrent.futures*. [docs.python.org](https://docs.python.org/3/library/asyncio.html)',
    'Pressler, R., & Bateman, A. *JEP 444: Virtual Threads*. OpenJDK. [openjdk.org](https://openjdk.org/jeps/444)',
  ],
};
