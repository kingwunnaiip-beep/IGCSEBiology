(() => {
 'use strict';
 function paperDate(source){
  const match=String(source.code||'').match(/^0610\/(\d{2})\/(F\/M|M\/J|O\/N)\/(\d{2})$/);
  return match?{year:2000+Number(match[3]),session:{'F/M':0,'M/J':1,'O/N':2}[match[2]],variant:Number(match[1])}:{year:0,session:0,variant:0};
 }
 const papers=[...(window.paper4Papers||[])].sort((a,b)=>{const x=paperDate(a),y=paperDate(b);return y.year-x.year||y.session-x.session||x.variant-y.variant;}),chapters=window.paper4Chapters||[],byId=id=>document.getElementById(id);
 const chooser=byId('theory-paper'),chapter=byId('theory-chapter'),questionRoot=byId('theory-question'),title=byId('theory-title'),nav=byId('theory-question-nav');
 const finishButton = byId('practice-finish');
 const questionActions = byId('practice-question-actions');
 const skipButton = byId('skip-question');
 const questionOwners = new Map(), partOwners = new Map(), sheetOwners = new Map();
 for (const source of papers) {
  for (const question of source.questions) {
   questionOwners.set(question, source);
   for (const part of question.parts) {
    partOwners.set(part, source);
    const sheetId = 'answer-' + part.id.replace(/[^\w-]/g, '-');
    sheetOwners.set('#' + CSS.escape(sheetId), {part, question});
   }
  }
 }
 const currentPartUpdates = new Map();
 const allPapers={id:'all',questions:papers.flatMap(p=>p.questions),totalMarks:papers.reduce((sum,p)=>sum+p.totalMarks,0)};
 const status = byId('theory-save-status');
 const storage = window.createTheoryPracticeStorage(4, status, papers);
 let saved = storage.load();
 let paper = null, index = 0, scale = 1;
 const filters = window.createTheoryPracticeFilters({
  paperMenu: chooser,
  chapterMenu: chapter,
  papers,
  chapters,
  allPapers,
  onChange: updateSelection,
 });
 const searchStatus = byId('theory-search-status');
 const searchEmpty = byId('question-search-empty');
 const search = window.createQuestionSearch({
  items: () => allPapers.questions.map(question => {
   const source = questionOwners.get(question);
   const topics = (question.chapterIds || []).map(id => chapters.find(chapter => chapter.id === id)?.title);
   return {
    id: questionKey(question),
    number: question.number,
    paperCode: source.code,
    paperQuestion: question.number,
    text: [question.title, question.context, source.session, ...topics, ...question.parts.map(part => part.prompt)].join(' '),
   };
  }),
  onChange: applyFilters,
  onOpenResult() {
   if (paper?.questions[index]) title.focus();
  },
 });
 document.addEventListener('practice-annotation-storage', event => storage.setAnnotationError(event.detail));
 document.addEventListener('practice-offscreen-ink-saved', event => {
  const owner = sheetOwners.get(event.detail);
  if (owner) invalidateScore(owner.part, owner.question);
 });
 function element(tag,text,className){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(className)e.className=className;return e;}
 function object(value){return value&&typeof value==='object'&&!Array.isArray(value);}
 function state(part){
  const s = saved[partOwners.get(part).id]?.[part.id];
  return {
   answer: typeof s?.answer === 'string' ? s.answer : '',
   score: Number.isInteger(s?.score) && s.score >= 0 && s.score <= part.marks ? s.score : null,
   revealed: s?.revealed === true,
   flagged: s?.flagged === true,
   choices: Array.isArray(s?.choices) ? s.choices.filter(v => Number.isInteger(v) && v >= 0 && v < (part.options || []).length) : [],
  };
 }
 function applySaved(record) {
  saved = record;
  for (const [part, sync] of currentPartUpdates) sync(state(part));
  if (paper) updateProgress();
 }
 function invalidateScore(part, question) {
  applySaved(storage.invalidateScore(partOwners.get(part).id, part.id, question));
 }
 function questionKey(question) { return `${questionOwners.get(question).id}:${question.number}`; }
 function indexes() {
  return paper.questions.flatMap((question, i) =>
   filters.matchesChapter(question) && search.matches(questionKey(question)) ? [i] : []
  );
 }
 function isReviewable(part) { return !part.withdrawn; }
 function showReview(completeOnly = false) {
  const scope = ['Paper 4', filters.paperLabel, filters.chapterLabel];
  if (search.active) scope.push(`Search “${search.value.trim()}”`);
  const parts = indexes().flatMap(questionIndex => {
   const question = paper.questions[questionIndex];
   const code = paper.id === 'all' ? questionOwners.get(question).code + ' · ' : '';
   return question.parts.filter(isReviewable).map(part => ({
    label: `${code}Question ${part.label}`,
    marks: part.marks,
    score: state(part).score,
    onSelect: () => go(questionIndex, part.id),
   }));
  });
  if (window.StudentProgress) {
   const marked = parts.filter(part => part.score !== null);
   if (marked.length && (!completeOnly || marked.length === parts.length)) {
    const reference = [
     filters.paperLabel,
     filters.chapterIds.length === 1 ? `Chapter ${filters.chapterIds[0]}`
      : filters.chapterIds.length ? filters.chapterLabel : '',
     search.active ? 'Search results' : '',
    ].filter(Boolean).join(' · ');
    window.StudentProgress.record({
     paper: 4,
     action: 'finished',
     reference,
     earned: marked.reduce((sum, part) => sum + part.score, 0),
     possible: parts.reduce((sum, part) => sum + part.marks, 0),
     completed: marked.length,
     total: parts.length,
    });
   }
  }
  window.showTheoryPracticeReview({scope: scope.join(' · '), parts, completeOnly});
 }
 function updateProgress(){
  const parts=paper.questions.flatMap(q=>q.parts).filter(p=>!p.withdrawn),marked=parts.filter(p=>state(p).score!==null),score=marked.reduce((sum,p)=>sum+state(p).score,0),assessed=marked.reduce((sum,p)=>sum+p.marks,0),scope=indexes();
  const grouped = paper.id === 'all';
  const canFinish = scope.some(i => paper.questions[i].parts.some(isReviewable));
  finishButton.hidden = !canFinish;
  const totalLabel = paper === allPapers ? 'All papers' : grouped ? 'Selected papers' : 'Whole paper';
  byId('theory-total').textContent=`${totalLabel}: ${score} marks recorded · ${assessed} of ${paper.totalMarks} available marks assessed · ${marked.length} of ${parts.length} parts marked`;
  const current=paper.questions[index],owner=questionOwners.get(current);
  questionActions.hidden = !current;
  if (current) {
   const {status} = storage.questionStatus(owner.id, current);
   skipButton.textContent = status === 'skipped' ? 'Mark unfinished' : 'Skip question';
   skipButton.disabled = status === 'correct' || status === 'wrong';
  }
  const scopeLabel = search.active || filters.chapterIds.length > 1 ? 'matching questions'
   : filters.chapterIds.length ? 'in this chapter' : 'questions';
  const marksScope = paper === allPapers ? 'across all papers' : grouped ? 'across selected papers' : 'in the whole paper';
  byId('theory-progress').textContent = current
   ? `${grouped ? owner.code + ' · ' : ''}Question ${current.number} · ${scope.indexOf(index)+1} of ${scope.length} ${scopeLabel} · ${paper.totalMarks} marks ${marksScope}`
   : '';
  const resultCount = search.active ? `${scope.length} matching ${scope.length === 1 ? 'question' : 'questions'}` : '';
  searchStatus.hidden = !search.active;
  if (searchStatus.textContent !== resultCount) searchStatus.textContent = resultCount;
  const buttons=[];let previousOwner=null;
  for(const i of scope){
   const q=paper.questions[i],source=questionOwners.get(q);
   if(grouped&&source!==previousOwner){buttons.push(element('p',source.code,'theory-nav-paper'));previousOwner=source;}
   const {status, flagged} = storage.questionStatus(source.id, q);
   const b = element('button', String(q.number));
   b.type = 'button';
   b.dataset.questionStatus = status;
   b.dataset.fontQuestion = questionKey(q);
   b.setAttribute('aria-label', `${grouped ? source.code + ' · ' : ''}Question ${q.number}: ${status}${flagged ? ', flagged' : ''}`);
   if (i === index) b.setAttribute('aria-current', 'step');
   if (flagged) {
    const star = element('span', '★', 'question-nav-flag');
    star.setAttribute('aria-hidden', 'true');
    b.append(star);
   }
   b.addEventListener('click', () => go(i));
   buttons.push(b);
  }
  nav.replaceChildren(...buttons);
  const position=scope.indexOf(index);byId('theory-previous').disabled=position===0;byId('theory-next').textContent=position===scope.length-1?'Back to first question':'Next question';
 }
 function appendImages(parent,images,sourcePaper){for(const image of images||[]){if(image.collapsed){const details=element('details');details.append(element('summary','View '+(image.label||'original figure')),window.createTheorySourceFigure(image,sourcePaper));parent.append(details);}else parent.append(window.createTheorySourceFigure(image,sourcePaper));}}
 function render(){
  const q = paper.questions[index];
  questionRoot.dataset.fontQuestion = q ? questionKey(q) : "";
  currentPartUpdates.clear();
  questionRoot.replaceChildren();
  byId('theory-navigation').hidden = !q;
  searchEmpty.hidden = Boolean(q) || !search.active;
  if (!q) {
   renderPaperDetails(paper.id === 'all' ? null : paper);
   title.textContent = 'No matching questions';
   if (!search.active) questionRoot.append(element('p', 'Use the side panel to change your paper or chapter selections.'));
   updateProgress();
   return;
  }
  const sourcePaper = questionOwners.get(q);
  renderPaperDetails(sourcePaper, q);
  title.textContent = `Question ${q.number}${q.title ? ' — ' + q.title : ''}`;
  if(q.context)questionRoot.append(element('p',q.context));appendImages(questionRoot,q.images,sourcePaper);
  for(const part of q.parts){
   const section=element('section',undefined,'theory-part'),heading=element('h3',part.withdrawn?`${part.label} [withdrawn · printed ${part.printedMarks} marks]`:`${part.label} [${part.marks} ${part.marks===1?'mark':'marks'}]`);
   const persist = update => applySaved(storage.savePart(sourcePaper.id, part.id, update, q));
   const flag = window.createTheoryPartFlag(part.label, state(part).flagged, () => persist({flagged: !state(part).flagged}));
   const syncFlag = s => flag.setAttribute('aria-pressed', String(s.flagged));
   section.dataset.part=part.id;section.append(heading,flag,element('p',part.prompt,'theory-prompt'));appendImages(section,part.images,sourcePaper);
   if(part.withdrawn){
    currentPartUpdates.set(part, syncFlag);
    section.classList.add('theory-withdrawn');
    const notice=element('p','This part was withdrawn in the official mark scheme. It is shown for reference and excluded from self-marking.','theory-withdrawal');notice.setAttribute('role','note');section.insertBefore(notice,heading.nextSibling);
    const original = window.createOriginalMarkScheme?.(sourcePaper, part);
    if (original) {
     const details = element('details');
     details.append(element('summary', 'Show original withdrawal notice'), original);
     section.append(details);
    }
    const link=element('a',`Official withdrawal notice · mark scheme page ${part.markSchemePage}`);link.href=pdfPage(sourcePaper.markSchemeUrl,part.markSchemePage);link.target='_blank';link.rel='noopener';section.append(link,questionSource(sourcePaper,part));questionRoot.append(section);continue;
   }
   const choices = [];
   if (part.options) {
    const group = element('div', undefined, 'theory-choices');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', `Statements for ${part.label}`);
    part.options.forEach((option, i) => {
     const label = element('label', undefined, 'theory-choice');
     const checkbox = element('input');
     checkbox.type = 'checkbox';
     checkbox.value = String(i);
     checkbox.addEventListener('change', () => persist({
      choices: choices.flatMap((choice, position) => choice.checked ? [position] : []),
      score: null,
     }));
     choices.push(checkbox);
     label.append(checkbox, element('span', option));
     group.append(label);
    });
    section.append(group);
   }
   section.append(window.createTheoryAnswerSheet(
    part, state(part).answer, () => invalidateScore(part, q), value => persist({answer: value, score: null})
   ));
   const typed = section.querySelector('.theory-typed-answer textarea');
   typed?.addEventListener('blur', () => { typed.value = state(part).answer; });
   const toggle=element('button'),marking=element('div',undefined,'theory-marking'),markId='mark-'+part.id.replace(/[^\w-]/g,'-');toggle.type='button';toggle.className='theory-reveal';marking.id=markId;marking.setAttribute('role','region');marking.setAttribute('aria-label',`Mark scheme for ${part.label}`);toggle.setAttribute('aria-controls',markId);
   marking.append(element('h4','Mark scheme'));const points=element('ul');for(const point of part.markScheme)points.append(element('li',point));marking.append(points);
   if(part.guidance){marking.append(element('h4','How to approach it'));for(const step of part.guidance)marking.append(element('p',step));}appendImages(marking,part.markSchemeImages,sourcePaper);
   const source=element('a',`Official mark scheme · page ${part.markSchemePage}`);source.href=pdfPage(sourcePaper.markSchemeUrl,part.markSchemePage);source.target='_blank';source.rel='noopener';marking.append(source);
   const score=element('select',undefined,'theory-score');const scoreId='score-'+part.id.replace(/[^\w-]/g,'-'),scoreLabel=element('label','Your mark');score.id=scoreId;scoreLabel.htmlFor=scoreId;const unset=element('option','Not marked');unset.value='';score.append(unset);for(let m=0;m<=part.marks;m++){const option=element('option',`${m} / ${part.marks}`);option.value=String(m);score.append(option);}
   score.addEventListener('change', () => {
    const wasUnmarked = state(part).score === null;
    const mark = score.value === '' ? null : Number(score.value);
    persist({score: mark});
    if (wasUnmarked && mark !== null) showReview(true);
   });
   marking.append(scoreLabel,score);
   let original;
   function sync(s) {
    syncFlag(s);
    score.value = s.score === null ? '' : String(s.score);
    choices.forEach((choice, position) => { choice.checked = s.choices.includes(position); });
    if (typed && typed !== document.activeElement && typed.value !== s.answer) typed.value = s.answer;
    marking.hidden = !s.revealed;
    toggle.textContent = s.revealed ? 'Hide mark scheme' : 'Reveal mark scheme';
    toggle.setAttribute('aria-expanded', String(s.revealed));
    if (s.revealed && !original) {
     original = window.createOriginalMarkScheme?.(sourcePaper, part);
     if (original) marking.firstElementChild.after(original);
    }
   }
   toggle.addEventListener('click', () => persist({revealed: !state(part).revealed}));
   currentPartUpdates.set(part, sync);
   sync(state(part));
   section.append(toggle,marking,questionSource(sourcePaper,part));questionRoot.append(section);
  }
  updateProgress();
 }
 function saveView() {
  const question = paper.questions[index];
  saved = storage.saveView({
   paperIds: filters.paperIds,
   chapterIds: filters.chapterIds,
   questionPaperId: questionOwners.get(question)?.id,
   questionNumber: question?.number,
   searchQuery: search.value,
   scale,
  });
 }
 function go(i, partId) {
  index = i;
  render();
  saveView();
  if (partId) {
   const part = [...questionRoot.children].find(section => section.dataset.part === partId);
   const heading = part?.querySelector('h3');
   if (heading) {
    heading.tabIndex = -1;
    heading.focus({preventScroll: true});
    heading.scrollIntoView({block: 'center'});
    return;
   }
  }
  title.focus();
 }
 function pdfPage(url,page){return window.localExamLink(Number.isInteger(page)&&page>0?url.replace(/#.*$/,'')+'#page='+page:url);}
 function questionSource(source,part){
  const note=element('p',undefined,'theory-source-note'),link=element('a',`${source.code} · Question paper page ${part.sourcePage}`);
  link.href=pdfPage(source.questionPaperUrl,part.sourcePage);link.target='_blank';link.rel='noopener';note.append(link);return note;
 }
 function renderPaperDetails(source,q){
  const collectionLabel = paper === allPapers ? `All past papers · ${filters.selectedPaperCount} papers` : filters.paperLabel;
  const collectionSummary = paper.id === 'all' ? `${collectionLabel} · ${paper.totalMarks} marks total` : '';
  const sourceSummary = source ? `${source.code} · ${source.session} · ${source.minutes} minutes · ${source.totalMarks} ${source.printedTotalMarks ? 'assessable marks' : 'marks'}` : '';
  byId('theory-paper-detail').textContent = [
   collectionSummary, collectionSummary && source ? 'Current paper: ' + sourceSummary : sourceSummary, source?.assessmentNote,
  ].filter(Boolean).join('\n');
  const links=byId('theory-links');links.replaceChildren();
  if (!q) return;
  for(const [name,url,pageKey] of [['Question paper',source.questionPaperUrl,'sourcePage'],['Official mark scheme',source.markSchemeUrl,'markSchemePage']]){const page=Math.min(...q.parts.map(part=>part[pageKey]));const a=element('a',name);a.href=pdfPage(url,page);a.setAttribute('aria-label',`${name} · ${source.code}, question ${q.number}, page ${page} (PDF, new tab)`);a.target='_blank';a.rel='noopener';links.append(a);}
 }
 for(const p of papers){const parts=p.questions.flatMap(q=>q.parts);if(!p.questions.length||parts.reduce((sum,part)=>sum+part.marks,0)!==p.totalMarks||new Set(parts.map(part=>part.id)).size!==parts.length)throw new Error('Paper mark totals or part identifiers do not match.');}
 function updateSelection() {
  const current = paper?.questions[index];
  paper = filters.paper;
  index = paper.questions.indexOf(current);
  applyFilters();
 }
 function applyFilters() {
  if (!paper) return;
  const scope = indexes();
  if (!scope.includes(index)) index = scope[0];
  render();
  saveView();
 }
 skipButton.addEventListener('click', () => {
  const question = paper?.questions[index];
  if (!question || skipButton.disabled) return;
  const {id} = questionOwners.get(question);
  const skipped = storage.questionStatus(id, question).status === 'skipped';
  applySaved(storage.saveQuestionMarker(id, question.number, {skipped: !skipped}));
  const scope = indexes();
  const next = scope[scope.indexOf(index) + 1];
  if (!skipped && next !== undefined) go(next);
 });
 byId('theory-previous').addEventListener('click',()=>{const scope=indexes();go(scope[Math.max(0,scope.indexOf(index)-1)]);});byId('theory-next').addEventListener('click',()=>{const scope=indexes();go(scope[(scope.indexOf(index)+1)%scope.length]);});
 finishButton.addEventListener('click', () => showReview());
 function textSize(value){scale=Math.max(.75,Math.min(2,Math.round(value*100)/100));document.documentElement.style.setProperty('--theory-scale',scale);byId('theory-size').textContent=Math.round(scale*100)+'%';byId('theory-decrease').disabled=scale<=.75;byId('theory-increase').disabled=scale>=2;}
 function restoreView() {
  const view = object(saved._view) ? saved._view : {};
  textSize(Number.isFinite(view.scale) ? view.scale : 1);
  search.restore(view.searchQuery);
  if (papers.length) {
   filters.restore(view);
   paper = filters.paper;
   const sourceId = view.questionPaperId ?? view.sourcePaperId ?? view.paperId;
   const scope = indexes();
   index = scope.find(i => questionOwners.get(paper.questions[i]).id === sourceId &&
    paper.questions[i].number === view.questionNumber) ?? scope[0];
   render();
  } else {
   chooser.hidden = true;
   chapter.hidden = true;
   byId('theory-paper-detail').textContent = 'Choose a paper to begin written-answer practice.';
  }
 }
 function changeSize(value) {
  textSize(value);
  if (paper) saveView();
 }
 byId('theory-decrease').addEventListener('click', () => changeSize(scale - .1));
 byId('theory-increase').addEventListener('click', () => changeSize(scale + .1));
 byId('theory-reset-size').addEventListener('click', () => changeSize(1));
 byId('practice-reset-progress').addEventListener('click', async event => {
  const button = event.currentTarget;
  if (!window.confirm('Reset Paper 4 saved progress in this browser? This clears its answers, marks, annotations and study settings.')) return;
  if (!storage.reset()) {
   status.textContent = 'Paper 4 saved progress could not be reset in this browser.';
   return;
  }
  button.disabled = true;
  const annotationReset = window.PageAnnotations?.clearSaved();
  saved = {};
  restoreView();
  window.scrollTo(0, 0);
  const annotationsCleared = (await annotationReset) ?? true;
  button.disabled = false;
  status.textContent = annotationsCleared
   ? 'Paper 4 saved progress reset.'
   : 'Paper 4 practice progress was reset. Saved annotations could not be cleared.';
 });
 window.addEventListener('storage', event => {
  if (event.storageArea !== localStorage || (event.key !== storage.key && event.key !== null)) return;
  if (event.newValue === null && localStorage.getItem(storage.key) === null) {
   storage.forgetPending();
   saved = storage.load();
   restoreView();
  } else {
   applySaved(storage.load());
  }
 });
 restoreView();
})();
