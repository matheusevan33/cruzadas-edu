#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { generate, renderHTML } from './src/index.mjs';

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--help') {
  console.log('node cli.mjs <arquivo.json | -> [--html] [--sem-barras]');
} else {
  try {
    const [file, ...flags] = args;
    if (!file || file.startsWith('--') || flags.some(f => !['--html', '--sem-barras'].includes(f))) {
      throw new Error('Use node cli.mjs --help para consultar os parâmetros.');
    }
    const words = JSON.parse(readFileSync(file === '-' ? 0 : file, 'utf8'));
    const groups = generate(words, {conventionalOnly: flags.includes('--sem-barras')});
    const output = flags.includes('--html') ? renderHTML(groups) : JSON.stringify(groups, null, 2);
    process.stdout.write(output + '\n');
  } catch (error) {
    console.error('Não foi possível gerar a atividade. ' + error.message);
    process.exitCode = 1;
  }
}
