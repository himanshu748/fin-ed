import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const root = join(import.meta.dirname, '..');
const read = (file) => readFileSync(join(root, file), 'utf8');

const compiled = ts.transpileModule(read('lib/sample-lesson.ts'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const lessonModule = { exports: {} };
new Function('module', 'exports', compiled)(lessonModule, lessonModule.exports);
const {
  initialLessonProgress,
  lessonFeedback,
  lessonProgressReducer,
  lessonLanguages,
  sampleLesson,
} = lessonModule.exports;

const choose = (state, choice) => lessonProgressReducer(state, { type: 'choose', choice });
const next = (state) => lessonProgressReducer(state, { type: 'next' });

test('both lesson languages use matching concepts, correct answers and numeric examples', () => {
  assert.deepEqual(lessonLanguages, ['en', 'hi']);
  assert.equal(sampleLesson.en.length, 3);
  assert.deepEqual(
    sampleLesson.en.map(({ id, correct }) => ({ id, correct })),
    sampleLesson.hi.map(({ id, correct }) => ({ id, correct }))
  );
  for (const cards of Object.values(sampleLesson)) {
    for (const card of cards) {
      assert.ok(card.title && card.explanation && card.example && card.question && card.feedback);
      assert.equal(card.choices.length, 3);
      assert.equal(new Set(card.choices).size, card.choices.length);
      assert.ok(card.correct >= 0 && card.correct < card.choices.length);
    }
    for (const [amount, label] of [
      ['₹106', cards[0].example],
      ['₹10', cards[2].question],
    ]) {
      assert.ok(label.includes(amount));
    }
  }
  assert.equal(sampleLesson.en[0].choices[sampleLesson.en[0].correct], '₹106');
  assert.equal(sampleLesson.hi[0].choices[sampleLesson.hi[0].correct], '₹106');
});

test('retry hints follow each misconception across language switches without advancing', () => {
  const concepts = {
    cost: { 0: [/price alone/, /सिर्फ़ कीमत/], 2: [/discount/, /छूट/] },
    risk: { 1: [/same time/, /एक साथ/], 2: [/one business/, /एक ही कारोबार/] },
    value: { 0: [/promised a payment/, /भुगतान का वादा/], 1: [/sale/, /बेचा/] },
  };
  let state = initialLessonProgress;
  for (const card of sampleLesson.en) {
    for (const choice of card.choices.keys()) {
      if (choice === card.correct) continue;
      state = choose(state, choice);
      assert.equal(next(state), state);
      for (const [index, language] of lessonLanguages.entries()) {
        const localized = sampleLesson[language][state.step];
        const hint = lessonFeedback(localized, state.choice);
        assert.match(hint, concepts[card.id][choice][index]);
        assert.ok(!hint.includes(localized.choices[card.correct]));
      }
    }
    state = choose(state, card.correct);
    for (const language of lessonLanguages) {
      const localized = sampleLesson[language][state.step];
      assert.equal(lessonFeedback(localized, state.choice), localized.feedback);
    }
    state = next(state);
  }
  assert.deepEqual(state, { step: 3, choice: null });
  assert.deepEqual(lessonProgressReducer(state, { type: 'reset' }), initialLessonProgress);
});

test('wrong and invalid choices cannot advance; a correct choice locks the exercise', () => {
  const initial = initialLessonProgress;
  assert.deepEqual(initial, { step: 0, choice: null });
  assert.equal(next(initial), initial);
  for (const invalid of [-1, 3, 0.5, NaN, Infinity]) {
    assert.equal(choose(initial, invalid), initial);
  }

  const wrong = choose(initial, 0);
  assert.deepEqual(wrong, { step: 0, choice: 0 });
  assert.equal(next(wrong), wrong);
  const right = choose(wrong, 1);
  assert.deepEqual(right, { step: 0, choice: 1 });
  assert.equal(choose(right, 2), right);
  assert.deepEqual(next(right), { step: 1, choice: null });
  assert.deepEqual(initial, { step: 0, choice: null });
});

test('all three exercises can be completed and restarted without retaining answers', () => {
  let state = initialLessonProgress;
  for (const card of sampleLesson.en) {
    state = next(choose(state, card.correct));
  }
  assert.deepEqual(state, { step: 3, choice: null });
  assert.equal(next(state), state);
  assert.equal(choose(state, 0), state);
  assert.deepEqual(lessonProgressReducer(state, { type: 'reset' }), initialLessonProgress);
});

test('practice route is independent of voice and remote metadata configuration', () => {
  const route = read('app/lesson/page.tsx');
  const view = read('components/app/sample-lesson-view.tsx');
  const layout = read('app/layout.tsx');
  const welcome = read('components/app/welcome-view.tsx');
  assert.match(route, /return <SampleLessonView \/>/);
  assert.match(route, /export const metadata: Metadata/);
  assert.doesNotMatch(layout, /(?:getAppConfig|headers\()/);
  assert.match(welcome, /href="\/lesson" prefetch=\{false\}/);
  assert.match(welcome, /Try lesson without accounts/);
  assert.match(welcome, /onClick=\{onStartCall\}/);
  for (const source of [route, view, read('lib/sample-lesson.ts')]) {
    assert.doesNotMatch(
      source,
      /(?:fetch\(|XMLHttpRequest|WebSocket|useSession|localStorage|sessionStorage|getUserMedia|speechSynthesis|LiveKit)/
    );
  }
  assert.match(view, /role="status"/);
  assert.match(view, /aria-live="polite"/);
  assert.match(view, /<progress\s+aria-labelledby=/);
  assert.match(view, /lang=\{language\}/);
});

test('desktop and mobile navigation lead with the account-free lesson', () => {
  const nav = read('components/app/site-nav.tsx');
  assert.match(
    nav,
    /const NAV_ITEMS = \[\s*\{ href: '\/lesson', label: 'Lesson \(no sign-up\)' \}/
  );
  assert.equal(nav.match(/NAV_ITEMS\.map\(/g)?.length, 2);
  assert.match(nav, /<header[\s\S]*?max-h-dvh/);
  assert.match(nav, /id="mobile-menu"[\s\S]*?overflow-y-auto/);
});

test('solving a card keeps only the chosen answer in the tab order before Next', () => {
  const view = read('components/app/sample-lesson-view.tsx');
  const choiceButton = view.match(/<button\s+key=\{index\}[\s\S]*?<\/button>/)?.[0];
  assert.ok(choiceButton);
  assert.match(choiceButton, /aria-disabled=\{solved\}/);
  assert.match(choiceButton, /tabIndex=\{solved && state\.choice !== index \? -1 : 0\}/);
});
