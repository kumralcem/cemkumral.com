import { artUrl, createRound, isCorrect, originChoices, type NameAnswer, type NameQuestion } from '../lib/names-quiz';

const root = document.querySelector<HTMLElement>('[data-names-quiz]');

if (root) {
  const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const playPanel = get('quiz-play');
  const resultPanel = get('quiz-results');
  const heading = get('quiz-name');
  const context = get('quiz-context');
  const position = get('quiz-position');
  const score = get('quiz-score');
  const progress = get<HTMLProgressElement>('quiz-progress');
  const feedback = get('quiz-feedback');
  const verdict = get('quiz-verdict');
  const explanation = get('quiz-explanation');
  const note = get('quiz-note');
  const source = get<HTMLAnchorElement>('quiz-source');
  const next = get<HTMLButtonElement>('quiz-next');
  const skip = get<HTMLButtonElement>('quiz-skip');
  const retry = get<HTMLButtonElement>('quiz-retry');
  const length = get<HTMLSelectElement>('quiz-length');
  const choices = [...root.querySelectorAll<HTMLButtonElement>('[data-choice]')];
  let round: NameQuestion[] = [];
  let answers: NameAnswer[] = [];
  let index = 0;
  let answered = false;

  function showQuestion() {
    const question = round[index];
    answered = false;
    heading.textContent = question.name;
    context.textContent = question.context;
    position.textContent = `${index + 1} / ${round.length}`;
    score.textContent = `${answers.filter(isCorrect).length} correct`;
    progress.max = round.length;
    progress.value = answers.length;
    feedback.hidden = true;
    next.hidden = true;
    skip.hidden = false;
    choices.forEach((button) => {
      button.disabled = false;
      button.classList.remove('is-correct', 'is-wrong');
      button.removeAttribute('aria-pressed');
    });
    originChoices(question).forEach((origin, index) => {
      const button = choices[index];
      button.dataset.answer = String(origin.isPerson);
      button.querySelector('.quiz-origin-title')!.textContent = origin.title;
      button.querySelector('.quiz-origin-description')!.textContent = origin.description;
      button.querySelector('.quiz-option-status')!.textContent = '';
      const art = button.querySelector<HTMLElement>('.quiz-origin-art')!;
      art.hidden = !origin.image;
      if (origin.image) art.style.setProperty('--art', `url("${artUrl(origin.image)}")`);
    });
    // Warm the cache for the next pair of drawings.
    const upcoming = round[index + 1];
    for (const origin of upcoming ? [upcoming.personOrigin, upcoming.otherOrigin] : []) {
      if (origin.image) new Image().src = artUrl(origin.image);
    }
    heading.focus();
  }

  function start(questions: NameQuestion[]) {
    if (!questions.length) return;
    round = questions;
    answers = [];
    index = 0;
    resultPanel.hidden = true;
    playPanel.hidden = false;
    showQuestion();
  }

  function answer(choice: boolean | null) {
    if (answered) return;
    answered = true;
    const question = round[index];
    const result = { question, choice };
    answers.push(result);
    choices.forEach((button) => {
      const value = button.dataset.answer === 'true';
      button.disabled = true;
      button.setAttribute('aria-pressed', String(value === choice));
      button.classList.toggle('is-correct', value === question.isEponym);
      button.classList.toggle('is-wrong', value === choice && !isCorrect(result));
      button.querySelector('.quiz-option-status')!.textContent = value === question.isEponym ? '✓ Real origin' : value === choice ? '× Your choice · Decoy' : 'Decoy';
    });
    verdict.textContent = choice === null ? 'Skipped.' : isCorrect(result) ? 'Correct.' : 'Not quite.';
    explanation.textContent = question.explanation;
    note.textContent = question.note ?? '';
    note.hidden = !question.note;
    source.setAttribute('aria-label', `${question.sourceTitle} (opens in a new tab)`);
    source.title = question.sourceTitle;
    source.href = question.sourceUrl;
    feedback.hidden = false;
    score.textContent = `${answers.filter(isCorrect).length} correct`;
    progress.value = answers.length;
    skip.hidden = true;
    next.textContent = index === round.length - 1 ? 'See results →' : 'Next question →';
    next.hidden = false;
    next.focus();
  }

  function showResults() {
    const correct = answers.filter(isCorrect).length;
    const skipped = answers.filter((answer) => answer.choice === null).length;
    playPanel.hidden = true;
    resultPanel.hidden = false;
    get('quiz-result-score').textContent = `${correct} / ${round.length}`;
    get('quiz-result-message').textContent = `${correct === round.length ? 'You found every origin.' : 'A few names to remember.'}${skipped ? ` ${skipped} skipped.` : ''}`;
    retry.hidden = correct === round.length;
    const review = get('quiz-answer-review');
    review.replaceChildren();
    answers.forEach((answer) => {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = `${isCorrect(answer) ? '✓' : answer.choice === null ? '—' : '×'} ${answer.question.name}`;
      const choice = document.createElement('p');
      choice.className = 'muted small-text';
      choice.textContent = answer.choice === null ? 'You skipped this one.' : `Your choice: ${(answer.choice ? answer.question.personOrigin : answer.question.otherOrigin).title}.`;
      const text = document.createElement('p');
      text.textContent = `${answer.question.isEponym ? 'Named after a person.' : 'Another origin.'} ${answer.question.explanation}`;
      const link = document.createElement('a');
      link.className = 'quiz-source';
      link.href = answer.question.sourceUrl;
      link.textContent = `${answer.question.sourceTitle} ↗`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      details.append(summary, choice, text);
      if (answer.question.note) {
        const caveat = document.createElement('p');
        caveat.className = 'quiz-source-note';
        caveat.textContent = answer.question.note;
        details.append(caveat);
      }
      details.append(link);
      review.append(details);
    });
    get('quiz-results-title').focus();
  }

  root.querySelectorAll<HTMLButtonElement>('[data-start]').forEach((button) => {
    button.disabled = false;
    button.addEventListener('click', () => {
      length.value = button.dataset.start!;
      start(createRound(Number(button.dataset.start)));
    });
  });
  choices.forEach((button) => button.addEventListener('click', () => answer(button.dataset.answer === 'true')));
  skip.addEventListener('click', () => answer(null));
  next.addEventListener('click', () => {
    if (!answered) return;
    if (index === round.length - 1) showResults();
    else { index++; showQuestion(); }
  });
  retry.addEventListener('click', () => {
    const missed = answers.filter((answer) => !isCorrect(answer)).map((answer) => answer.question);
    start(createRound(missed.length, missed));
  });
  length.disabled = false;
  length.addEventListener('change', () => start(createRound(Number(length.value))));
  root.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || playPanel.hidden || answered) return;
    if (event.target instanceof HTMLElement && event.target.closest('select, input, textarea, [contenteditable]')) return;
    const index = event.key === '1' ? 0 : event.key === '2' ? 1 : undefined;
    if (index === undefined) return;
    event.preventDefault();
    choices[index].click();
  });
  start(createRound(Number(length.value)));
}
