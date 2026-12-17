import type { Module } from '../types';

export const m22: Module = {
  id: 'transacoes',
  number: 22,
  title: 'Transações, ACID e níveis de isolamento',
  subtitle: 'Como uma base de dados mantém os dados certos quando há falhas, quedas e muita gente a escrever ao mesmo tempo',
  icon: '🏦',
  minutes: 100,
  goals: [
    'Explicar o que é uma transação e escolher onde ela começa e acaba',
    'Descrever as quatro propriedades ACID, o que falha sem cada uma e como a base de dados as garante',
    'Usar COMMIT, ROLLBACK e SAVEPOINT, e saber o que o autocommit faz na tua ferramenta',
    'Reconhecer leituras sujas, leituras não repetíveis, fantasmas, atualizações perdidas e write skew',
    'Escolher o nível de isolamento, usar bloqueios quando é preciso e repetir transações que falham',
  ],
  sections: [
    {
      id: 'o-que-e',
      title: 'O que é uma transação',
      blocks: [
        { type: 'p', text: 'Uma **transação** é um grupo de operações que a base de dados trata como uma só: ou ficam todas feitas, ou não fica nenhuma. No módulo *Bases de dados, SQL e PostgreSQL* viste a versão curta, com uma transferência entre contas. Aqui vamos ao fundo da questão: o que pode correr mal, o que a base de dados garante e o que continua a ser responsabilidade tua.' },
        { type: 'p', text: 'Pensa numa compra online. Do ponto de vista do cliente é **um** clique. Do ponto de vista da base de dados são várias escritas:' },
        {
          type: 'code', lang: 'sql', caption: 'finalizar uma compra',
          code: `BEGIN;

INSERT INTO encomendas (id, cliente_id, total_cents) VALUES (9001, 42, 3998);
INSERT INTO linhas_encomenda (encomenda_id, produto_id, qtd) VALUES (9001, 7, 2);
UPDATE produtos SET stock = stock - 2 WHERE id = 7;
INSERT INTO pagamentos (encomenda_id, estado) VALUES (9001, 'pendente');

COMMIT;`,
        },
        { type: 'p', text: 'Se o servidor cair depois da segunda linha e não houver transação, ficas com uma encomenda sem pagamento e com o stock por descontar. Ninguém recebe um erro claro: os dados ficam simplesmente errados, e só se descobre dias depois.' },
        { type: 'h', text: 'Dois problemas diferentes' },
        {
          type: 'table',
          head: ['Falhas', 'Concorrência'],
          rows: [
            ['A aplicação lança uma exceção a meio', 'Dois clientes compram a última unidade'],
            ['A ligação de rede cai', 'Um relatório lê enquanto outros escrevem'],
            ['A máquina da base de dados fica sem energia', 'Dois levantamentos na mesma conta, no mesmo segundo'],
            ['Uma restrição rejeita a terceira de cinco escritas', 'Dois operadores editam a mesma ficha'],
          ],
        },
        { type: 'p', text: 'As transações respondem aos dois. A parte das falhas é quase automática. A da concorrência exige que percebas o que estás a pedir: são as mesmas condições de corrida do módulo sobre concorrência (módulo 21), só que a memória partilhada agora é uma tabela.' },
        { type: 'h', text: 'Onde se usam no dia a dia' },
        {
          type: 'table',
          head: ['Sistema', 'O que tem de ficar junto', 'O que acontece se não ficar'],
          rows: [
            ['**Banco**', 'Débito numa conta, crédito noutra, registo do movimento', 'Dinheiro que desaparece ou aparece do nada'],
            ['**Loja online**', 'Encomenda, linhas, desconto no stock', 'Encomendas sem artigos, stock errado'],
            ['**Bilheteira**', 'Verificar se o lugar está livre e reservá-lo', 'O mesmo lugar vendido duas vezes'],
            ['**Faturação**', 'Número sequencial e documento emitido', 'Buracos ou duplicados na numeração'],
            ['**Registo de utilizador**', 'Conta, perfil e permissões iniciais', 'Contas que entram mas não funcionam'],
          ],
        },
        { type: 'callout', tone: 'key', title: 'Como delimitar uma transação', text: 'Pergunta: "se isto parar aqui, os dados fazem sentido?". Se a resposta for não, a transação ainda não pode acabar. Junta **apenas** o que tem de ser verdade ao mesmo tempo, e nada mais.' },
      ],
    },
    {
      id: 'atomicidade-consistencia',
      title: 'ACID, parte 1: atomicidade e consistência',
      blocks: [
        { type: 'p', text: 'ACID são as iniciais das quatro garantias de uma transação: **A**tomicidade, **C**onsistência, **I**solamento e **D**urabilidade. Decorar a sigla não chega. Para cada uma interessa saber o que parte sem ela e como a base de dados a cumpre.' },
        { type: 'h', text: 'Atomicidade: tudo ou nada' },
        { type: 'p', text: 'Uma transação não pode ficar a meio. Se a quinta escrita falha, as quatro anteriores desaparecem como se nunca tivessem existido.' },
        {
          type: 'list', items: [
            '**Sem ela:** debitas 100 € na conta da Ana, o processo morre, e o Rui nunca recebe. Terias de escrever código de limpeza para cada ponto onde algo pode falhar.',
            '**Como é garantida:** a base de dados mantém informação suficiente para ignorar ou desfazer o que não foi confirmado. O MySQL (InnoDB) guarda as versões antigas num *undo log*. O PostgreSQL escreve uma nova versão da linha ao lado da antiga, e as versões de uma transação abortada nunca chegam a ser visíveis.',
          ],
        },
        { type: 'p', text: 'O exemplo seguinte usa o SQLite, que vem com o Python (3.12 ou superior), por isso podes corrê-lo sem instalar nada. Repara que o crédito é feito **antes** do débito: quando o débito falha, o crédito já estava escrito, e o `rollback()` apaga-o.' },
        {
          type: 'code', lang: 'python', caption: 'atomica.py',
          code: `import sqlite3

bd = sqlite3.connect(":memory:", autocommit=False)
bd.executescript("""
    CREATE TABLE contas (
        id    INTEGER PRIMARY KEY,
        saldo INTEGER NOT NULL CHECK (saldo >= 0)   -- cêntimos
    );
    INSERT INTO contas VALUES (1, 5000), (2, 0);
""")
bd.commit()

def transferir(origem, destino, valor):
    try:
        bd.execute("UPDATE contas SET saldo = saldo + ? WHERE id = ?", (valor, destino))
        bd.execute("UPDATE contas SET saldo = saldo - ? WHERE id = ?", (valor, origem))
        bd.commit()
        print("COMMIT  ", end=" ")
    except sqlite3.Error as erro:
        bd.rollback()
        print("ROLLBACK", erro, end=" ")
    print(bd.execute("SELECT id, saldo FROM contas").fetchall())

transferir(1, 2, 3000)
transferir(1, 2, 3000)      # já só há 2000: o CHECK rejeita`,
        },
        {
          type: 'code', lang: 'text', caption: 'saída',
          code: `COMMIT   [(1, 2000), (2, 3000)]
ROLLBACK CHECK constraint failed: saldo >= 0 [(1, 2000), (2, 3000)]`,
        },
        { type: 'h', text: 'Consistência: as regras continuam a valer' },
        { type: 'p', text: 'Uma transação leva a base de dados de um estado válido para outro estado válido. "Válido" quer dizer que todas as regras declaradas no esquema são respeitadas: `NOT NULL`, `UNIQUE`, `CHECK`, `FOREIGN KEY`.' },
        {
          type: 'list', items: [
            '**Sem ela:** uma encomenda aponta para um cliente que não existe, ou um saldo fica negativo porque um serviço se esqueceu de validar.',
            '**Como é garantida:** a base de dados verifica as restrições e recusa a operação que as viole. Algumas podem ser declaradas `DEFERRABLE INITIALLY DEFERRED` no PostgreSQL, e nesse caso só são verificadas no `COMMIT`.',
          ],
        },
        { type: 'callout', tone: 'warn', title: 'A consistência é partilhada contigo', text: 'A base de dados só protege as regras que **declaraste**. "A soma dos débitos tem de ser igual à soma dos créditos" é uma regra do negócio: se a tua transação debitar 100 e creditar 90, o `COMMIT` passa sem queixas. Das quatro propriedades, esta é a única que depende tanto do teu código como do motor.' },
        { type: 'p', text: 'Na prática, põe no esquema tudo o que lá couber. Uma validação na aplicação protege um caminho. Uma restrição na tabela protege todos: a aplicação, o script de importação e a correção manual feita à pressa numa sexta-feira.' },
      ],
    },
    {
      id: 'isolamento-durabilidade',
      title: 'ACID, parte 2: isolamento e durabilidade',
      blocks: [
        { type: 'h', text: 'Isolamento: cada uma como se estivesse sozinha' },
        { type: 'p', text: 'Numa aplicação real há dezenas de transações abertas ao mesmo tempo. O ideal do isolamento é que o resultado seja igual ao de as executar **uma de cada vez**, por alguma ordem. Esse ideal chama-se **serializabilidade**.' },
        {
          type: 'list', items: [
            '**Sem ele:** duas pessoas compram o último bilhete, porque ambas leram "1 disponível" antes de qualquer uma escrever.',
            '**Como é garantido:** com dois mecanismos, normalmente combinados.',
          ],
        },
        {
          type: 'terms', items: [
            { term: 'Bloqueios (locks)', def: 'Quem altera uma linha tranca-a até ao fim da transação. Outra transação que queira alterar a mesma linha **espera**.' },
            { term: 'MVCC', def: '*Multi-Version Concurrency Control*. A base de dados guarda várias versões de cada linha e mostra a cada transação a versão adequada. Quem lê não bloqueia quem escreve, e quem escreve não bloqueia quem lê.' },
          ],
        },
        { type: 'p', text: 'O PostgreSQL e o InnoDB usam MVCC para as leituras normais e bloqueios de linha para as escritas. É por isso que um relatório de cinco minutos não impede ninguém de comprar.' },
        { type: 'p', text: 'O isolamento perfeito tem custos, por isso as bases de dados deixam escolher entre vários níveis. É a propriedade com mais surpresas, e tem três secções só para ela mais à frente.' },
        { type: 'h', text: 'Durabilidade: confirmado é confirmado' },
        { type: 'p', text: 'Depois de o `COMMIT` responder com sucesso, os dados sobrevivem à queda do processo, do sistema operativo e da energia.' },
        {
          type: 'list', items: [
            '**Sem ela:** o cliente vê "pagamento aceite", a máquina reinicia e o pagamento nunca existiu.',
            '**Como é garantida:** com um registo escrito antes dos dados, o *write-ahead log* (WAL; no InnoDB chama-se *redo log*).',
          ],
        },
        {
          type: 'steps', items: [
            { title: 'Alterar em memória', text: 'As páginas das tabelas são alteradas em RAM. Escrevê-las logo no disco seria lento, porque estão espalhadas.' },
            { title: 'Descrever a alteração no WAL', text: 'A alteração é acrescentada ao fim de um ficheiro sequencial, o que é rápido.' },
            { title: 'Forçar o disco no COMMIT', text: 'A base de dados chama `fsync`, que obriga o sistema operativo a passar o WAL da cache para o armazenamento. Só depois responde que correu bem.' },
            { title: 'Escrever as tabelas mais tarde', text: 'As páginas alteradas vão para o disco em segundo plano, num *checkpoint*.' },
            { title: 'Recuperar depois de uma queda', text: 'No arranque, a base de dados relê o WAL, refaz o que foi confirmado e ignora o que não foi.' },
          ],
        },
        { type: 'p', text: 'Podes provocar a queda tu próprio. Este programa confirma um movimento, começa outro e mata-se com `SIGKILL` (funciona em macOS e Linux), sem qualquer hipótese de fazer limpeza:' },
        {
          type: 'code', lang: 'python', caption: 'queda.py',
          code: `import os, sqlite3, subprocess, sys, tempfile

ficheiro = os.path.join(tempfile.mkdtemp(), "banco.db")

programa = """
import os, signal, sqlite3, sys
bd = sqlite3.connect(sys.argv[1], autocommit=True)
bd.execute("CREATE TABLE movimentos (nota TEXT)")
bd.execute("BEGIN")
bd.execute("INSERT INTO movimentos VALUES ('confirmado')")
bd.execute("COMMIT")
bd.execute("BEGIN")
bd.execute("INSERT INTO movimentos VALUES ('a meio')")
os.kill(os.getpid(), signal.SIGKILL)     # morte súbita, sem limpeza
"""
fim = subprocess.run([sys.executable, "-c", programa, ficheiro])
print("processo terminou com", fim.returncode)
print(sqlite3.connect(ficheiro).execute("SELECT nota FROM movimentos").fetchall())`,
        },
        {
          type: 'code', lang: 'text', caption: 'saída',
          code: `processo terminou com -9
[('confirmado',)]`,
        },
        { type: 'p', text: 'O que foi confirmado está lá; o que ficou a meio desapareceu. É atomicidade e durabilidade numa só experiência. (Matar o processo não simula uma falha de energia: para essa, quem protege é o `fsync`.)' },
        { type: 'h', text: 'A durabilidade paga-se em cada COMMIT' },
        { type: 'p', text: 'Esperar pelo disco é das partes mais lentas de uma escrita. Medimos 2000 inserções num ficheiro SQLite, num portátil com SSD:' },
        {
          type: 'table',
          head: ['Estratégia', 'Commits', 'Tempo medido'],
          rows: [
            ['Um commit por linha (autocommit)', '2000', '1,591 s'],
            ['Um `BEGIN` antes e um `COMMIT` no fim', '1', '0,005 s'],
          ],
          caption: 'Os valores variam muito com o disco e com o motor. O que interessa é a desproporção.',
        },
        { type: 'callout', tone: 'tip', title: 'Relaxar a durabilidade de forma consciente', text: 'No PostgreSQL, `synchronous_commit = off` faz o `COMMIT` responder sem esperar pelo disco. Numa queda podes perder as últimas transações, mas a base de dados não fica corrompida. Serve para métricas ou registos de navegação, nunca para pagamentos. Já `fsync = off` é outra conversa: pode corromper a base de dados inteira.' },
        { type: 'callout', tone: 'info', title: 'Durável não é o mesmo que ter cópias de segurança', text: 'O WAL protege contra quedas. Não protege contra um disco avariado nem contra um `DELETE` sem `WHERE` que foi confirmado com toda a durabilidade. Para isso existem réplicas e *backups*.' },
      ],
    },
    {
      id: 'commit-rollback',
      title: 'COMMIT, ROLLBACK e SAVEPOINT',
      blocks: [
        {
          type: 'table',
          head: ['Instrução', 'O que faz', 'Quando usar'],
          rows: [
            ['`BEGIN` ou `START TRANSACTION`', 'Abre a transação', 'Antes da primeira operação do grupo'],
            ['`COMMIT`', 'Confirma tudo, torna visível às outras sessões e liberta os bloqueios', 'Quando todas as operações correram bem'],
            ['`ROLLBACK`', 'Desfaz tudo e liberta os bloqueios', 'Quando algo falhou, ou quando só estavas a experimentar'],
            ['`SAVEPOINT nome`', 'Marca um ponto intermédio', 'Antes de um passo que pode falhar sem estragar o resto'],
            ['`ROLLBACK TO nome`', 'Desfaz até à marca; a transação continua aberta', 'Quando esse passo falhou'],
            ['`RELEASE nome`', 'Esquece a marca e mantém o trabalho', 'Quando esse passo correu bem'],
          ],
        },
        { type: 'h', text: 'ROLLBACK como rede de segurança' },
        { type: 'p', text: 'Vais corrigir dados à mão em produção? Abre uma transação, vê o resultado e só depois decides:' },
        {
          type: 'code', lang: 'sql', caption: 'correção manual sem sustos',
          code: `BEGIN;

UPDATE encomendas SET estado = 'cancelada'
WHERE estado = 'pendente' AND criada_em < '2026-01-01';
-- A ferramenta diz quantas linhas alterou. Esperavas 12 e foram 48 000?

ROLLBACK;   -- nada aconteceu
-- Se o número estiver certo: COMMIT;`,
        },
        { type: 'callout', tone: 'warn', text: 'Enquanto decides, as linhas alteradas estão bloqueadas para todos os outros. Esta técnica é para segundos, não para ires almoçar com a transação aberta.' },
        { type: 'h', text: 'SAVEPOINT: desfazer só uma parte' },
        { type: 'p', text: 'Caso real: importar um CSV de clientes. Uma linha com email repetido não deve deitar fora as outras dez mil, mas também não queres um commit por linha.' },
        {
          type: 'code', lang: 'python', caption: 'savepoint.py',
          code: `import sqlite3

bd = sqlite3.connect(":memory:", autocommit=True)   # controlamos nós o BEGIN
bd.execute("CREATE TABLE clientes (email TEXT PRIMARY KEY)")

linhas = ["ana@x.pt", "rui@x.pt", "ana@x.pt", "eva@x.pt"]   # um duplicado

bd.execute("BEGIN")
for email in linhas:
    bd.execute("SAVEPOINT linha")
    try:
        bd.execute("INSERT INTO clientes VALUES (?)", (email,))
    except sqlite3.IntegrityError as erro:
        bd.execute("ROLLBACK TO linha")      # desfaz só esta linha
        print("ignorado:", email, "->", erro)
    bd.execute("RELEASE linha")
bd.execute("COMMIT")

print([e for (e,) in bd.execute("SELECT email FROM clientes ORDER BY email")])`,
        },
        {
          type: 'code', lang: 'text', caption: 'saída',
          code: `ignorado: ana@x.pt -> UNIQUE constraint failed: clientes.email
['ana@x.pt', 'eva@x.pt', 'rui@x.pt']`,
        },
        { type: 'h', text: 'Um erro a meio: nem todos os motores reagem igual' },
        {
          type: 'list', items: [
            'No **PostgreSQL**, qualquer erro aborta a transação. Tudo o que vier a seguir é recusado com `current transaction is aborted, commands ignored until end of transaction block`, até fazeres `ROLLBACK` (ou `ROLLBACK TO` um savepoint). Se fizeres `COMMIT`, ele responde `ROLLBACK`.',
            'No **MySQL** e no **SQLite**, um erro de restrição normalmente desfaz só essa instrução e a transação continua aberta. Se ignorares o erro e fizeres `COMMIT`, confirmas o resto, que é um trabalho a meio.',
          ],
        },
        { type: 'p', text: 'A regra que funciona em todos: **apanhou um erro que não sabe tratar, faz ROLLBACK**. O `SAVEPOINT` é a forma portável de dizer "este erro eu sei tratar".' },
        { type: 'callout', tone: 'info', title: 'E o DDL?', text: 'No PostgreSQL podes pôr `CREATE TABLE` e `ALTER TABLE` dentro de uma transação e desfazê-los com `ROLLBACK`, o que torna as migrações muito mais seguras. No MySQL, essas instruções fazem um `COMMIT` implícito: o que estava pendente fica confirmado sem tu pedires.' },
      ],
    },
    {
      id: 'autocommit',
      title: 'Autocommit: quem faz o COMMIT por ti',
      blocks: [
        { type: 'p', text: 'Em **autocommit**, cada instrução SQL é uma transação completa: se corre bem, é confirmada de imediato. Não existe "fora de uma transação"; existe apenas "uma transação por instrução".' },
        {
          type: 'code', lang: 'sql', caption: 'o mesmo código, dois significados',
          code: `-- Com autocommit: duas transações. Se a segunda falhar, a primeira FICA.
UPDATE contas SET saldo = saldo - 100 WHERE id = 1;
UPDATE contas SET saldo = saldo + 100 WHERE id = 2;

-- Transação explícita: uma só. O autocommit fica suspenso até ao COMMIT.
BEGIN;
UPDATE contas SET saldo = saldo - 100 WHERE id = 1;
UPDATE contas SET saldo = saldo + 100 WHERE id = 2;
COMMIT;`,
        },
        { type: 'h', text: 'A configuração por omissão depende da ferramenta' },
        {
          type: 'table',
          head: ['Ferramenta', 'Por omissão', 'Como controlas a transação'],
          rows: [
            ['`psql` (PostgreSQL)', 'Autocommit **ligado**', '`BEGIN` ... `COMMIT`'],
            ['`mysql` (MySQL)', 'Autocommit **ligado**', '`START TRANSACTION` ... `COMMIT`'],
            ['JDBC (Java)', 'Autocommit **ligado**', '`conn.setAutoCommit(false)` e depois `conn.commit()`'],
            ['psycopg (Python + PostgreSQL)', 'Autocommit **desligado**', 'A primeira instrução abre a transação; tens de chamar `conn.commit()`'],
            ['`sqlite3` (Python)', 'Abre transação antes de `INSERT`, `UPDATE` e `DELETE`', '`conn.commit()`; desde o Python 3.12 há o parâmetro `autocommit`'],
            ['Spring (Java)', 'Autocommit do JDBC, salvo com `@Transactional`', 'O Spring faz commit no fim do método, ou rollback se sair uma exceção não verificada'],
          ],
        },
        { type: 'p', text: 'Esta diferença gera um clássico: "funciona no `psql`, mas o meu script Python não grava nada". O script não falhou. Ninguém lhe pediu o `commit()`.' },
        {
          type: 'code', lang: 'python', caption: 'autocommit.py',
          code: `import os, sqlite3, tempfile

ficheiro = os.path.join(tempfile.mkdtemp(), "loja.db")

def contar():
    leitor = sqlite3.connect(ficheiro)
    n = leitor.execute("SELECT count(*) FROM pedidos").fetchone()[0]
    leitor.close()
    return n

a = sqlite3.connect(ficheiro, autocommit=True)
a.execute("CREATE TABLE pedidos (id INTEGER PRIMARY KEY)")
a.execute("INSERT INTO pedidos VALUES (1)")
print("com autocommit, outra ligação vê:", contar())
a.close()

b = sqlite3.connect(ficheiro, autocommit=False)
b.execute("INSERT INTO pedidos VALUES (2)")
print("sem autocommit, antes do commit:", contar())
b.close()                       # esquecemo-nos do commit()
print("depois de fechar a ligação:", contar())`,
        },
        {
          type: 'code', lang: 'text', caption: 'saída: o pedido 2 perdeu-se sem nenhum erro',
          code: `com autocommit, outra ligação vê: 1
sem autocommit, antes do commit: 1
depois de fechar a ligação: 1`,
        },
        { type: 'h', text: 'O padrão correto em JDBC' },
        {
          type: 'code', lang: 'java', caption: 'commit no fim, rollback em qualquer falha',
          code: `try (Connection conn = dataSource.getConnection()) {
    conn.setAutoCommit(false);
    try {
        debitar(conn, origem, valor);      // usam todos a MESMA ligação
        creditar(conn, destino, valor);
        conn.commit();
    } catch (SQLException | RuntimeException e) {
        conn.rollback();
        throw e;                           // não engolir o erro
    }
}`,
        },
        { type: 'p', text: 'A transação pertence à **ligação**. Se `creditar` for buscar outra ligação à *pool*, está noutra transação e o `rollback` não lhe toca. Com Spring, `@Transactional` trata deste código repetitivo (ver o módulo *Spring Boot*).' },
        { type: 'h', text: 'Três erros que aparecem em produção' },
        {
          type: 'steps', items: [
            { title: 'A transação esquecida aberta', text: 'Alguém fez `BEGIN`, um `UPDATE`, e foi embora. As linhas ficam bloqueadas e quem as quiser alterar fica à espera. No PostgreSQL aparece como `idle in transaction` em `pg_stat_activity`, e ainda impede o `VACUUM` de limpar versões antigas. Protege-te com `idle_in_transaction_session_timeout`.' },
            { title: 'A chamada HTTP dentro da transação', text: 'Abres a transação, descontas o stock e chamas o serviço de pagamentos, que demora 8 segundos. Durante esse tempo o produto está bloqueado e uma ligação da *pool* está ocupada. Com 10 ligações, 10 clientes lentos param o site. E se fizeres rollback, o pagamento externo não volta atrás.' },
            { title: 'A transação gigante', text: 'Apagar 50 milhões de linhas num só `DELETE` segura bloqueios durante muito tempo e, se falhar no fim, desfaz tudo. Apaga em lotes de alguns milhares, com um commit por lote.' },
          ],
        },
        {
          type: 'code', lang: 'text', caption: 'pagamento sem segurar a transação',
          code: `1. Transação curta:  criar encomenda "pendente", reservar stock   -> COMMIT
2. Sem transação:    chamar o serviço de pagamentos (com Idempotency-Key)
3. Transação curta:  marcar "paga", ou cancelar e devolver stock  -> COMMIT

Se o processo morrer entre 1 e 3, uma tarefa periódica procura
encomendas "pendentes" antigas e pergunta ao serviço o que aconteceu.`,
        },
      ],
    },
    {
      id: 'anomalias',
      title: 'O que corre mal sem isolamento suficiente',
      blocks: [
        { type: 'p', text: 'Cada nível de isolamento define-se pelas **anomalias** que deixa passar. Vamos ver cinco. Lê as tabelas de cima para baixo: cada linha é um instante, com duas sessões abertas ao mesmo tempo.' },
        { type: 'h', text: '1. Leitura suja (dirty read)' },
        { type: 'p', text: 'Ler dados que outra transação ainda não confirmou, e que pode nunca vir a confirmar.' },
        {
          type: 'table',
          head: ['Instante', 'Sessão A', 'Sessão B'],
          rows: [
            ['1', '`UPDATE contas SET saldo = 1000000 WHERE id = 1`', ''],
            ['2', '', '`SELECT saldo` devolve 1000000'],
            ['3', '`ROLLBACK` (era um engano)', ''],
            ['4', '', 'Aprova um crédito com base num saldo que nunca existiu'],
          ],
        },
        { type: 'h', text: '2. Leitura não repetível (non-repeatable read)' },
        { type: 'p', text: 'Ler a **mesma linha** duas vezes na mesma transação e obter valores diferentes, porque alguém a alterou e confirmou no meio.' },
        {
          type: 'table',
          head: ['Instante', 'Sessão A (relatório)', 'Sessão B (transferência)'],
          rows: [
            ['1', 'Lê a conta 1: 100 €', ''],
            ['2', '', 'Move 50 € da conta 1 para a conta 2, `COMMIT`'],
            ['3', 'Lê a conta 2: 150 € (tinha 100 €)', ''],
            ['4', 'Total: 250 €. Na realidade, sempre houve 200 €', ''],
          ],
          caption: 'Esta variante, com duas linhas relacionadas, chama-se read skew. É a causa habitual de relatórios que não batem certo.',
        },
        { type: 'h', text: '3. Leitura fantasma (phantom read)' },
        { type: 'p', text: 'Repetir a mesma **pesquisa** e aparecerem ou desaparecerem linhas. Não mudou uma linha que já tinhas lido: mudou o conjunto.' },
        {
          type: 'table',
          head: ['Instante', 'Sessão A', 'Sessão B'],
          rows: [
            ['1', '`SELECT count(*) ... WHERE dia = 5` devolve 9', ''],
            ['2', '', '`INSERT` de mais uma reserva para o dia 5, `COMMIT`'],
            ['3', 'A mesma consulta devolve 10', ''],
          ],
        },
        { type: 'h', text: '4. Atualização perdida (lost update)' },
        { type: 'p', text: 'Duas transações leem o mesmo valor, calculam na aplicação e escrevem. A segunda apaga o trabalho da primeira. É o *ler, calcular, escrever* do módulo 21, agora em SQL, e é provavelmente a anomalia mais comum em aplicações reais.' },
        {
          type: 'table',
          head: ['Instante', 'Ana', 'Rui'],
          rows: [
            ['1', 'Lê stock: 10', ''],
            ['2', '', 'Lê stock: 10'],
            ['3', 'Escreve 9', ''],
            ['4', '', 'Escreve 9'],
            ['5', 'Foram vendidas 2 unidades e o stock só desceu 1', ''],
          ],
        },
        { type: 'h', text: '5. Escrita enviesada (write skew)' },
        { type: 'p', text: 'A mais traiçoeira. Duas transações leem os mesmos dados, mas escrevem em linhas **diferentes**. Cada uma, sozinha, respeita a regra. Juntas, quebram-na. Exemplo clássico: num hospital tem de haver sempre pelo menos um médico de serviço.' },
        {
          type: 'table',
          head: ['Instante', 'Dra. Alice', 'Dr. Bruno'],
          rows: [
            ['1', 'Conta médicos de serviço: 2', ''],
            ['2', '', 'Conta médicos de serviço: 2'],
            ['3', 'Há outro, posso sair: altera a **sua** linha', ''],
            ['4', '', 'Há outro, posso sair: altera a **sua** linha'],
            ['5', '`COMMIT`', '`COMMIT`'],
            ['6', 'Médicos de serviço: 0', ''],
          ],
        },
        { type: 'p', text: 'Não há conflito de bloqueios, porque ninguém tocou na mesma linha. O mesmo padrão aparece em reservas de salas sobrepostas, limites de despesas por equipa e nomes de utilizador únicos verificados com um `SELECT` antes do `INSERT`.' },
        { type: 'callout', tone: 'trap', title: 'Verificar e depois agir', text: 'Sempre que o código faz um `SELECT` para decidir e uma escrita a seguir, há uma janela entre os dois. Estar dentro de uma transação **não** fecha essa janela por si só: depende do nível de isolamento ou de um bloqueio.' },
      ],
    },
    {
      id: 'niveis',
      title: 'Os quatro níveis de isolamento',
      blocks: [
        { type: 'p', text: 'A norma SQL define quatro níveis. Quanto mais alto, menos anomalias, e mais esperas ou transações recusadas.' },
        {
          type: 'table',
          head: ['Nível', 'Leitura suja', 'Não repetível', 'Fantasma'],
          rows: [
            ['**READ UNCOMMITTED**', 'Possível', 'Possível', 'Possível'],
            ['**READ COMMITTED**', 'Impedida', 'Possível', 'Possível'],
            ['**REPEATABLE READ**', 'Impedida', 'Impedida', 'Possível'],
            ['**SERIALIZABLE**', 'Impedida', 'Impedida', 'Impedida'],
          ],
          caption: 'O que a norma SQL exige. É um mínimo: cada motor pode dar mais do que isto.',
        },
        { type: 'h', text: 'O mesmo nome, comportamentos diferentes' },
        {
          type: 'table',
          head: ['', 'PostgreSQL', 'MySQL (InnoDB)'],
          rows: [
            ['**Nível por omissão**', '`READ COMMITTED`', '`REPEATABLE READ`'],
            ['**READ UNCOMMITTED**', 'Comporta-se como `READ COMMITTED`: nunca há leituras sujas', 'Permite mesmo leituras sujas'],
            ['**READ COMMITTED**', 'Cada instrução vê o que estava confirmado quando **ela** começou', 'Igual: cada leitura usa uma fotografia nova'],
            ['**REPEATABLE READ**', 'Uma fotografia para toda a transação. Também não há fantasmas', 'Fotografia criada na primeira leitura. As leituras com bloqueio trancam os intervalos (*gap locks*)'],
            ['**Atualização perdida em REPEATABLE READ**', 'Detetada: a segunda escrita falha com erro', '**Não** detetada no padrão ler, calcular, escrever'],
            ['**SERIALIZABLE**', 'Não faz esperar pelas leituras: deteta dependências perigosas e aborta uma das transações', 'Com o autocommit desligado, os `SELECT` normais passam a bloquear como `FOR SHARE`'],
          ],
        },
        { type: 'callout', tone: 'warn', title: 'Não mudes de motor às cegas', text: 'Uma aplicação que em PostgreSQL recebia um erro em `REPEATABLE READ` pode, em MySQL, perder atualizações em silêncio com o mesmo nível. Há ainda outro pormenor do InnoDB: dentro da transação, o `SELECT` normal lê a fotografia, mas o `UPDATE` trabalha sobre os dados confirmados **mais recentes**. Os dois podem não concordar.' },
        { type: 'h', text: 'A fotografia, vista a funcionar' },
        { type: 'p', text: 'O SQLite em modo WAL também dá a cada transação uma fotografia dos dados, por isso serve para ver o efeito com duas ligações reais no mesmo programa:' },
        {
          type: 'code', lang: 'python', caption: 'instantaneo.py',
          code: `import os, sqlite3, tempfile

ficheiro = os.path.join(tempfile.mkdtemp(), "banco.db")
a = sqlite3.connect(ficheiro, autocommit=True)
b = sqlite3.connect(ficheiro, autocommit=True)
a.execute("PRAGMA journal_mode = WAL")
a.execute("CREATE TABLE contas (id INTEGER PRIMARY KEY, saldo INTEGER)")
a.execute("INSERT INTO contas VALUES (1, 100)")

saldo = lambda bd: bd.execute("SELECT saldo FROM contas WHERE id = 1").fetchone()[0]

a.execute("BEGIN")
print("A lê:", saldo(a))
b.execute("UPDATE contas SET saldo = 50 WHERE id = 1")   # B confirma logo
print("A volta a ler:", saldo(a), "| B vê:", saldo(b))
try:
    a.execute("UPDATE contas SET saldo = saldo - 10 WHERE id = 1")
except sqlite3.OperationalError as erro:
    print("A tenta escrever:", erro, "|", erro.sqlite_errorname)
a.execute("ROLLBACK")
print("A, em nova transação:", saldo(a))`,
        },
        {
          type: 'code', lang: 'text', caption: 'saída (SQLite 3.49.1)',
          code: `A lê: 100
A volta a ler: 100 | B vê: 50
A tenta escrever: database is locked | SQLITE_BUSY_SNAPSHOT
A, em nova transação: 50`,
        },
        { type: 'p', text: 'A leitura repetiu-se sem surpresas, mas a escrita foi recusada: A estava a decidir com base numa fotografia já ultrapassada. O PostgreSQL faz o equivalente em `REPEATABLE READ`, com outra mensagem:' },
        {
          type: 'code', lang: 'text', caption: 'erros documentados do PostgreSQL (SQLSTATE 40001)',
          code: `REPEATABLE READ:
  ERROR:  could not serialize access due to concurrent update

SERIALIZABLE:
  ERROR:  could not serialize access due to read/write dependencies
          among transactions`,
        },
        { type: 'h', text: 'Escolher o nível' },
        {
          type: 'code', lang: 'sql',
          code: `-- PostgreSQL: só para esta transação
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT sum(saldo) FROM contas;
SELECT count(*) FROM movimentos;   -- mesma fotografia que a linha anterior
COMMIT;

-- MySQL: define-se antes de abrir a transação
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
START TRANSACTION;`,
        },
        {
          type: 'table',
          head: ['Situação', 'Escolha', 'Porquê'],
          rows: [
            ['CRUD normal: criar, editar, listar', '`READ COMMITTED`', 'Simples e sem erros de serialização. Protege os pontos sensíveis um a um'],
            ['Relatório ou exportação com várias consultas', '`REPEATABLE READ`, só de leitura', 'Todas as consultas veem o mesmo instante'],
            ['Descontar stock ou saldo', '`READ COMMITTED` com `UPDATE` atómico', 'Uma única instrução resolve, sem subir o nível'],
            ['Regras que envolvem várias linhas (turnos, salas, limites)', '`SERIALIZABLE` com repetição, ou um bloqueio explícito', 'É o caso do write skew'],
          ],
        },
      ],
    },
    {
      id: 'conflitos',
      title: 'Na prática: bloqueios, deadlocks e repetição',
      blocks: [
        { type: 'p', text: 'Subir o nível de isolamento não é a única ferramenta, e muitas vezes não é a melhor. Por ordem de preferência:' },
        { type: 'h', text: '1. Deixar a base de dados fazer a conta' },
        {
          type: 'code', lang: 'sql', caption: 'uma instrução, sem janela entre ler e escrever',
          code: `UPDATE produtos SET stock = stock - 1
WHERE id = 7 AND stock >= 1;
-- 1 linha alterada: vendido.   0 linhas: esgotado.`,
        },
        { type: 'p', text: 'Duas compras simultâneas fazem fila no bloqueio da linha, e a segunda já vê o stock atualizado. Da mesma forma, para impedir duplicados, usa uma restrição `UNIQUE` em vez de um `SELECT` prévio.' },
        { type: 'h', text: '2. Bloqueio pessimista: SELECT ... FOR UPDATE' },
        { type: 'p', text: 'Quando a decisão é demasiado complexa para caber num `UPDATE`, tranca primeiro e decide depois. Chama-se pessimista porque assume que vai haver conflito.' },
        {
          type: 'code', lang: 'sql', caption: 'médicos de serviço, sem write skew',
          code: `BEGIN;
-- Tranca TODAS as linhas em que a decisão se baseia
SELECT id FROM medicos WHERE de_servico ORDER BY id FOR UPDATE;
-- A aplicação conta as linhas. Só continua se houver pelo menos 2.
UPDATE medicos SET de_servico = false WHERE id = 1;
COMMIT;`,
        },
        { type: 'p', text: 'O segundo médico fica à espera na primeira linha e, quando avança, já só encontra um. Duas variantes úteis: `NOWAIT` dá erro em vez de esperar, e `SKIP LOCKED` salta as linhas ocupadas, o que permite a vários *workers* tirar tarefas da mesma tabela sem se atropelarem.' },
        {
          type: 'code', lang: 'sql', caption: 'fila de tarefas com vários workers',
          code: `BEGIN;
SELECT id, dados FROM tarefas
WHERE estado = 'pendente'
ORDER BY id
LIMIT 1
FOR UPDATE SKIP LOCKED;
-- processar, marcar como feita
COMMIT;`,
        },
        { type: 'callout', tone: 'warn', title: 'FOR UPDATE não tranca o que não existe', text: 'Se a regra é "não pode haver outra reserva para esta sala", não há nenhuma linha para trancar. Tranca a linha da **sala**, usa uma restrição (`UNIQUE`, ou `EXCLUDE` no PostgreSQL para intervalos) ou usa `SERIALIZABLE`.' },
        { type: 'h', text: '3. Bloqueio otimista: uma coluna de versão' },
        { type: 'p', text: 'Quando uma pessoa abre um formulário e só grava cinco minutos depois, não podes ter uma transação aberta esse tempo todo. Lê a versão, e ao gravar exige que seja a mesma. O programa compara as três abordagens com duas ligações:' },
        {
          type: 'code', lang: 'python', caption: 'perdida.py',
          code: `import os, sqlite3, tempfile

ficheiro = os.path.join(tempfile.mkdtemp(), "loja.db")
ana = sqlite3.connect(ficheiro, autocommit=True)
rui = sqlite3.connect(ficheiro, autocommit=True)
ana.execute("CREATE TABLE produtos (id INTEGER PRIMARY KEY, stock INTEGER, versao INTEGER)")
ana.execute("INSERT INTO produtos VALUES (1, 10, 1)")

def ler(bd):
    return bd.execute("SELECT stock, versao FROM produtos WHERE id = 1").fetchone()

# 1. Ler, calcular na aplicação, escrever: perde-se uma venda
a, _ = ler(ana)
r, _ = ler(rui)
ana.execute("UPDATE produtos SET stock = ? WHERE id = 1", (a - 1,))
rui.execute("UPDATE produtos SET stock = ? WHERE id = 1", (r - 1,))
print("ingénuo, 2 vendas:", ler(ana)[0])

# 2. Deixar a base de dados fazer a conta
ana.execute("UPDATE produtos SET stock = 10")
for bd in (ana, rui):
    bd.execute("UPDATE produtos SET stock = stock - 1 WHERE id = 1 AND stock >= 1")
print("UPDATE atómico, 2 vendas:", ler(ana)[0])

# 3. Bloqueio otimista: só escreve se ninguém mexeu desde a leitura
ana.execute("UPDATE produtos SET stock = 10, versao = 1")
sql = "UPDATE produtos SET stock = ?, versao = versao + 1 WHERE id = 1 AND versao = ?"
a, va = ler(ana)
r, vr = ler(rui)
print("otimista, Ana alterou", ana.execute(sql, (a - 1, va)).rowcount, "linha(s)")
print("otimista, Rui alterou", rui.execute(sql, (r - 1, vr)).rowcount, "linha(s)")`,
        },
        {
          type: 'code', lang: 'text', caption: 'saída',
          code: `ingénuo, 2 vendas: 9
UPDATE atómico, 2 vendas: 8
otimista, Ana alterou 1 linha(s)
otimista, Rui alterou 0 linha(s)`,
        },
        { type: 'p', text: 'Zero linhas alteradas significa "alguém mexeu entretanto". A aplicação mostra "este registo foi alterado por outra pessoa" ou relê e tenta de novo. Em JPA, é exatamente isto que a anotação `@Version` faz.' },
        {
          type: 'table',
          head: ['Otimista quando…', 'Pessimista quando…'],
          rows: [
            ['Os conflitos são raros', 'Muita gente disputa a mesma linha'],
            ['Há uma pessoa a pensar entre ler e gravar', 'A transação é curta e toda feita pelo servidor'],
            ['Os dados passam por uma API sem estado', 'Repetir o trabalho sai caro'],
            ['Repetir ou avisar o utilizador é aceitável', 'Preferes fazer esperar a fazer falhar'],
          ],
        },
        { type: 'h', text: 'Deadlock: cada um à espera do outro' },
        {
          type: 'table',
          head: ['Instante', 'Sessão A (1 para 2)', 'Sessão B (2 para 1)'],
          rows: [
            ['1', 'Tranca a conta 1', ''],
            ['2', '', 'Tranca a conta 2'],
            ['3', 'Quer a conta 2: espera por B', ''],
            ['4', '', 'Quer a conta 1: espera por A'],
            ['5', 'Nenhuma pode avançar', 'A base de dados aborta uma das duas'],
          ],
        },
        { type: 'p', text: 'A base de dados deteta o ciclo e sacrifica uma transação: SQLSTATE `40P01` no PostgreSQL, erro `1213` no MySQL. A prevenção é simples: **trancar sempre pela mesma ordem**, por exemplo por `id` crescente, seja qual for o sentido da transferência.' },
        { type: 'h', text: 'Repetir a transação inteira' },
        { type: 'p', text: 'Em `SERIALIZABLE` e `REPEATABLE READ`, uma transação recusada com `40001` não é um bug: é o mecanismo a funcionar. O que se espera da aplicação é que volte a tentar **desde o início**, incluindo as leituras, porque a decisão anterior foi tomada com dados velhos.' },
        {
          type: 'code', lang: 'python', caption: 'repetição com psycopg 3',
          code: `import random, time
import psycopg
from psycopg import errors

def com_repeticao(conn, trabalho, tentativas=5):
    conn.isolation_level = psycopg.IsolationLevel.SERIALIZABLE
    for n in range(tentativas):
        try:
            with conn.transaction():      # commit no fim, rollback se falhar
                return trabalho(conn)     # relê tudo de cada vez
        except (errors.SerializationFailure, errors.DeadlockDetected):
            if n == tentativas - 1:
                raise
            # espera crescente e aleatória, para não chocarem outra vez
            time.sleep(0.05 * 2 ** n * random.random())`,
        },
        { type: 'callout', tone: 'trap', title: 'O que repetes tem de poder ser repetido', text: 'Se `trabalho` enviar um email ou cobrar um cartão, cinco tentativas podem ser cinco cobranças. Efeitos externos ficam fora da transação, depois do `COMMIT`. Uma técnica comum é gravar a mensagem numa tabela na mesma transação e ter outro processo a enviá-la (padrão *outbox*).' },
        {
          type: 'callout', tone: 'key', title: 'O resumo do módulo',
          text: 'Transações curtas, sem chamadas externas lá dentro. Regras no esquema sempre que couberem. `UPDATE` atómico antes de bloqueios, e bloqueios sempre pela mesma ordem. `SERIALIZABLE` quando a regra envolve várias linhas. E código que sabe repetir quando a base de dados diz que não.',
        },
      ],
    },
  ],
  quiz: [
    {
      id: 'q1', prompt: 'O servidor fica sem energia depois do primeiro de dois `UPDATE` de uma transação ainda sem `COMMIT`. O que encontras ao reiniciar?',
      options: ['Nenhuma das duas alterações', 'O primeiro `UPDATE` aplicado', 'As duas alterações, recuperadas do WAL', 'A tabela bloqueada até alguém fazer `ROLLBACK`'],
      answer: 0, explain: 'É a atomicidade: sem `COMMIT`, nada conta. Na recuperação, o WAL serve para refazer o que foi confirmado, e o resto é ignorado.',
    },
    {
      id: 'q2', prompt: 'Uma transação debita 100 € numa conta e, por um bug, credita só 90 € na outra. Todas as restrições são respeitadas. O que acontece no `COMMIT`?',
      options: ['Falha, porque viola a atomicidade', 'Falha, porque viola a consistência', 'É confirmado sem erro', 'Fica suspenso até o valor ser corrigido'],
      answer: 2, explain: 'A base de dados só conhece as regras declaradas no esquema. A igualdade entre débito e crédito é uma regra de negócio que a tua transação tinha de respeitar.',
    },
    {
      id: 'q3', prompt: 'Para que serve escrever no WAL e fazer `fsync` antes de responder ao `COMMIT`?',
      options: ['Para impedir leituras sujas', 'Para que o que foi confirmado sobreviva a uma queda', 'Para dispensar cópias de segurança', 'Para evitar deadlocks entre escritas'],
      answer: 1, explain: 'É o mecanismo da durabilidade. Não substitui backups: um disco avariado ou um `DELETE` errado já confirmado não se recuperam assim.',
    },
    {
      id: 'q4', prompt: 'Um script Python com psycopg faz um `INSERT` sem erros, mas a linha não aparece na tabela. Qual é a causa mais provável?',
      options: ['O nível de isolamento é demasiado baixo', 'O `INSERT` violou uma restrição em silêncio', 'O PostgreSQL só grava no próximo checkpoint', 'Faltou chamar `conn.commit()`'],
      answer: 3, explain: 'O psycopg trabalha com autocommit desligado por omissão. Ao fechar a ligação sem commit, a transação é desfeita e nenhum erro é lançado.',
    },
    {
      id: 'q5', prompt: 'Durante uma importação, uma linha em dez mil falha. Queres manter as outras, com um único `COMMIT` no fim. O que usas?',
      options: ['Nível `SERIALIZABLE`', 'Um `SAVEPOINT` antes de cada linha', 'Autocommit ligado', '`SELECT ... FOR UPDATE` em cada linha'],
      answer: 1, explain: 'O `ROLLBACK TO` desfaz só o trabalho desde a marca e a transação continua. Com autocommit terias dez mil commits em vez de um.',
    },
    {
      id: 'q6', prompt: 'Qual destas situações é um write skew?',
      options: ['Ler um saldo que outra transação ainda não confirmou', 'Ler a mesma linha duas vezes e obter valores diferentes', 'Dois médicos saem de serviço ao mesmo tempo, cada um alterando apenas a sua linha', 'Duas vendas gravam o mesmo valor de stock por cima uma da outra'],
      answer: 2, explain: 'No write skew, as transações leem os mesmos dados mas escrevem em linhas diferentes, por isso não há conflito de bloqueios. A última opção é uma atualização perdida.',
    },
    {
      id: 'q7', prompt: 'Qual é o nível de isolamento por omissão no PostgreSQL e no MySQL (InnoDB), por esta ordem?',
      options: ['`READ COMMITTED` e `REPEATABLE READ`', '`REPEATABLE READ` e `READ COMMITTED`', '`SERIALIZABLE` nos dois', '`READ UNCOMMITTED` e `READ COMMITTED`'],
      answer: 0, explain: 'São diferentes, e mesmo os níveis com o mesmo nome não se comportam de forma igual. Confirma sempre na documentação do motor que usas.',
    },
    {
      id: 'q8', prompt: 'Recebes o erro `40001` (serialization failure) numa transação `SERIALIZABLE`. O que deve fazer a aplicação?',
      options: ['Repetir apenas a instrução que falhou', 'Baixar o nível para `READ COMMITTED` e continuar', 'Ignorar o erro, porque o `COMMIT` acaba por passar', 'Repetir a transação inteira, incluindo as leituras'],
      answer: 3, explain: 'As leituras anteriores podem já não ser válidas, por isso a decisão tem de ser refeita desde o início. É um resultado esperado neste nível, não um defeito.',
    },
    {
      id: 'q9', prompt: 'Porque é má ideia chamar um serviço de pagamentos dentro de uma transação aberta?',
      options: ['Porque o SQL não permite chamadas de rede', 'Porque obriga a usar `SERIALIZABLE`', 'Porque prende bloqueios e uma ligação durante a espera, e o `ROLLBACK` não desfaz o pagamento', 'Porque o autocommit confirma a transação assim que há tráfego de rede'],
      answer: 2, explain: 'A duração da transação passa a depender de um sistema externo. Usa duas transações curtas, com a chamada no meio e fora de ambas.',
    },
    {
      id: 'q10', prompt: 'Duas transferências cruzadas (1 para 2 e 2 para 1) entram em deadlock. Qual é a melhor prevenção?',
      options: ['Trancar sempre as contas por `id` crescente', 'Aumentar o tempo máximo de espera', 'Fazer um `COMMIT` entre o débito e o crédito', 'Desligar o autocommit'],
      answer: 0, explain: 'Com uma ordem fixa não se forma um ciclo de espera. Um commit no meio também evitaria o deadlock, mas destruía a atomicidade da transferência.',
    },
  ],
  exercises: [
    {
      id: 'e22-1', difficulty: 1, kind: 'input', title: 'O saldo final',
      statement: 'A conta 1 tem saldo 500. Corres, por esta ordem: `BEGIN`; `UPDATE contas SET saldo = saldo - 100 WHERE id = 1`; `SAVEPOINT s`; `UPDATE contas SET saldo = saldo - 200 WHERE id = 1`; `ROLLBACK TO s`; `COMMIT`. Qual é o saldo final?',
      accept: ['400'],
      hint: 'O `ROLLBACK TO` só desfaz o que aconteceu depois da marca, e não termina a transação.',
      solution: '400. O primeiro débito (500 - 100) foi feito antes do savepoint e mantém-se. O segundo, de 200, é desfeito pelo `ROLLBACK TO s`. O `COMMIT` confirma o que resta.',
    },
    {
      id: 'e22-2', difficulty: 1, kind: 'input', title: 'Que propriedade falhou?',
      statement: 'Um cliente recebe "pagamento confirmado", o servidor reinicia dois segundos depois e o pagamento já não está na base de dados. Que propriedade ACID não foi cumprida? Responde com uma palavra.',
      accept: ['durabilidade', 'd', 'durability'],
      hint: 'O `COMMIT` já tinha respondido com sucesso.',
      solution: 'Durabilidade. O que foi confirmado tem de sobreviver a uma queda. Uma causa possível é a base de dados estar configurada para não esperar pelo disco no `COMMIT`, como acontece com `synchronous_commit = off` no PostgreSQL.',
    },
    {
      id: 'e22-3', difficulty: 2, kind: 'input', title: 'Stock com atualização perdida',
      statement: 'O stock é 20. Três pedidos leem o stock ao mesmo tempo (todos veem 20), cada um vende 1 unidade, calcula o novo valor na aplicação e grava-o. Que valor fica na base de dados?',
      accept: ['19'],
      hint: 'Que valor grava cada um dos três?',
      solution: '19. Os três calculam 20 - 1 e gravam o mesmo valor: perderam-se duas atualizações, e o stock correto seria 17. Com `UPDATE produtos SET stock = stock - 1 WHERE id = ? AND stock >= 1`, cada pedido espera pelo anterior e parte do valor já atualizado.',
    },
    {
      id: 'e22-4', difficulty: 2, kind: 'open', title: 'Dá nome à anomalia',
      statement: 'Identifica a anomalia em cada caso e indica uma solução: (a) um relatório soma as vendas por região e depois o total geral, e os dois números não batem certo; (b) dois operadores abrem a mesma ficha de cliente, um altera o telefone, o outro a morada, e o telefone volta ao valor antigo; (c) duas pessoas reservam a mesma sala para horas sobrepostas, e ambas verificaram antes que estava livre.',
      hint: 'Em (b), pensa no que acontece quando o formulário grava todos os campos. Em (c), as duas escritas são linhas novas e diferentes.',
      solution: '(a) Leitura não repetível ou fantasma: entre as duas consultas, outras vendas foram confirmadas. Solução: correr as duas consultas numa transação `REPEATABLE READ`, para que vejam a mesma fotografia.\n\n(b) Atualização perdida: o segundo formulário gravou todos os campos, incluindo o telefone antigo. Solução: bloqueio otimista com uma coluna de versão, e avisar o segundo operador. Gravar só os campos alterados reduz o problema, mas não protege dois operadores que mexam no mesmo campo.\n\n(c) Write skew, na variante com inserções (fantasma). Solução: no PostgreSQL, uma restrição `EXCLUDE` sobre a sala e o intervalo. Em alternativa, trancar a linha da sala com `FOR UPDATE` antes de verificar, ou usar `SERIALIZABLE` com repetição.',
    },
    {
      id: 'e22-5', difficulty: 2, kind: 'open', title: 'Corrige este serviço',
      statement: 'Um endpoint de compra faz, por esta ordem: abre uma transação; lê o stock com `SELECT`; se for maior que zero, chama a API de pagamentos (até 10 segundos); faz `UPDATE produtos SET stock = ?` com o valor calculado na aplicação; envia o email de confirmação; faz `COMMIT`. Indica os problemas e propõe uma sequência melhor.',
      hint: 'Procura três coisas: a janela entre ler e escrever, o tempo que a transação fica aberta, e os efeitos que um `ROLLBACK` não desfaz.',
      solution: '**Problemas**\n\n1. Atualização perdida: o stock é lido, calculado na aplicação e gravado. Dois clientes podem comprar a última unidade.\n2. Transação longa: uma ligação da pool fica ocupada até 10 segundos por compra. Com uma pool pequena, o site para.\n3. Efeitos externos dentro da transação: se o `COMMIT` falhar, o cliente já foi cobrado e já recebeu o email.\n\n**Sequência proposta**\n\n1. Transação curta: `UPDATE produtos SET stock = stock - 1 WHERE id = ? AND stock >= 1`. Se alterar 0 linhas, responder "esgotado". Criar a encomenda como pendente. `COMMIT`.\n2. Fora de qualquer transação: chamar a API de pagamentos, com o id da encomenda como chave de idempotência.\n3. Transação curta: se foi pago, marcar a encomenda como paga e gravar o email a enviar numa tabela outbox. Se foi recusado, cancelar e devolver o stock. `COMMIT`.\n4. Um processo à parte envia os emails da outbox.\n5. Uma tarefa periódica trata as encomendas pendentes há demasiado tempo, perguntando à API de pagamentos qual foi o resultado.',
    },
    {
      id: 'e22-6', difficulty: 3, kind: 'open', title: 'Transferência à prova de tudo',
      statement: 'Escreve o SQL (PostgreSQL) de uma transferência entre duas contas que: não deixe o saldo negativo, não entre em deadlock com transferências cruzadas, fique registada num histórico, e não seja aplicada duas vezes se o cliente repetir o mesmo pedido por falha de rede.',
      hint: 'Para o último ponto, pensa numa restrição `UNIQUE` sobre um identificador gerado pelo cliente.',
      solution: '**Esquema**\n\nCREATE TABLE contas (\n  id          BIGINT PRIMARY KEY,\n  saldo_cents BIGINT NOT NULL CHECK (saldo_cents >= 0)\n);\nCREATE TABLE transferencias (\n  pedido_id   UUID PRIMARY KEY,   -- gerado pelo cliente\n  origem      BIGINT NOT NULL REFERENCES contas(id),\n  destino     BIGINT NOT NULL REFERENCES contas(id),\n  valor_cents BIGINT NOT NULL CHECK (valor_cents > 0),\n  criada_em   TIMESTAMPTZ NOT NULL DEFAULT now(),\n  CHECK (origem <> destino)\n);\n\n**Transação** (da conta 2 para a conta 1, 100 €)\n\nBEGIN;\nSELECT id FROM contas WHERE id IN (1, 2) ORDER BY id FOR UPDATE;\nINSERT INTO transferencias (pedido_id, origem, destino, valor_cents)\n  VALUES (:pedido_id, 2, 1, 10000);\nUPDATE contas SET saldo_cents = saldo_cents - 10000 WHERE id = 2;\nUPDATE contas SET saldo_cents = saldo_cents + 10000 WHERE id = 1;\nCOMMIT;\n\n**Porque funciona**\n\n1. Saldo: o `CHECK` rejeita o débito e a transação inteira é desfeita, incluindo o histórico.\n2. Deadlock: as contas são trancadas por `id` crescente, seja qual for o sentido. O `SELECT` vem antes do `INSERT`, porque a chave estrangeira também bloqueia as contas referidas.\n3. Histórico: está na mesma transação, por isso não há movimentos sem registo nem registos sem movimento.\n4. Repetição: o segundo pedido com o mesmo `pedido_id` viola a chave primária. A aplicação faz `ROLLBACK`, procura a transferência existente e responde com o resultado original.',
    },
    {
      id: 'e22-7', difficulty: 3, kind: 'open', title: 'Experimenta com duas sessões',
      statement: 'Abre dois terminais ligados à mesma base de dados PostgreSQL (o módulo *Docker* mostra como arrancar uma) e reproduz uma leitura não repetível em `READ COMMITTED`. Depois repete tudo em `REPEATABLE READ`, e tenta alterar na sessão A a linha que B alterou. Prevê o resultado antes de correres cada passo.',
      hint: 'Sessão A: `BEGIN`, `SELECT`, pausa, `SELECT`. Sessão B: um `UPDATE` com autocommit durante a pausa.',
      solution: '**Preparação**\n\nCREATE TABLE contas (id INT PRIMARY KEY, saldo INT);\nINSERT INTO contas VALUES (1, 100);\n\n**READ COMMITTED**\n\nA: BEGIN;\nA: SELECT saldo FROM contas WHERE id = 1;   -- 100\nB: UPDATE contas SET saldo = 50 WHERE id = 1;\nA: SELECT saldo FROM contas WHERE id = 1;   -- 50: a leitura mudou\nA: COMMIT;\n\n**REPEATABLE READ** (repõe primeiro o saldo em 100)\n\nA: BEGIN ISOLATION LEVEL REPEATABLE READ;\nA: SELECT saldo FROM contas WHERE id = 1;   -- 100\nB: UPDATE contas SET saldo = 50 WHERE id = 1;\nA: SELECT saldo FROM contas WHERE id = 1;   -- 100: a fotografia mantém-se\nA: UPDATE contas SET saldo = saldo - 10 WHERE id = 1;\n   -- ERROR: could not serialize access due to concurrent update\nA: ROLLBACK;\n\nA fotografia nasce na primeira consulta da transação, não no `BEGIN`. Se B alterar a linha antes do primeiro `SELECT` de A, A já vê 50.',
    },
  ],
  references: [
    'Gray, J., & Reuter, A. (1993). *Transaction Processing: Concepts and Techniques*. Morgan Kaufmann.',
    'Haerder, T., & Reuter, A. (1983). Principles of transaction-oriented database recovery. *ACM Computing Surveys*, 15(4), 287–317. [doi:10.1145/289.291](https://doi.org/10.1145/289.291)',
    'Berenson, H., Bernstein, P., Gray, J., Melton, J., O\'Neil, E., & O\'Neil, P. (1995). A critique of ANSI SQL isolation levels. In *Proceedings of ACM SIGMOD \'95* (pp. 1–10). [doi:10.1145/223784.223785](https://doi.org/10.1145/223784.223785)',
    'Kleppmann, M. (2017). *Designing Data-Intensive Applications*. O\'Reilly Media.',
    'The PostgreSQL Global Development Group. *Concurrency Control* e *Transaction Isolation*. [postgresql.org](https://www.postgresql.org/docs/current/transaction-iso.html)',
    'The PostgreSQL Global Development Group. *Write-Ahead Logging (WAL)*. [postgresql.org](https://www.postgresql.org/docs/current/wal-intro.html)',
    'Oracle. *MySQL 8.4 Reference Manual: Transaction Isolation Levels*. [dev.mysql.com](https://dev.mysql.com/doc/refman/8.4/en/innodb-transaction-isolation-levels.html)',
    'SQLite. *Isolation In SQLite*. [sqlite.org](https://www.sqlite.org/isolation.html)',
  ],
};
