'use strict';

// Testes unitários do Focus Rei, sem dependências.
// Extrai o <script> do index.html e executa num DOM mínimo simulado.
// Uso: node testes/unitarios.js

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const match = html.match(/<script>([\s\S]*?)<\/script>/);
if (!match) {
  console.error('Script inline não encontrado em index.html');
  process.exit(1);
}

// ---------- DOM mínimo ----------
function criarElemento() {
  return {
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    value: '',
    textContent: '',
    innerHTML: '',
    className: '',
    selectedOptions: [{ value: 'cdb100', dataset: { taxa: '13.75', ir: 'true' } }],
    setAttribute() {},
    getAttribute() { return null; },
    addEventListener() {},
    appendChild() {},
    append() {},
    remove() {},
    focus() {},
    querySelectorAll() { return []; }
  };
}

const elementos = new Map();
const documentStub = {
  getElementById(id) {
    if (!elementos.has(id)) elementos.set(id, criarElemento());
    return elementos.get(id);
  },
  querySelectorAll() { return []; },
  querySelector() { return criarElemento(); },
  createElement() { return criarElemento(); },
  addEventListener() {},
  body: criarElemento()
};

const armazenamento = new Map();
const localStorageStub = {
  getItem: chave => (armazenamento.has(chave) ? armazenamento.get(chave) : null),
  setItem: (chave, valor) => armazenamento.set(chave, String(valor)),
  removeItem: chave => armazenamento.delete(chave),
  clear: () => armazenamento.clear()
};

const contexto = {
  document: documentStub,
  localStorage: localStorageStub,
  alert() {},
  confirm: () => true,
  prompt: () => null,
  console,
  setTimeout,
  clearTimeout,
  URL,
  Blob,
  FileReader: function () {},
  Date,
  Math,
  JSON,
  URLSearchParams,
  location: { hash: '', pathname: '/', search: '', protocol: 'file:', origin: 'null' },
  history: { replaceState() {} },
  addEventListener() {}
};
contexto.window = contexto;
vm.createContext(contexto);
vm.runInContext(match[1], contexto);

// ---------- micro-framework ----------
let total = 0;
let falhas = 0;

function teste(nome, fn) {
  total++;
  try {
    fn();
  } catch (erro) {
    falhas++;
    console.error(`✗ ${nome}\n   ${erro.message}`);
  }
}

function igual(real, esperado, detalhe = '') {
  const a = JSON.stringify(real);
  const b = JSON.stringify(esperado);
  if (a !== b) throw new Error(`${detalhe}esperado ${b}, recebido ${a}`);
}

function verdade(condicao, mensagem) {
  if (!condicao) throw new Error(mensagem);
}

function lanca(fn, padraoMensagem) {
  try {
    fn();
  } catch (erro) {
    if (padraoMensagem && !padraoMensagem.test(erro.message)) {
      throw new Error(`mensagem inesperada: ${erro.message}`);
    }
    return;
  }
  throw new Error('deveria ter lançado erro');
}

// ---------- testes ----------
teste('formatarMoeda usa padrão pt-BR', () => {
  const texto = contexto.formatarMoeda(25.5);
  verdade(texto.includes('25,50'), `esperado "25,50" em ${texto}`);
});

teste('parseValorMonetario aceita vírgula', () => igual(contexto.parseValorMonetario('25,50'), 25.5));
teste('parseValorMonetario aceita ponto', () => igual(contexto.parseValorMonetario('25.50'), 25.5));
teste('parseValorMonetario aceita milhar', () => igual(contexto.parseValorMonetario('1.234,56'), 1234.56));
teste('parseValorMonetario rejeita vazio', () => verdade(Number.isNaN(contexto.parseValorMonetario('')), 'deveria ser NaN'));
teste('parseValorMonetario rejeita texto', () => verdade(Number.isNaN(contexto.parseValorMonetario('abc')), 'deveria ser NaN'));

