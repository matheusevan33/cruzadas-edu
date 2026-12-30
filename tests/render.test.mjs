import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { generate, renderSVG, renderHTML } from '../src/index.mjs';

const sample = name => readFileSync(new URL('../examples/' + name, import.meta.url),'utf8');
const data = sample('astronomia.json');
const groups = generate(JSON.parse(data));
const run = (args, input) => spawnSync(process.execPath,
  [fileURLToPath(new URL('../cli.mjs', import.meta.url)), ...args], {input,encoding:'utf8'});

test('o exemplo HTML e a miniatura SVG são reproduzíveis', () => {
  assert.equal(renderHTML(groups) + '\n', sample('astronomia.html'));
  assert.equal(renderSVG(groups[0], {answers:true}) + '\n', sample('grade.svg'));
});

test('o gabarito é recolhido e o exercício começa em branco', () => {
  const html = renderHTML(groups);
  assert.match(html, /<details><summary>Gabarito/);
  assert.doesNotMatch(renderSVG(groups[0]), />[A-Z]<\/text>/);
  assert.match(renderSVG(groups[0], {answers:true}), />[A-Z]<\/text>/);
  assert.match(html, /Vênus/);
});

test('caracteres das pistas são tratados como texto', () => {
  const input = JSON.parse(data);
  input[0].clue = '<script>alert(1)</script> & "a"';
  const html = renderHTML(generate(input));
  assert.doesNotMatch(html, /<script|<iframe|<img|<link/i);
  assert.match(html, /&lt;script&gt;alert/);
  assert.match(html, /&amp; &quot;a&quot;/);
});

test('a linha de comando recebe JSON em stdin e devolve JSON ou HTML', () => {
  const json = run(['-'],data);
  assert.equal(json.status,0);
  assert.deepEqual(JSON.parse(json.stdout),groups);
  assert.equal(run(['-', '--html'],data).stdout,sample('astronomia.html'));
  const other = run(['-', '--sem-barras'],data);
  assert.ok(JSON.parse(other.stdout).every(g => !g.board.bars.length));
});

test('entrada inválida gera erro sem saída parcial', () => {
  for (const args of [['-'],['-', '--erro'],[]]) {
    const res = run(args,'invalid');
    assert.equal(res.status,1);
    assert.equal(res.stdout,'');
    assert.ok(res.stderr.length > 0);
  }
});
