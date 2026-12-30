import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generate, normalize, validate } from '../src/index.mjs';

const words = JSON.parse(readFileSync(new URL('../examples/astronomia.json', import.meta.url)));
const fixtures = (...answers) => answers.map((answer, i) => ({id: String(i), answer, clue: 'Pista ' + i}));
const [{board, entries}] = generate(words);

test('acentos, cedilha, espaços, caixa e dígitos', () => {
  assert.equal(normalize(' AÇÃO-3 '), 'ACAO3');
  assert.equal(normalize('Ve\u0302nus'), 'VENUS');
  assert.equal(normalize('via láctea'), 'VIALACTEA');
});

test('a entrada é preservada e a montagem é determinística', () => {
  const snapshot = structuredClone(words);
  assert.deepEqual(generate(words), generate(structuredClone(words)));
  assert.deepEqual(words, snapshot);
  assert.equal(entries.find(x => x.id === 'orbita').answer, 'Órbita');
});

test('cada id aparece uma única vez, mesmo com vários tabuleiros', () => {
  for (const options of [{}, {conventionalOnly:true}, {window:2}]) {
    const groups = generate(words, options);
    assert.deepEqual(groups.flatMap(g => g.entries.map(e => e.id)).sort(), words.map(e => e.id).sort());
    for (const g of groups) assert.deepEqual(validate(g.board, g.entries), []);
  }
});

test('as casas são ortogonais e o cruzamento compartilha a mesma letra', () => {
  assert.ok(board.width <= 10 && board.height <= 10);
  assert.ok(board.cells.some(c => c.owners?.length === 2));
  for (const placement of board.placements) {
    const [start, second] = placement.path;
    const horizontal = second.y === start.y;
    placement.path.forEach(({x,y}, i) => {
      assert.equal(x, start.x + (horizontal ? i : 0));
      assert.equal(y, start.y + (horizontal ? 0 : i));
      assert.equal(board.cells.find(c => c.x === x && c.y === y).value, placement.answer[i]);
    });
  }
  for (const c of board.cells.filter(c => c.kind === 'clue')) assert.equal(c.entries.length, 1);
});

test('cada par vizinho usa uma barra ou pertence à mesma palavra', () => {
  const bars = new Set(board.bars.map(b => [b.x,b.y,b.direction].join('/')));
  assert.ok(bars.size > 0);
  const letters = board.cells.filter(c => c.kind === 'letter');
  for (const c of letters) {
    for (const [dx,dy,dir] of [[1,0,'right'],[0,1,'down']]) {
      const next = letters.find(n => n.x === c.x + dx && n.y === c.y + dy);
      if (!next) continue;
      const same = c.owners.some(a => next.owners.some(b => a.id === b.id && b.index === a.index + 1));
      assert.equal(bars.has([c.x,c.y,dir].join('/')), !same);
    }
  }
});

test('o modo convencional impede adjacências que precisam de barras', () => {
  const groups = generate(words, {conventionalOnly:true});
  assert.ok(groups.length > 1);
  assert.ok(groups.every(g => g.board.bars.length === 0));
});

test('a validação encontra erros de letras, pistas, barras e dimensões', () => {
  for (const change of [
    b => { b.cells.find(c => c.kind === 'letter').value = '?'; },
    b => { b.cells.find(c => c.kind === 'clue').entries.length = 0; },
    b => { b.bars.pop(); },
    b => { b.width = 11; },
    b => { b.placements[0].path[1].y++; }
  ]) {
    const bad = structuredClone(board);
    change(bad);
    assert.ok(validate(bad, entries).length > 0);
  }
});

test('duas palavras com uma letra comum e uma delas com nove letras', () => {
  const short = fixtures('GALÁXIA','SATÉLITES');
  assert.equal(generate(short)[0].board.width, 10);
  assert.deepEqual(validate(generate(short)[0].board, short), []);
});

test('recusa respostas sem caracteres válidos, longas e ids repetidos', () => {
  assert.throws(() => generate(fixtures('!', 'Mundo')), /9 letras/);
  assert.throws(() => generate(fixtures('ESTRELINHAS', 'LUA')), /9 letras/);
  assert.throws(() => generate([words[0], words[0]]), /únicos/);
  assert.throws(() => generate([words[0], {id:'outro',answer:'lua'}]), /clue/);
  assert.throws(() => generate([]), /duas/);
});

test('explica quando não há encaixe e não devolve uma parte do conjunto', () => {
  assert.throws(() => generate(fixtures('AZ', 'BY')), /parceiro/);
  assert.throws(() => generate(fixtures('pé', 'PE')), /parceiro/);
});

test('valida os limites de busca', () => {
  for (const window of [0, -1, NaN, 1.5, '1']) assert.throws(() => generate(words, {window}), /window/);
  assert.throws(() => generate(words, {conventionalOnly:'yes'}), /booleano/);
});
