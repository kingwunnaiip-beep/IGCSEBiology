(() => {
  'use strict';

  function captionDetails(value = '', paper) {
    const separator = value.match(/(?:\.\s+(?=Original\s+0610\/)|\s+·\s+(?=0610\/|(?:Question[- ]paper|Mark[- ]scheme) page))/i);
    if (!separator) return { description: value };
    const label = value.slice(0, separator.index);
    const provenance = value.slice(separator.index + separator[0].length);
    const instruction = provenance.match(/\.\s+(For\s.+)$/)?.[1];
    const title = label.replace(/^Original\s+/i, '');
    const description = [title, instruction].filter(Boolean).join('. ');

    const code = provenance.match(/\b0610\/\d{2}\/(?:F\/M|M\/J|O\/N)\/\d{2}\b/i)?.[0];
    const page = provenance.match(/\b(?:page|p\.)\s+(\d+)/i)?.[1];
    const pdf = /\bmark[- ]scheme\b/i.test(provenance) ? paper.markSchemeUrl : paper.questionPaperUrl;
    const sourceUrl = page && pdf && (!code || code === paper.code) ? `${pdf.split('#')[0]}#page=${page}` : undefined;
    return { description, sourceUrl };
  }

  window.createTheorySourceFigure = (image, paper) => {
    const figure = document.createElement('figure');
    figure.className = 'theory-original';
    const fullSize = document.createElement('a');
    fullSize.href = image.src;
    fullSize.target = '_blank';
    fullSize.rel = 'noopener';
    fullSize.setAttribute('aria-label', `Open ${image.label || 'figure'} at full size`);
    const img = document.createElement('img');
    img.src = image.src;
    img.alt = image.alt;
    img.loading = 'lazy';
    fullSize.append(img);
    figure.append(fullSize);

    const { description, sourceUrl } = captionDetails(image.caption, paper);
    const sourcePageUrl = image.sourcePageUrl || sourceUrl;
    if (description || sourcePageUrl) {
      const caption = document.createElement('figcaption');
      caption.textContent = description;
      if (sourcePageUrl) {
        const source = document.createElement('a');
        const page = sourcePageUrl.match(/#page=(\d+)$/)?.[1];
        source.href = window.localExamLink(sourcePageUrl);
        source.target = '_blank';
        source.rel = 'noopener';
        source.textContent = page ? `Source PDF page ${page}` : 'Source PDF';
        if (description) caption.append(' · ');
        caption.append(source);
      }
      figure.append(caption);
    }
    window.annotateImageFigure?.(figure);
    return figure;
  };
})();
