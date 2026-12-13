// Score one meal for the same group each day. Rows are people, columns are meals.
const days = 5;
const meals = 4;

function check(scores) {
  if (!Array.isArray(scores) || scores.length < 2 || scores.length > 8) {
    throw new RangeError('Use 2 to 8 people.');
  }
  for (const row of scores) {
    if (!Array.isArray(row) || row.length !== meals) throw new TypeError('Four meals required.');
    for (const rating of row) {
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        throw new RangeError('Choose an integer from 1 to 5.');
      }
    }
  }
}

// Order has no effect on utility. Enumerate the 56 count vectors instead of 4^5 sequences.
function* allocations(remaining, slots) {
  if (slots === 1) {
    yield [remaining];
    return;
  }
  for (let n = remaining; n >= 0; n--) {
    for (const rest of allocations(remaining - n, slots - 1)) yield [n, ...rest];
  }
}

function evaluate(scores, counts) {
  const totals = scores.map(row => row.reduce((sum, score, i) => sum + score * counts[i], 0));
  const sum = totals.reduce((a, b) => a + b, 0);
  return { counts, totals, sum, minimum: Math.min(...totals), diversity: counts.filter(Boolean).length };
}

function byTotal(a, b) {
  return b.sum - a.sum || b.minimum - a.minimum || b.diversity - a.diversity;
}

function byMinimum(a, b) {
  return b.minimum - a.minimum || byTotal(a, b);
}

// Repeating the same daily decision provides a transparent baseline for both rules.
export function analyze(scores, veto = false) {
  check(scores);
  const valid = Array.from(allocations(days, meals)).filter(counts =>
    !veto || counts.every((n, i) => n === 0 || scores.every(row => row[i] > 1))
  );
  if (!valid.length) return null;
  const daily = valid
    .filter(counts => counts.includes(days))
    .map(counts => evaluate(scores, counts));
  const average = [...daily].sort(byTotal)[0];
  const floor = [...daily].sort(byMinimum)[0];
  const weeks = valid.map(counts => evaluate(scores, counts));
  // Retain only points where spending more actually raises the lowest weekly total.
  const frontier = [];
  let bestMinimum = -1;
  for (const week of weeks.sort(byTotal)) {
    if (week.minimum > bestMinimum) {
      frontier.push({ ...week, cost: average.sum - week.sum });
      bestMinimum = week.minimum;
    }
  }
  return { average, floor, frontier, combinations: weeks.length };
}

// Spread repeated lunches across the week without changing the optimized counts.
export function schedule(counts) {
  const pending = [...counts];
  const order = [];
  while (pending.some(Boolean)) {
    const options = pending.map((_, i) => i).filter(i => pending[i] > 0);
    options.sort((a, b) => pending[b] - pending[a]);
    const choice = options.find(i => i !== order.at(-1)) ?? options[0];
    order.push(choice);
    pending[choice]--;
  }
  return order;
}
