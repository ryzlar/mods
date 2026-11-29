// Everything on the site also works without this script: it adds the filters, the tabs and the picture viewer.

{
  const form = document.querySelector('.filters');
  if (form) {
    const search = form.querySelector('#search');
    const minecraft = form.querySelector('#minecraft');
    const loader = form.querySelector('#loader');
    const empty = document.querySelector('.empty');
    const rows = [...document.querySelectorAll('.row')].map(row => ({
      row,
      words: row.dataset.words,
      pairs: JSON.parse(row.dataset.pairs).map(pair => pair.split('|'))
    }));
    const filter = () => {
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
      let shown = 0;
      for (const item of rows) {
        const fits = words.every(word => item.words.includes(word))
          && item.pairs.some(([mc, on]) => (!minecraft.value || mc === minecraft.value) && (!loader.value || on === loader.value));
        item.row.hidden = !fits;
        if (fits) shown++;
      }
      empty.textContent = shown ? '' : 'No mods match. Try another word or version.';
    };
    form.hidden = false;
    form.addEventListener('input', filter);
    form.addEventListener('submit', event => event.preventDefault());
    filter(); // the browser may have kept what was filled in
  }
}

{
  const tabs = [...document.querySelectorAll('.tabs a')];
  const panels = [...document.querySelectorAll('.panel')];
  if (tabs.length) {
    const show = () => {
      const id = location.hash.slice(1);
      const current = panels.find(panel => panel.id === id) ?? panels[0];
      for (const panel of panels) panel.hidden = panel !== current;
      for (const tab of tabs) {
        if (tab.hash === `#${current.id}`) tab.setAttribute('aria-current', 'true');
        else tab.removeAttribute('aria-current');
      }
    };
    for (const link of document.querySelectorAll('a[href^="#"]')) {
      if (!panels.some(panel => `#${panel.id}` === link.hash)) continue;
      link.addEventListener('click', event => {
        event.preventDefault();
        if (location.hash !== link.hash) history.pushState(null, '', link.hash);
        show();
        // The big download button leads down to the versions; a tab leaves the page where it is.
        if (!tabs.includes(link)) document.querySelector('.tabs').scrollIntoView();
      });
    }
    addEventListener('popstate', show);
    addEventListener('hashchange', show);
    show();
  }
}

{
  const viewer = document.querySelector('.viewer');
  const shots = [...document.querySelectorAll('.shot')];
  if (viewer && shots.length) {
    const image = viewer.querySelector('img');
    const title = viewer.querySelector('strong');
    const text = viewer.querySelector('span');
    let at = 0;
    const show = index => {
      at = (index + shots.length) % shots.length;
      const shot = shots[at];
      image.src = shot.href;
      image.alt = shot.dataset.title;
      title.textContent = shot.dataset.title;
      text.textContent = shot.dataset.text;
    };
    for (const shot of shots) {
      shot.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return; // opens the picture in a new tab
        event.preventDefault();
        show(Number(shot.dataset.index));
        viewer.showModal();
      });
    }
    for (const button of viewer.querySelectorAll('[data-step]')) {
      button.addEventListener('click', () => show(at + Number(button.dataset.step)));
    }
    viewer.querySelector('[data-close]').addEventListener('click', () => viewer.close());
    viewer.addEventListener('click', event => {
      if (event.target === viewer) viewer.close();
    });
    viewer.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft') show(at - 1);
      if (event.key === 'ArrowRight') show(at + 1);
    });
    viewer.addEventListener('close', () => shots[at].focus());
  }
}
