// History panel: the change log of this session. Click an entry to go back (or forward)
// to the level as it was right after that change.

import { getHistory, goTo } from './state.js';

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export function createHistoryPanel(container) {
  const list = document.createElement('ol');
  list.className = 'history';
  const heading = document.createElement('h2');
  heading.textContent = 'History';
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = 'Click a step to go back to it. Editing after going back drops the dimmed steps.';
  container.append(heading, hint, list);

  let shown = -1;

  function update() {
    const { entries, position, version } = getHistory();
    if (version === shown) return;
    shown = version;

    const items = entries.map((entry, i) => {
      const li = document.createElement('li');
      if (i === position) li.className = 'current';
      else if (i > position) li.className = 'undone';
      li.title = i === position ? 'Current version' : 'Go back to this version';
      const label = Object.assign(document.createElement('span'), { className: 'label', textContent: entry.label });
      const time = Object.assign(document.createElement('time'), {
        dateTime: new Date(entry.time).toISOString(),
        textContent: timeFormat.format(entry.time),
      });
      li.append(label, time);
      li.addEventListener('click', () => goTo(i));
      return li;
    });
    list.replaceChildren(...items.reverse());
    list.querySelector('.current')?.scrollIntoView({ block: 'nearest' });
  }

  return { update };
}
