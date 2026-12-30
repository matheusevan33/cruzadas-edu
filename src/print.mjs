const escape = value => String(value).replace(/[<>&"']/g, ch => ({
  '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;'
})[ch]);
const point = (n, offset = 0) => 44 * n + 3 + offset;
const arrow = { right: '→', down: '↓' };

function orderClues(board) {
  const clues = board.cells.filter(c => c.kind === 'clue').sort((a, b) => a.y - b.y || a.x - b.x);
  return new Map(clues.map((c, i) => [c.entries[0].id, {n: i + 1, dir: c.entries[0].direction}]));
}

/** Render one board as a self-contained, printable SVG. */
export function renderSVG(group, { answers = false } = {}) {
  const { board } = group;
  const ids = orderClues(board);
  const width = point(board.width, 3), height = point(board.height, 3);
  const cells = board.cells.map(cell => {
    const x = point(cell.x), y = point(cell.y);
    const clue = cell.kind === 'clue' && ids.get(cell.entries[0].id);
    const fill = clue ? '#d2eee6' : '#ffffff';
    const label = clue ? clue.n + arrow[clue.dir] : answers ? cell.value : '';
    const size = clue ? (clue.n < 10 ? 17 : 14) : 22;
    return `<rect x="${x}" y="${y}" width="44" height="44" fill="${fill}" stroke="#456175"/>` +
      (label ? `<text x="${x + 22}" y="${y + (clue ? 28 : 30)}" font-size="${size}">${escape(label)}</text>` : '');
  });
  const bars = board.bars.map(({x, y, direction}) => {
    const d = direction === 'right' ? 'v44' : 'h44';
    const startX = point(x, direction === 'right' ? 44 : 0);
    const startY = point(y, direction === 'down' ? 44 : 0);
    return `<path d="M${startX} ${startY}${d}" stroke="#102636" stroke-width="4" stroke-linecap="square"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
<title>${answers ? 'Gabarito' : 'Cruzada'} de ${board.width} por ${board.height} com ${ids.size} palavras</title>
<rect x="2" y="2" width="${width - 4}" height="${height - 4}" fill="#e6ecf1"/>
<g text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" fill="#102636">
${cells.join('\n')}
</g>
${bars.join('\n')}
</svg>`;
}

function renderSheet(group, page, count) {
  const labels = orderClues(group.board);
  const byId = new Map(group.entries.map(e => [e.id, e]));
  const items = Array.from(labels, ([id, {n, dir}]) => {
    const entry = byId.get(id);
    return `<li><b>${n}${arrow[dir]}</b><span>${escape(entry.clue)}</span></li>`;
  });
  const answers = Array.from(labels, ([id, {n}]) =>
    `<li><b>${n}</b><span>${escape(byId.get(id).answer)}</span></li>`);
  return `<section>
    <header><strong>Cruzadas EDU</strong><span>Atividade ${page} de ${count}</span></header>
    <h1>Palavras cruzadas</h1>
    <p>Comece na casa depois da seta. Escreva uma letra por casa, sem acentos nem espaços.${group.board.bars.length ? ' As linhas grossas separam palavras.' : ''}</p>
    <div class="body">${renderSVG(group)}<ol>${items.join('')}</ol></div>
    <details><summary>Gabarito</summary>
    <div class="body">${renderSVG(group, {answers: true})}<ol>${answers.join('')}</ol></div>
    </details>
  </section>`;
}

/** Includes a collapsible key. For classroom use, print with the key closed. */
export function renderHTML(groups) {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Palavras cruzadas • Cruzadas EDU</title>
<style>
*{box-sizing:border-box}body{font:17px/1.45 system-ui,sans-serif;color:#142e40;background:#eff3f5;margin:0}
section{max-width:980px;margin:32px auto;background:white;padding:clamp(18px,4vw,46px);border-top:6px solid #087867}
header{display:flex;justify-content:space-between;gap:12px;color:#096c60;font-size:.9rem}
h1{font-size:clamp(26px,4.2vw,40px);line-height:1.1;letter-spacing:-.035em;margin:30px 0 12px}
p{color:#39536a;max-width:68ch;margin:0 0 30px}
.body{display:grid;grid-template-columns:1.15fr 1fr;gap:clamp(20px,4vw,42px);align-items:start}
svg{display:block;max-width:100%;height:auto;margin:auto}
ol{list-style:none;padding:0;margin:0}li{display:flex;gap:10px;padding:9px 0;border-top:1px solid #dce4eb;break-inside:avoid}
li:first-child{border:0;padding-top:0}li b{min-width:2.4em;color:#006659}li span{overflow-wrap:anywhere}
details{margin-top:30px;border-top:1px solid #b8cbc8}summary{padding:18px 0;cursor:pointer;font-weight:700;color:#006659}
@media(max-width:700px){.body{grid-template-columns:1fr}section{margin:0 auto 18px}}
@page{size:A4;margin:15mm}
@media print{body{font:11pt/1.35 Arial,sans-serif;background:white}section{margin:0;padding:0;border:none}
section+section,details[open]{break-before:page}details:not([open]){display:none}.body{display:block}
summary{cursor:default}svg{max-width:112mm;max-height:110mm;margin:4mm auto 7mm}
ol{columns:2;column-gap:8mm}li{padding:2mm 0}h1{font-size:20pt;margin:6mm 0 2mm}p{margin-bottom:4mm}}
</style></head><body>
${groups.map((g, i) => renderSheet(g, i + 1, groups.length)).join('\n')}
</body></html>`;
}