teste('normalizarGastos descarta registros inválidos', () => {
  const r = contexto.normalizarGastos([
    { descricao: 'ok', valor: 10 },
    { descricao: '', valor: 5 },
    { descricao: 'negativo', valor: -1 },
    null,
    { descricao: 'texto', valor: 'abc' }
  ]);
  igual(r.length, 1);
});

teste('normalizarGastos aplica padrões de categoria e data', () => {
  const r = contexto.normalizarGastos([{ descricao: '  Café  ', valor: '7.5' }])[0];
  igual(r.descricao, 'Café');
  igual(r.valor, 7.5);
  igual(r.categoria, 'outros');
  igual(r.criadoEm, null);
});

teste('normalizarGastos preserva categoria e data válidas', () => {
  const r = contexto.normalizarGastos([{
    descricao: 'Uber', valor: 12, categoria: 'transporte', criadoEm: '2024-01-01T10:00:00.000Z'
  }])[0];
  igual(r.categoria, 'transporte');
  igual(r.criadoEm, '2024-01-01T10:00:00.000Z');
});

teste('normalizarGastos limita descrição a 200 caracteres', () => {
  const r = contexto.normalizarGastos([{ descricao: 'x'.repeat(300), valor: 1 }])[0];
  igual(r.descricao.length, 200);
});

teste('normalizarMetas descarta inválidas', () => {
  const r = contexto.normalizarMetas([
    { nome: 'Viagem', valor: 5000 },
    { nome: '', valor: 100 },
    { nome: 'Sem valor', valor: 0 },
    null
  ]);
  igual(r.length, 1);
  igual(r[0].nome, 'Viagem');
  verdade(typeof r[0].id === 'string' && r[0].id.length > 0, 'id deveria ser gerado');
});

teste('normalizarMetas preserva id válido e investido', () => {
  const r = contexto.normalizarMetas([{ id: 'm1', nome: 'Reserva', valor: 1000, investido: 250.5 }])[0];
  igual(r.id, 'm1');
  igual(r.investido, 250.5);
});

teste('validarBackup rejeita objeto que não é backup', () => {
  lanca(() => contexto.validarBackup({ foo: 1 }), /inválido/i);
});

teste('validarBackup rejeita gastos corrompidos', () => {
  lanca(() => contexto.validarBackup({ focusrei_gastos: 'nao-json' }), /corrompido/i);
});

teste('validarBackup aceita backup completo', () => {
  const r = contexto.validarBackup({
    focusrei_gastos: JSON.stringify([{ descricao: 'Café', valor: 7.5 }]),
    focusrei_premium: 'true',
    ultimaAtualizacao: '2024-01-01T00:00:00.000Z',
    focusrei_codigos_usados: JSON.stringify(['FOCUS-8X2K']),
    focusrei_metas: JSON.stringify([{ id: 'm1', nome: 'Viagem', valor: 5000, investido: 1000 }]),
    focusrei_contas: JSON.stringify([{ id: 'c1', descricao: 'Luz', valor: 80, data: '2024-01-05' }]),
    focusrei_preferencias: JSON.stringify({ orcamento: { regra: '70-20-10', renda: '5000' }, simulador: { tipo: 'cdb100', inicial: '1000' } }),
    focusrei_tema: 'ocean'
  });
  igual(r.gastos.length, 1);
  igual(r.gastos[0].tipo, 'despesa');
  igual(r.preferencias.orcamento.regra, '70-20-10');
  igual(r.preferencias.orcamento.renda, '5000');
  igual(r.premium, true);
  igual(r.ultima, '2024-01-01T00:00:00.000Z');
  igual(r.codigos, ['FOCUS-8X2K']);
  igual(r.metas.length, 1);
  igual(r.contas.length, 1);
  igual(r.tema, 'ocean');
});

teste('validarBackup compatível com backup antigo (v1.2)', () => {
  const r = contexto.validarBackup({ focusrei_gastos: '[]', focusrei_premium: 'false' });
  igual(r.gastos, []);
  igual(r.premium, false);
  igual(r.ultima, null);
  igual(r.codigos, null);
  igual(r.metas, null);
  igual(r.contas, null);
  igual(r.preferencias, null);
  igual(r.tema, null);
});

