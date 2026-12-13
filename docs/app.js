import { analyze, schedule } from './optimizer.js';
import { fresh, decode, encode, examples } from './state.js';

const names = ['Alex', 'Jo', 'Maya', 'Lee', 'Sam'];
const meals = ['Pizza', 'Tacos', 'Ramen', 'Sushi'];
const icons = ['🍕', '🌮', '🍜', '🍣'];
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const byId = id => document.getElementById(id);
let state = decode(location.hash) ?? fresh();
let timeout;

function toast(message) {
  clearTimeout(timeout);
  byId('toast').textContent = message;
  timeout = setTimeout(() => byId('toast').textContent = '', 3500);
}

function node(tag, text = '', style = '') {
  const el = document.createElement(tag);
  el.className = style;
  el.textContent = text;
  return el;
}

function buildTable() {
  meals.forEach((food, i) => {
    const th = node('th', food);
    th.scope = 'col';
    const icon = node('span', icons[i], 'food');
    icon.setAttribute('aria-hidden', 'true');
    th.prepend(icon);
    byId('foods').append(th);
    byId('averages').append(node('td'));
  });
  names.forEach((name, person) => {
    const row = byId('ballot').insertRow();
    const heading = node('th', name);
    heading.scope = 'row';
    row.append(heading);
    meals.forEach((meal, i) => {
      const input = node('select');
      input.setAttribute('aria-label', name + ' rates ' + meal);
      for (let value = 1; value <= 5; value++) input.add(new Option(value, value));
      row.insertCell().append(input);
      input.addEventListener('change', () => {
        state.scores[person][i] = Number(input.value);
        state.step = null;
        render();
      });
    });
    const bar = node('div', '', 'bar');
    const track = node('div', '', 'track');
    track.append(node('div', '', 'fill'));
    bar.append(node('span', name), track, node('span','','dayVotes'), node('b'));
    byId('bars').append(bar);
  });
}

function updateTable() {
  const { scores } = state;
  const example = examples.findIndex(group => group.flat().join() === scores.flat().join());
  byId('example').value = example < 0 ? 'custom' : String(example);
  scores.forEach((row, r) => row.forEach((rating, i) => {
    const el = byId('ballot').rows[r].cells[i + 1].firstChild;
    el.value = String(rating);
    el.dataset.value = rating;
  }));
  const sums = meals.map((_, m) => scores.reduce((sum, row) => sum + row[m], 0));
  const allowed = sums.map((sum, i) => state.veto && scores.some(row => row[i] === 1) ? -1 : sum);
  sums.forEach((sum, i) => {
    const cell = byId('averages').cells[i+1];
    cell.textContent = (sum / names.length).toFixed(1);
    cell.classList.toggle('best', sum === Math.max(...allowed));
    cell.classList.toggle('excluded', allowed[i] < 0);
  });
}

function headline(plan, analysis) {
  const minimum = plan.minimum;
  const lowest = names.filter((_, i) => plan.totals[i] === minimum);
  const winner = meals[plan.counts.indexOf(5)];
  const title = byId('title');
  const twist = byId('twist');
  const story = byId('story');
  if (state.mode === 'week') {
    const gain = minimum - analysis.average.minimum;
    const cost = analysis.average.sum - plan.sum;
    title.textContent = 'Five lunches.';
    twist.textContent = gain > 0 ? 'Room for everyone.' : 'Same minimum.';
    story.textContent = gain > 0
      ? 'Give up ' + cost + ' group ' + (cost === 1 ? 'point' : 'points') + ' and the lowest weekly score rises from ' + analysis.average.minimum + ' to ' + minimum + ' out of 25.'
      : 'The lowest weekly score is ' + minimum + ' out of 25. ' + (analysis.frontier.length > 1 ? 'Move the slider to see what a small trade can buy.' : 'No five-day mix can improve it.');
  } else {
    title.textContent = winner + (winner === 'Tacos' ? ' win.' : ' wins.');
    if (lowest.length === names.length) twist.textContent = 'Same score for all.';
    else if (lowest.length === 1 && minimum <= 10) twist.textContent = lowest[0] + ' loses.';
    else twist.textContent = 'Lowest vote: ' + minimum / 5 + '/5.';
    const meal = plan.counts.indexOf(5);
    const count = state.scores.filter(row => row[meal] === 5).length;
    story.textContent = count === 4 && minimum === 5
      ? 'Four people give it a 5. One gives it a 1. The same vote picks ' + winner.toLowerCase() + ' every day.'
      : 'Repeat this choice all week and the team scores ' + plan.sum + ' out of 125. The lowest individual score is ' + minimum + ' out of 25.';
  }
}

