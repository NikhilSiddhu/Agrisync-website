// Card 1: guess first, then see the answer. The static page carries the whole card (the reveal, the
// before/after bars and the body), so a reader with no script reads it all. This module turns the
// choices into toggle buttons and lifts everything that gives the answer away out of the DOM until a
// choice is made: the reveal line and every element between the quiz and the live line. Each lifted
// node leaves a comment as its place-holder and goes back there on the first tap. gh-ready: gh.css.
// Vanilla ES module, no dependencies.

export function initPredict(quiz) {
  const section = quiz.closest('section');
  if (!section) return null;
  const live = section.querySelector('.gh-describe[data-template]');
  const items = [...quiz.querySelectorAll('li[data-choice]')];
  if (!items.length) return null;

  const answer = [...quiz.querySelectorAll('.gh-reveal')];
  for (let el = quiz.nextElementSibling; el; el = el.nextElementSibling) {
    if (el === live || el.classList.contains('gh-source')) break;
    answer.push(el);
  }
  let held = answer.map((el) => {
    const mark = document.createComment('');
    el.replaceWith(mark);
    return [mark, el];
  });
  quiz.classList.add('gh-ready');

  const buttons = items.map((li) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    while (li.firstChild) button.appendChild(li.firstChild);
    li.appendChild(button);
    button.addEventListener('click', () => {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
      if (held) {
        for (const [mark, el] of held) mark.replaceWith(el);
        held = null;
      }
      if (live) live.textContent = live.dataset.template.split('{guess}').join(li.dataset.choice);
    });
    return button;
  });
  return { buttons };
}

if (typeof document !== 'undefined') {
  const quiz = document.querySelector('.gh-quiz');
  if (quiz) initPredict(quiz);
}