teste('extrairSessaoDoHash lê tokens do link mágico', () => {
  const s = contexto.extrairSessaoDoHash('#access_token=abc&refresh_token=def&expires_in=3600&token_type=bearer');
  igual(s.access, 'abc');
  igual(s.refresh, 'def');
  igual(s.recuperacao, null);
  verdade(s.expira > Date.now(), 'expira deveria ser no futuro');
});

teste('extrairSessaoDoHash identifica link de recuperação de senha', () => {
  const s = contexto.extrairSessaoDoHash('#access_token=abc&refresh_token=def&type=recovery');
  igual(s.recuperacao, 'recovery');
});

teste('extrairSessaoDoHash ignora hash sem token', () => {
  igual(contexto.extrairSessaoDoHash('#foo=1'), null);
  igual(contexto.extrairSessaoDoHash(''), null);
});

teste('vencimentoNoMes ajusta o dia ao tamanho do mês', () => {
  const conta = { data: '2024-01-31' };
  igual(contexto.vencimentoNoMes(conta, '2024-02'), '2024-02-29');
  igual(contexto.vencimentoNoMes(conta, '2023-02'), '2023-02-28');
  igual(contexto.vencimentoNoMes(conta, '2024-04'), '2024-04-30');
  igual(contexto.vencimentoNoMes(conta, '2024-05'), '2024-05-31');
});

teste('ocorrenciasDeContas respeita o mês e gera refs', () => {
  const lista = [
    { id: 'c1', descricao: 'Internet', valor: 100, categoria: 'outros', data: '2024-03-10', repeticao: 'mensal' },
    { id: 'c2', descricao: 'Seguro', valor: 50, categoria: 'outros', data: '2024-05-05', repeticao: 'unica' }
  ];
  igual(contexto.ocorrenciasDeContas(lista, '2024-02').length, 0, 'mensal antes do início não deve ocorrer');
  const abril = contexto.ocorrenciasDeContas(lista, '2024-04');
  igual(abril.length, 1);
  igual(abril[0].ref, 'c1:2024-04-10');
  const maio = contexto.ocorrenciasDeContas(lista, '2024-05');
  igual(maio.length, 2);
  igual(maio.map(o => o.id), ['c2', 'c1'], 'ordenado por vencimento');
});

teste('normalizarContas descarta inválidas e aplica padrões', () => {
  const r = contexto.normalizarContas([
    { descricao: 'Luz', valor: '80', data: '2024-01-05' },
    { descricao: '', valor: 10, data: '2024-01-05' },
    { descricao: 'X', valor: 10, data: 'data-ruim' }
  ]);
  igual(r.length, 1);
  igual(r[0].valor, 80);
  igual(r[0].repeticao, 'unica');
  igual(r[0].categoria, 'outros');
});

teste('normalizarGastos preserva id, tombstone e timestamp', () => {
  const r = contexto.normalizarGastos([{
    id: 'abc123', descricao: 'Café', valor: 5, excluido: true, atualizadoEm: '2024-01-01T00:00:00.000Z'
  }])[0];
  igual(r.id, 'abc123');
  igual(r.excluido, true);
  igual(r.atualizadoEm, '2024-01-01T00:00:00.000Z');
});

teste('fundirRegistros mantém o mais recente por id', () => {
  const locais = [
    { id: 'a', valor: 1, atualizadoEm: '2024-01-01T00:00:00.000Z' },
    { id: 'b', valor: 2, atualizadoEm: '2024-01-03T00:00:00.000Z' }
  ];
  const remotas = [
    { id: 'a', valor: 10, atualizadoEm: '2024-01-02T00:00:00.000Z' },
    { id: 'b', valor: 20, atualizadoEm: '2024-01-01T00:00:00.000Z' },
    { id: 'c', valor: 30, atualizadoEm: '2024-01-04T00:00:00.000Z' }
  ];
  const r = contexto.fundirRegistros(locais, remotas);
  igual(r.length, 3);
  igual(r.find(x => x.id === 'a').valor, 10);
  igual(r.find(x => x.id === 'b').valor, 2);
  igual(r.find(x => x.id === 'c').valor, 30);
});