function render() {
  updateTable();
  byId('veto').checked = state.veto;
  const analysis = analyze(state.scores, state.veto);
  byId('results').hidden = !analysis;
  byId('modes').hidden = !analysis;
  if (!analysis) {
    byId('title').textContent = 'Every meal';
    byId('twist').textContent = 'has a veto.';
    byId('story').textContent = 'No meal works for everyone. Ask the group for another option.';
    byId('rule').textContent = 'All four meals received a 1. No schedule meets the constraint.';
    byId('notice').textContent = byId('rule').textContent;
    return;
  }
  const { average, floor, frontier } = analysis;
  const index = state.step ?? frontier.length - 1;
  const plan = { average, floor, week: frontier[index] }[state.mode];
  headline(plan, analysis);
  byId('modes').querySelectorAll('button').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode));
  });
  byId('rule').textContent = {
    average: 'Repeat the meal with the highest average rating.',
    floor: 'Choose the meal whose lowest rating is highest.',
    week: 'Find a mix that lifts the lowest weekly score.'
  }[state.mode];
  const order = schedule(plan.counts);
  const ones = state.scores.reduce((n, row) =>
    n + order.filter(meal => row[meal] === 1).length, 0);
  byId('legend').textContent = 'Mon–Fri ratings · Weekly total at right · ' +
    ones + (ones === 1 ? ' serving' : ' servings') + ' rated 1/5';
  byId('plan').replaceChildren(...order.map((meal, i) => {
    const day = node('div', weekdays[i], 'day');
    const icon = node('span', icons[meal]);
    icon.setAttribute('role','img');
    icon.setAttribute('aria-label', meals[meal]);
    icon.title = meals[meal];
    day.append(icon);
    return day;
  }));
  byId('total').replaceChildren(String(plan.sum),node('small',' / 125'));
  byId('low').replaceChildren(String(plan.minimum),node('small',' / 25'));
  plan.totals.forEach((points,i) => {
    const bar = byId('bars').children[i];
    const fill = bar.querySelector('.fill');
    fill.style.width = points * 4 + '%';
    fill.classList.toggle('low', points < 15);
    bar.querySelector('.dayVotes').textContent = order.map(meal => state.scores[i][meal]).join(' ');
    bar.lastChild.textContent = points;
  });
  const weekly = state.mode === 'week';
  byId('trade').hidden = !weekly || frontier.length <= 1;
  byId('step').max = frontier.length - 1;
  byId('step').value = index;
  byId('step').setAttribute('aria-valuetext', frontier[index].cost + ' points given up');
  byId('cost').textContent = frontier[index].cost + ' of ' + average.sum;
  byId('slope').textContent = 'Lowest total: ' + average.minimum + ' → ' + plan.minimum + ' points. Drag to compare.';
  byId('try').hidden = weekly && frontier.length > 1;
  byId('try').textContent = weekly ? 'Back to top average' : 'Try a fair week';
  byId('notice').textContent = byId('story').textContent;
}

byId('modes').addEventListener('click', event => {
  if (!event.target.dataset.mode) return;
  state.mode = event.target.dataset.mode;
  state.step = null;
  render();
});
byId('step').addEventListener('input', event => {
  state.step = Number(event.target.value);
  render();
});
byId('try').onclick = () => {
  state.mode = state.mode === 'week' ? 'average' : 'week';
  state.step = null;
  render();
  if (!byId('trade').hidden) byId('step').focus({preventScroll:true});
};
byId('veto').onchange = event => {
  state.veto = event.target.checked;
  state.step = null;
  render();
};
byId('example').onchange = e => { state = fresh(Number(e.target.value)); render(); };
byId('reset').onclick = () => { state = fresh(); if (location.hash) history.replaceState(null, '', location.href.split('#')[0]); render(); };
byId('about').onclick = () => {
  byId('notes').open = true;
  byId('notes').querySelector('summary').focus();
  byId('notes').scrollIntoView({block:'center'});
};
byId('copy').onclick = async () => {
  const link = new URL(location.href);
  link.hash = encode(state);
  try {
    await navigator.clipboard.writeText(link.href);
    toast('Link copied. Anyone with this link can see these ratings.');
  } catch {
    byId('url').value = link.href;
    byId('linkDialog').showModal();
    byId('url').select();
  }
};
window.addEventListener('hashchange', () => {
  state = decode(location.hash) ?? fresh();
  if (!decode(location.hash)) toast('Invalid ratings link. Showing example votes.');
  render();
});
buildTable();
render();
if (!decode(location.hash)) toast('Invalid ratings link. Showing example votes.');
