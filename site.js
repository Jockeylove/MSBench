document.querySelectorAll('[data-switch]').forEach(group => {
  const panels = [...group.querySelectorAll('[data-label]')];
  const controls = document.createElement('div');
  controls.className = 'tools';
  controls.setAttribute('role','group');
  controls.setAttribute('aria-label',group.dataset.switch);
  const buttons = panels.map((panel,i) => {
    const button = document.createElement('button');
    button.textContent = panel.dataset.label;
    panel.id = group.id + '-panel-' + i + (group.dataset.switch === 'Question' ? '-question' : '-model');
    button.setAttribute('aria-controls',panel.id);
    button.onclick = () => select(i);
    controls.append(button);
    return button;
  });
  function select(index) {
    panels.forEach((panel,i) => {
      panel.hidden = i !== index;
      buttons[i].setAttribute('aria-pressed',String(i === index));
    });
  }
  panels[0].before(controls);
  select(0);
});
document.documentElement.classList.add('enhanced');
const copy = document.querySelector('#copy');
copy.hidden = false;
copy.setAttribute('aria-live','polite');
copy.onclick = async () => {
  const bib = document.querySelector('#bib');
  try {
    await navigator.clipboard.writeText(bib.textContent);
    copy.textContent = 'Copied';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(bib);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    copy.textContent = 'Selected · copy with Ctrl/Cmd+C';
  }
  setTimeout(() => { copy.textContent = 'Copy BibTeX'; }, 3200);
};