teste('fundirRegistros trata timestamp ausente como antiguidade', () => {
  const r = contexto.fundirRegistros(
    [{ id: 'a', valor: 1, atualizadoEm: null }],
    [{ id: 'a', valor: 2, atualizadoEm: '2024-01-01T00:00:00.000Z' }]
  );
  igual(r[0].valor, 2);
});

teste('normalizarGastos preserva receita válida e corrige tipo inválido', () => {
  const r = contexto.normalizarGastos([
    { descricao: 'Salário', valor: 3000, tipo: 'receita', categoria: 'salario' },
    { descricao: 'Pix', valor: 50, tipo: 'transferencia', categoria: 'salario' }
  ]);
  igual(r[0].tipo, 'receita');
  igual(r[0].categoria, 'salario');
  igual(r[1].tipo, 'despesa');
  igual(r[1].categoria, 'outros');
});

teste('infoCategoria resolve por tipo', () => {
  igual(contexto.infoCategoria('receita', 'salario').nome, 'Salário');
  igual(contexto.infoCategoria('despesa', 'alimentacao').nome, 'Alimentação');
  igual(contexto.infoCategoria('receita', 'inexistente').nome, 'Outros');
});

teste('normalizarContas preserva tombstone e timestamps', () => {
  const r = contexto.normalizarContas([{
    id: 'c1', descricao: 'Luz', valor: 80, data: '2024-01-05', excluido: true,
    criadoEm: '2024-01-01T00:00:00.000Z', atualizadoEm: '2024-01-02T00:00:00.000Z'
  }])[0];
  igual(r.excluido, true);
  igual(r.criadoEm, '2024-01-01T00:00:00.000Z');
  igual(r.atualizadoEm, '2024-01-02T00:00:00.000Z');
});

teste('ocorrenciasDeContas ignora contas excluídas', () => {
  const lista = [
    { id: 'c1', descricao: 'Internet', valor: 100, categoria: 'outros', data: '2024-03-10', repeticao: 'mensal', excluido: true }
  ];
  igual(contexto.ocorrenciasDeContas(lista, '2024-04').length, 0);
});

teste('normalizarPreferencias aplica padrões e preserva valores', () => {
  const r = contexto.normalizarPreferencias({
    orcamento: { regra: '50-50', renda: '5.000,50' },
    simulador: { tipo: 'poupanca', inicial: '1000', taxa: '6' }
  });
  igual(r.orcamento.regra, '50-50');
  igual(r.orcamento.renda, '5.000,50');
  igual(r.simulador.tipo, 'poupanca');
  igual(r.simulador.mensal, '');
  igual(contexto.normalizarPreferencias({ orcamento: { regra: 'invalida' } }).orcamento.regra, '50-30-20');
  igual(contexto.normalizarPreferencias(null), null);
});

teste('adaptador de sync de contas mapeia local e remoto', () => {
  const expressão = `
    (() => {
      const ad = SINCRONIZAVEIS.find(a => a.tabela === 'contas');
      const local = { id: 'c1', descricao: 'Luz', valor: 80, categoria: 'moradia', data: '2024-01-05', repeticao: 'mensal', criadoEm: '2024-01-01T00:00:00.000Z', atualizadoEm: '2024-01-02T00:00:00.000Z', excluido: false };
      const remoto = ad.paraRemoto(local, 'user-1');
      const volta = ad.paraLocal({ ...remoto, valor: '80' });
      return { remoto, volta };
    })()`;
  const r = vm.runInContext(expressão, contexto);
  igual(r.remoto.user_id, 'user-1');
  igual(r.remoto.data, '2024-01-05');
  igual(r.remoto.repeticao, 'mensal');
  igual(r.volta.valor, 80);
  igual(r.volta.excluido, false);
});

