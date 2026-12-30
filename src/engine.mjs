/**
 * Straight, connected crosswords with a dedicated clue cell for each entry.
 * Geometry ported from Estudo Quest. No storage, UI, or external word bank.
 */
export function normalizeCrosswordAnswer(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
export const straightBarKey = (x, y, direction) => `${x},${y}:${direction}`;
const key = (x, y) => `${x},${y}`;
const area = (b) => (b.maxX - b.minX + 1) * (b.maxY - b.minY + 1);
// Evaluate a prospective placement without mutating the current board.
// Prefer tight bounds and additional crossings over side-by-side letters.
function probe(state, placement, conventional) {
  const p = placement, dx = p.direction === 'across' ? 1 : 0, dy = 1 - dx;
  const clueX = p.x - dx, clueY = p.y - dy;
  if (state.cells.has(key(clueX, clueY))) return null;
  const endX = p.x + dx * (p.answer.length - 1), endY = p.y + dy * (p.answer.length - 1);
  const b = state.placements.length ? {
    minX: Math.min(state.bounds.minX, clueX, p.x, endX),
    minY: Math.min(state.bounds.minY, clueY, p.y, endY),
    maxX: Math.max(state.bounds.maxX, clueX, p.x, endX),
    maxY: Math.max(state.bounds.maxY, clueY, p.y, endY)
  } : {
    minX: Math.min(clueX, p.x, endX),
    minY: Math.min(clueY, p.y, endY),
    maxX: Math.max(clueX, p.x, endX),
    maxY: Math.max(clueY, p.y, endY)
  };
  if (b.maxX - b.minX >= 10 || b.maxY - b.minY >= 10) return null;
  if (conventional && state.cells.get(key(endX + dx, endY + dy))?.kind === 'letter') return null;
  let crosses = 0, adjacencies = 0;
  for (let i = 0; i < p.answer.length; i++) {
    const x = p.x + dx * i, y = p.y + dy * i, old = state.cells.get(key(x, y));
    if (old) {
      if (old.kind !== 'letter' || old.value !== p.answer[i] || old.entries.length >= 2 || old.entries.some((id) => state.axes.get(id) === p.direction)) return null;
      crosses++;
    } else {
      for (const sign of [-1, 1]) if (state.cells.get(key(x + dy * sign, y + dx * sign))?.kind === 'letter') {
        if (conventional) return null;
        adjacencies++;
      }
    }
  }
  if (state.placements.length && !crosses) return null;
  const growth = state.placements.length ? area(b) - area(state.bounds) : area(b);
  const added = p.answer.length + 1 - crosses;
  return {
    placement,
    bounds: b,
    crosses,
    score: growth * 5 - crosses * 18 - added * 2 + adjacencies * 0.5
  };
}

function append(state, candidate) {
  const p = candidate.placement, dx = p.direction === 'across' ? 1 : 0, dy = 1 - dx;
  const cells = new Map(state.cells), axes = new Map(state.axes);
  cells.set(key(p.x - dx, p.y - dy), {
    kind: 'clue',
    x: p.x - dx,
    y: p.y - dy,
    entries: [
      {
        id: p.id,
        direction: p.direction
      }
    ]
  });
  for (let i = 0; i < p.answer.length; i++) {
    const x = p.x + dx * i, y = p.y + dy * i, old = cells.get(key(x, y));
    cells.set(key(x, y), {
      kind: 'letter',
      x,
      y,
      value: p.answer[i],
      entries: [
        ...old?.kind === 'letter' ? old.entries : [],
        p.id
      ]
    });
  }
  axes.set(p.id, p.direction);
  return {
    cells,
    axes,
    placements: [
      ...state.placements,
      p
    ],
    bounds: candidate.bounds
  };
}

function bestPlacement(state, entry, conventional) {
  const answer = normalizeCrosswordAnswer(entry.answer);
  if (state.placements.some((p) => p.answer === answer)) return null;
  let best = null;
  const seen = new Set();
  for (const cell of state.cells.values()) {
    if (cell.kind !== 'letter' || cell.entries.length !== 1) continue;
    const direction = state.axes.get(cell.entries[0]) === 'across' ? 'down' : 'across';
    for (let index = 0; index < answer.length; index++) if (answer[index] === cell.value) {
      const x = cell.x - (direction === 'across' ? index : 0), y = cell.y - (direction === 'down' ? index : 0), identity = `${x},${y}:${direction}`;
      if (seen.has(identity)) continue;
      seen.add(identity);
      const candidate = probe(state, {
        id: entry.id,
        answer,
        x,
        y,
        direction
      }, conventional);
      if (candidate && (!best || candidate.score < best.score)) best = candidate;
    }
  }
  return best;
}

function seed(entry) {
  const empty = {
    cells: new Map(),
    placements: [],
    axes: new Map(),
    bounds: {
      minX: 0,
      minY: 0,
      maxX: 0,
      maxY: 0
    }
  };
  return append(empty, probe(empty, {
    id: entry.id,
    answer: normalizeCrosswordAnswer(entry.answer),
    x: 1,
    y: 0,
    direction: 'across'
  }, true));
}
// A bar separates adjacent letters that do not belong to the same word.
function barsFor(board) {
  const linked = new Set();
  for (const p of board.placements) for (let i = 1; i < p.path.length; i++) {
    const a = p.path[i - 1], b = p.path[i];
    linked.add(straightBarKey(a.x, a.y, b.x > a.x ? 'right' : 'down'));
  }
  const cells = new Map(board.cells.map((c) => [
      key(c.x, c.y),
      c
    ])), bars = [];
  for (const c of board.cells) if (c.kind === 'letter') for (const direction of ['right', 'down']) {
    const neighbor = cells.get(key(c.x + (direction === 'right' ? 1 : 0), c.y + (direction === 'down' ? 1 : 0)));
    if (neighbor?.kind === 'letter' && !linked.has(straightBarKey(c.x, c.y, direction))) bars.push({
      x: c.x,
      y: c.y,
      direction
    });
  }
  return bars;
}

function materialize(state, entries) {
  const { minX, minY, maxX, maxY } = state.bounds;
  const layout = {
    width: maxX - minX + 1,
    height: maxY - minY + 1,
    placements: state.placements.map((p) => ({
        ...p,
        x: p.x - minX,
        y: p.y - minY
      })),
    cells: [...state.cells.values()].map((c) => ({
        ...c,
        x: c.x - minX,
        y: c.y - minY
      })),
    bars: []
  };
  const board = {
    width: layout.width,
    height: layout.height,
    placements: layout.placements.map((p) => ({
        id: p.id,
        answer: p.answer,
        path: [...p.answer].map((_, index) => ({
            x: p.x + (p.direction === 'across' ? index : 0),
            y: p.y + (p.direction === 'down' ? index : 0)
          }))
      })),
    cells: layout.cells.map((c) => c.kind === 'clue' ? {
        ...c,
        entries: c.entries.map((e) => ({
            id: e.id,
            direction: e.direction === 'across' ? 'right' : 'down'
          }))
      } : {
        kind: 'letter',
        x: c.x,
        y: c.y,
        value: c.value,
        owners: c.entries.map((id) => {
          const p = layout.placements.find((p) => p.id === id);
          return {
            id,
            index: p.direction === 'across' ? c.x - p.x : c.y - p.y
          };
        })
      }),
    bars: []
  };
  board.bars = barsFor(board);
  layout.bars = board.bars;
  return {
    entries,
    layout,
    board
  };
}

function connected(placements, cells) {
  if (!placements.length) return false;
  const reached = new Set([placements[0].id]);
  for (let pass = 0; pass < placements.length; pass++) {
    for (const c of cells.values()) {
      if (c.kind === 'letter' && c.entries.some(id => reached.has(id))) {
        c.entries.forEach(id => reached.add(id));
      }
    }
  }
  return reached.size === placements.length;
}
// An isolated final word can borrow one partner from a previous board,
// provided removing that partner leaves a connected grid.
function removeEntry(state, id) {
  const placements = state.placements.filter((p) => p.id !== id), cells = new Map();
  for (const c of state.cells.values()) {
    if (c.kind === 'clue') {
      if (!c.entries.some((e) => e.id === id)) cells.set(key(c.x, c.y), c);
    } else {
      const entries = c.entries.filter((e) => e !== id);
      if (entries.length) cells.set(key(c.x, c.y), {
        ...c,
        entries
      });
    }
  }
  if (!connected(placements, cells)) return null;
  const values = [...cells.values()], xs = values.map((c) => c.x), ys = values.map((c) => c.y), axes = new Map(state.axes);
  axes.delete(id);
  return {
    placements,
    cells,
    axes,
    bounds: {
      minX: Math.min(...xs),
      maxX: Math.max(...xs),
      minY: Math.min(...ys),
      maxY: Math.max(...ys)
    }
  };
}

export function buildStraightCrosswordBoards(entries, options = {}) {
  if (!Array.isArray(entries) || entries.length < 2) {
    throw new TypeError('Forneça ao menos duas palavras.');
  }
  if (entries.some(e => !e || typeof e.id !== 'string' || !e.id.trim()
      || typeof e.answer !== 'string' || typeof e.clue !== 'string' || !e.clue.trim())) {
    throw new TypeError('Cada item precisa de id, answer e clue em texto.');
  }
  if (options.window !== undefined && (!Number.isSafeInteger(options.window) || options.window <= 0)) {
    throw new RangeError('window deve ser um inteiro positivo.');
  }
  if (options.conventionalOnly !== undefined && typeof options.conventionalOnly !== 'boolean') {
    throw new TypeError('conventionalOnly deve ser um booleano.');
  }
  // Place long words first, retaining the original order on ties.
  if (new Set(entries.map(e => e.id)).size !== entries.length) throw new Error('O banco precisa de conceitos com identificadores únicos.');
  if (entries.some((e) => normalizeCrosswordAnswer(e.answer).length < 1 || normalizeCrosswordAnswer(e.answer).length > 9)) throw new Error('Toda resposta reta precisa ter entre 1 e 9 letras.');
  const pending = [...entries].sort((a, b) => normalizeCrosswordAnswer(b.answer).length - normalizeCrosswordAnswer(a.answer).length), built = [];
  while (pending.length) {
    const first = pending.shift(), group = [first];
    let state = seed(first);
    while (pending.length) {
      let best = null;
      const conventional = !!options.conventionalOnly;
      const count = Math.min(pending.length, options.window ?? pending.length);
      for (let index = 0; index < count; index++) {
        const candidate = bestPlacement(state, pending[index], conventional);
        const score = candidate ? candidate.score + index * 0.025 : Infinity;
        if (candidate && (!best || score < best.score)) best = {index, candidate, score};
      }
      // Scan beyond the selected window only to avoid a one-word grid.
      if (!best && group.length === 1) for (let index = options.window ?? pending.length; index < pending.length; index++) {
        const candidate = bestPlacement(state, pending[index], !!options.conventionalOnly);
        if (candidate) {
          best = {
            index,
            candidate,
            score: candidate.score
          };
          break;
        }
      }
      if (!best) break;
      group.push(...pending.splice(best.index, 1));
      state = append(state, best.candidate);
    }
    if (group.length > 1) {
      built.push({
        state,
        entries: group
      });
      continue;
    }
    let repaired = false;
    for (let index = built.length - 1; index >= 0 && !repaired; index--) {
      const previous = built[index];
      if (previous.entries.length < 3) continue;
      for (const partner of previous.entries) {
        const candidate = bestPlacement(state, partner, !!options.conventionalOnly);
        if (!candidate) continue;
        const remaining = removeEntry(previous.state, partner.id);
        if (!remaining) continue;
        previous.state = remaining;
        previous.entries = previous.entries.filter((e) => e.id !== partner.id);
        built.push({
          state: append(state, candidate),
          entries: [
            first,
            partner
          ]
        });
        repaired = true;
        break;
      }
    }
    if (!repaired) throw new Error(`O conceito ${first.id} precisa de um parceiro compatível; nenhum conceito foi descartado.`);
  }
  const result = built.map((b) => materialize(b.state, b.entries));
  const used = result.flatMap((g) => g.entries.map((e) => e.id));
  if (used.length !== entries.length || new Set(used).size !== entries.length) throw new Error('Um conceito foi duplicado ou omitido.');
  for (const group of result) {
    const errors = validateStraightCrosswordBoard(group.board, group.entries);
    if (errors.length) throw new Error(errors.join('; '));
  }
  return result;
}

export function validateStraightCrosswordBoard(board, entries) {
  const errors = [], cells = new Map(board.cells.map((c) => [
      key(c.x, c.y),
      c
    ]));
  if (!Number.isInteger(board.width) || !Number.isInteger(board.height) || board.width < 1 || board.height < 1 || board.width > 10 || board.height > 10) errors.push('grade fora do limite 10×10');
  if (new Set(entries.map(e => e.id)).size !== entries.length) errors.push('identificadores repetidos');
  if (cells.size !== board.cells.length) errors.push('casas duplicadas');
  if (board.placements.length < 2 || board.placements.length !== entries.length || new Set(board.placements.map((p) => p.id)).size !== entries.length) errors.push('conceitos ausentes ou repetidos');
  const ownership = new Map();
  for (const p of board.placements) {
    const entry = entries.find((e) => e.id === p.id), first = p.path[0], second = p.path[1];
    if (!entry || p.answer !== normalizeCrosswordAnswer(entry.answer) || p.path.length !== p.answer.length || !p.answer.length || p.answer.length > 9) errors.push(`resposta divergente: ${p.id}`);
    if (!first) {
      errors.push(`caminho vazio: ${p.id}`);
      continue;
    }
    const matchingClues = board.cells.filter((c) => c.kind === 'clue' && c.entries.some((e) => e.id === p.id));
    if (matchingClues.length !== 1) errors.push(`pista ausente ou repetida: ${p.id}`);
    const singleDown = matchingClues[0]?.kind === 'clue' && matchingClues[0].entries[0]?.direction === 'down';
    const dx = second ? second.x - first.x : singleDown ? 0 : 1, dy = second ? second.y - first.y : singleDown ? 1 : 0;
    if (!(dx === 1 && dy === 0 || dx === 0 && dy === 1)) errors.push(`direção não horizontal/vertical direta: ${p.id}`);
    p.path.forEach((c, index) => {
      if (c.x !== first.x + dx * index || c.y !== first.y + dy * index) errors.push(`curva ou salto: ${p.id}`);
      const cell = cells.get(key(c.x, c.y));
      if (cell?.kind !== 'letter' || cell.value !== p.answer[index] || !cell.owners.some((o) => o.id === p.id && o.index === index)) errors.push(`letra divergente: ${p.id}:${index}`);
      ownership.set(key(c.x, c.y), [
        ...ownership.get(key(c.x, c.y)) || [],
        p.id
      ]);
    });
    const clue = cells.get(key(first.x - dx, first.y - dy));
    if (clue?.kind !== 'clue' || clue.entries.length !== 1 || clue.entries[0].id !== p.id || clue.entries[0].direction !== (dx ? 'right' : 'down')) errors.push(`pista sem seta exclusiva: ${p.id}`);
  }
  for (const c of board.cells) {
    if (c.kind !== 'clue' && c.kind !== 'letter') errors.push('tipo de casa desconhecido');
    if (!Number.isInteger(c.x) || !Number.isInteger(c.y) || c.x < 0 || c.y < 0 || c.x >= board.width || c.y >= board.height) errors.push('casa fora da grade');
    if (c.kind === 'clue' && (c.entries.length !== 1 || !entries.some((e) => e.id === c.entries[0].id))) errors.push('pista desconhecida ou compartilhada');
    if (c.kind === 'letter' && (!ownership.has(key(c.x, c.y)) || c.owners.length !== ownership.get(key(c.x, c.y))?.length || c.owners.length > 2)) errors.push('casa sem conceito ou cruzamento inválido');
    if (c.kind === 'letter' && c.owners.length === 2) {
      const axes = c.owners.map((o) => {
        const p = board.placements.find((p) => p.id === o.id);
        if (!p) return '';
        const clue = board.cells.find(k => k.kind === 'clue' && k.entries.some(e => e.id === o.id));
        return clue?.entries[0]?.direction;
      });
      if (axes[0] && axes[0] === axes[1]) errors.push('cruzamento paralelo');
    }
  }
  const expected = barsFor(board).map((b) => straightBarKey(b.x, b.y, b.direction)).sort();
  const actual = (board.bars || []).map((b) => straightBarKey(b.x, b.y, b.direction)).sort();
  if (JSON.stringify(expected) !== JSON.stringify(actual)) errors.push('barras incompletas: adjacência sem resposta');
  const reached = new Set(board.placements[0] ? [board.placements[0].id] : []);
  for (let pass = 0; pass < entries.length; pass++) {
    for (const owners of ownership.values()) {
      if (owners.some(id => reached.has(id))) owners.forEach(id => reached.add(id));
    }
  }
  if (reached.size !== entries.length) errors.push('grade desconectada');
  return [
    ...new Set(errors)
  ];
}
