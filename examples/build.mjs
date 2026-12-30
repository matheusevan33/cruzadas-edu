import {readFileSync, writeFileSync} from 'node:fs';
import {generate, renderHTML, renderSVG} from '../src/index.mjs';

const path = name => new URL(name, import.meta.url);
const entries = JSON.parse(readFileSync(path('astronomia.json'), 'utf8'));
const groups = generate(entries);
writeFileSync(path('grade.svg'), renderSVG(groups[0], {answers:true}) + '\n');
writeFileSync(path('astronomia.html'), renderHTML(groups) + '\n');