teste('ultimosMeses cruza o ano corretamente', () => {
  igual(contexto.ultimosMeses(3, '2026-01'), ['2025-11', '2025-12', '2026-01']);
  igual(contexto.ultimosMeses(1, '2026-06'), ['2026-06']);
});

teste('mesAnterior volta um mês', () => {
  igual(contexto.mesAnterior('2026-01'), '2025-12');
  igual(contexto.mesAnterior('2026-12'), '2026-11');
});

teste('totaisPorMes separa receitas/despesas e ignora excluídos', () => {
  const r = contexto.totaisPorMes([
    { descricao: 'Salário', valor: 3000, tipo: 'receita', criadoEm: '2026-02-05T12:00:00.000Z' },
    { descricao: 'Mercado', valor: 200, tipo: 'despesa', criadoEm: '2026-02-10T12:00:00.000Z' },
    { descricao: 'Apagado', valor: 999, tipo: 'despesa', excluido: true, criadoEm: '2026-02-11T12:00:00.000Z' },
    { descricao: 'Sem data', valor: 50, tipo: 'despesa', criadoEm: null }
  ], ['2026-02'])['2026-02'];
  igual(r.receitas, 3000);
  igual(r.despesas, 200);
  igual(r.saldo, 2800);
  igual(r.quantidade, 2);
});

teste('gerarRelatorio compara com o mês anterior e ordena categorias', () => {
  const r = contexto.gerarRelatorio([
    { descricao: 'Salário', valor: 3000, tipo: 'receita', categoria: 'salario', criadoEm: '2026-02-05T12:00:00.000Z' },
    { descricao: 'Mercado', valor: 200, tipo: 'despesa', categoria: 'alimentacao', criadoEm: '2026-02-10T12:00:00.000Z' },
    { descricao: 'Uber', valor: 50, tipo: 'despesa', categoria: 'transporte', criadoEm: '2026-02-11T12:00:00.000Z' },
    { descricao: 'Mercado', valor: 100, tipo: 'despesa', categoria: 'alimentacao', criadoEm: '2026-01-10T12:00:00.000Z' }
  ], '2026-02');
  igual(r.mesAnterior, '2026-01');
  igual(r.atual.saldo, 2750);
  igual(r.diferencaDespesasPct, 150);
  igual(r.diferencaReceitasPct, null);
  igual(r.topCategorias[0].categoria, 'alimentacao');
  igual(r.topCategorias[0].valor, 200);
});

teste('gerarCsv escapa ponto e vírgula e usa vírgula decimal', () => {
  const csv = contexto.gerarCsv([
    { descricao: 'Mercado; centro', valor: 1234.5, tipo: 'despesa', categoria: 'alimentacao', criadoEm: '2026-02-10T12:00:00.000Z' },
    { descricao: 'Salário', valor: 3000, tipo: 'receita', categoria: 'salario', criadoEm: '2026-02-05T12:00:00.000Z' }
  ]);
  const linhas = csv.split('\r\n');
  igual(linhas[0], 'Data;Descrição;Tipo;Categoria;Valor (R$)');
  igual(linhas[1], '05/02/2026;Salário;Receita;Salário;3000,00');
  igual(linhas[2], '10/02/2026;"Mercado; centro";Despesa;Alimentação;1234,50');
});

teste('códigos premium não ficam expostos no cliente', () => {
  verdade(!html.includes('CODIGOS_PREMIUM'), 'CODIGOS_PREMIUM não deveria existir no index.html');
  verdade(html.includes('validar_licenca'), 'a ativação deveria chamar a RPC validar_licenca');
  verdade(html.includes('excluirNuvemBtn'), 'deveria existir o botão de excluir dados da nuvem');
});

// ---------- resumo ----------
if (falhas > 0) {
  console.error(`\n${falhas} de ${total} testes falharam.`);
  process.exit(1);
}
console.log(`✅ ${total}/${total} testes passaram.`);
