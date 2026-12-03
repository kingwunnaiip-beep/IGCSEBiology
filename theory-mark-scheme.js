(() => {
  'use strict';

  window.createOriginalMarkScheme = (paper, part) => {
    const crops = window.theoryMarkSchemeCrops?.[paper.id]?.[part.id];
    if (!crops?.length) return null;

    const section = document.createElement('section');
    section.className = 'theory-original-mark-scheme';

    for (const crop of crops) {
      const figure = document.createElement('figure');
      figure.className = 'theory-original';

      const fullSize = document.createElement('a');
      fullSize.href = crop.src;
      fullSize.target = '_blank';
      fullSize.rel = 'noopener';
      fullSize.title = 'Open mark scheme screenshot at full size';

      const image = document.createElement('img');
      image.src = crop.src;
      image.loading = 'lazy';
      image.width = crop.width;
      image.height = crop.height;
      image.alt = `Original mark scheme for ${paper.code}, ${part.label}, page ${crop.page}`;
      fullSize.append(image);

      const caption = document.createElement('figcaption');
      const sourceLink = document.createElement('a');
      sourceLink.href = window.localExamLink(paper.markSchemeUrl.replace(/#.*$/, '') + '#page=' + crop.page);
      sourceLink.target = '_blank';
      sourceLink.rel = 'noopener';
      sourceLink.textContent = `PDF page ${crop.page}`;
      caption.append(`Original mark scheme · ${paper.code} · ${part.label} · `, sourceLink);

      figure.append(fullSize, caption);
      section.append(figure);
    }

    return section;
  };
})();
