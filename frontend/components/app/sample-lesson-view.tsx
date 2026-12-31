'use client';

import { useEffect, useReducer, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  type LessonLanguage,
  initialLessonProgress,
  lessonFeedback,
  lessonProgressReducer,
  sampleLesson,
} from '@/lib/sample-lesson';
import { cn } from '@/lib/shadcn/utils';

const copy = {
  en: {
    label: 'Practice lesson',
    duration: '3 short exercises',
    title: 'Read a financial story',
    intro:
      'Practise reading costs, risk and value with fictional examples. No accounts, microphone or AI responses.',
    notice:
      'Illustrations only. These amounts are fictional, not current charges, market data or investment advice. Your answers stay in this tab and reset on refresh.',
    language: 'Lesson language',
    example: 'Example',
    select: 'Choose one answer.',
    retry: 'Not quite. Try another answer.',
    correct: 'That’s right.',
    next: 'Next exercise',
    finish: 'Finish lesson',
    complete: 'Lesson complete!',
    takeaway:
      'Remember: check the total cost, understand the risk, and distinguish a change in value from cash received.',
    restart: 'Start again',
    home: 'Back to FinEd Saathi',
    progress: 'Exercises completed',
  },
  hi: {
    label: 'अभ्यास पाठ',
    duration: '3 छोटे अभ्यास',
    title: 'एक वित्तीय कहानी पढ़ें',
    intro:
      'काल्पनिक उदाहरणों से लागत, जोखिम और मूल्य समझें। किसी खाते, माइक्रोफोन या AI उत्तर की जरूरत नहीं।',
    notice:
      'केवल उदाहरण। ये रकम काल्पनिक हैं, मौजूदा शुल्क, बाजार डेटा या निवेश सलाह नहीं हैं। आपके जवाब इसी टैब में रहते हैं और रिफ्रेश पर मिट जाते हैं।',
    language: 'पाठ की भाषा',
    example: 'उदाहरण',
    select: 'एक जवाब चुनें।',
    retry: 'यह सही नहीं है। दूसरा जवाब चुनें।',
    correct: 'बिल्कुल सही।',
    next: 'अगला अभ्यास',
    finish: 'पाठ पूरा करें',
    complete: 'पाठ पूरा हुआ!',
    takeaway:
      'याद रखें: कुल खर्च देखें, जोखिम समझें और मूल्य में बदलाव को मिली नकद रकम से अलग समझें।',
    restart: 'फिर से शुरू करें',
    home: 'FinEd Saathi पर वापस जाएँ',
    progress: 'पूरे हुए अभ्यास',
  },
} as const;

export function SampleLessonView() {
  const [language, setLanguage] = useState<LessonLanguage>('en');
  const [state, dispatch] = useReducer(lessonProgressReducer, initialLessonProgress);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const previousStep = useRef(state.step);
  const cards = sampleLesson[language];
  const content = copy[language];
  const card = cards[state.step];
  const complete = state.step === cards.length;
  const solved = Boolean(card && state.choice === card.correct);

  useEffect(() => {
    if (previousStep.current !== state.step) headingRef.current?.focus();
    previousStep.current = state.step;
  }, [state.step]);

  useEffect(() => {
    if (state.choice === null) return;
    const feedback = feedbackRef.current;
    if (!feedback) return;

    // Reveal feedback on small screens without scrolling the chosen answer out of view.
    const overflow = feedback.getBoundingClientRect().bottom - window.innerHeight;
    if (overflow > 0) {
      const top = document.activeElement?.getBoundingClientRect().top ?? 0;
      const distance = Math.min(overflow + 12, top - 8);
      if (distance > 0) window.scrollBy({ top: distance, behavior: 'instant' });
    }
  }, [state.choice]);

  return (
    <main
      lang={language}
      className="hero-paper-pattern min-h-svh bg-[var(--paper)] text-[var(--ledger-ink)] [&_button:focus-visible]:outline-solid"
    >
      <div className="section-shell flex flex-col gap-6 py-8 sm:gap-8 sm:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--ledger-rule)] pb-5">
          <Link
            href="/"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-2 font-semibold text-[var(--ledger-blue)] underline-offset-4 hover:underline"
          >
            <ArrowLeft aria-hidden="true" className="size-4" /> {content.home}
          </Link>
          <fieldset className="flex flex-wrap items-center gap-2">
            <legend className="sr-only">{content.language}</legend>
            {(['en', 'hi'] as const).map((option) => (
              <Button
                key={option}
                type="button"
                variant={language === option ? 'default' : 'outline'}
                aria-pressed={language === option}
                onClick={() => setLanguage(option)}
                lang={option}
                size="lg"
              >
                {option === 'en' ? 'English' : 'हिन्दी'}
              </Button>
            ))}
          </fieldset>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-start">
          <aside className="max-w-xl space-y-5 lg:sticky lg:top-8">
            <div className="flex flex-wrap items-center gap-3">
              <div className="grid size-11 place-items-center rounded-[10px] bg-[var(--blue-wash)] text-[var(--ledger-blue)]">
                <BookOpen aria-hidden="true" className="size-6" />
              </div>
              <p className="font-data text-xs font-medium tracking-wide text-[var(--ledger-blue)] uppercase">
                {content.label} · {content.duration}
              </p>
            </div>
            <h1 className="font-display balance-text text-[clamp(2rem,5vw,3.5rem)] leading-tight font-bold tracking-[-0.035em]">
              {content.title}
            </h1>
            <p className="text-lg leading-relaxed text-[var(--muted-ink)]">{content.intro}</p>
            <p className="rounded-[10px] border border-[var(--ledger-rule)] bg-[var(--surface)] p-4 text-sm leading-relaxed text-[var(--muted-ink)]">
              {content.notice}
            </p>
            <div className="space-y-2">
              <p className="flex items-center justify-between gap-3 text-sm font-semibold">
                <span id="lesson-progress-label">{content.progress}</span>
                <span className="font-data tabular-nums">
                  {state.step}/{cards.length}
                </span>
              </p>
              <progress
                aria-labelledby="lesson-progress-label"
                value={state.step}
                max={cards.length}
                className="h-3 w-full accent-[var(--banknote-green)]"
              />
            </div>
          </aside>

          <section
            aria-labelledby="lesson-card-heading"
            className="min-w-0 rounded-[16px] border border-[var(--ledger-rule)] bg-[var(--surface)] p-5 shadow-sm sm:p-8"
          >
            {complete ? (
              <div className="space-y-5">
                <CheckCircle2 className="size-12 text-[var(--banknote-green)]" aria-hidden="true" />
                <h2
                  id="lesson-card-heading"
                  ref={headingRef}
                  tabIndex={-1}
                  className="text-3xl font-bold tracking-tight"
                >
                  {content.complete}
                </h2>
                <p className="text-lg leading-relaxed text-[var(--muted-ink)]">
                  {content.takeaway}
                </p>
                <Button type="button" size="lg" onClick={() => dispatch({ type: 'reset' })}>
                  <RotateCcw aria-hidden="true" /> {content.restart}
                </Button>
              </div>
            ) : card ? (
              <div className="space-y-5">
                <p className="font-data text-xs font-medium tracking-wide text-[var(--ledger-blue)] uppercase">
                  {card.topic}
                </p>
                <h2
                  id="lesson-card-heading"
                  ref={headingRef}
                  tabIndex={-1}
                  className="font-display balance-text text-2xl leading-tight font-bold tracking-tight sm:text-3xl"
                >
                  {card.title}
                </h2>
                <p className="leading-relaxed text-[var(--muted-ink)]">{card.explanation}</p>
                <div className="space-y-1 rounded-[10px] border border-[var(--ledger-rule)] bg-[var(--blue-wash)] p-4">
                  <p className="font-data text-xs font-medium text-[var(--ledger-blue)] uppercase">
                    {content.example}
                  </p>
                  <p className="leading-relaxed font-semibold">{card.example}</p>
                </div>
                <fieldset className="space-y-3">
                  <legend className="font-display text-lg leading-snug font-bold">
                    {card.question}
                  </legend>
                  <p className="text-sm text-[var(--muted-ink)]">{content.select}</p>
                  {card.choices.map((choice, index) => (
                    <button
                      key={index}
                      type="button"
                      aria-pressed={state.choice === index}
                      aria-disabled={solved}
                      tabIndex={solved && state.choice !== index ? -1 : 0}
                      onClick={() => dispatch({ type: 'choose', choice: index })}
                      className={cn(
                        'flex min-h-12 w-full items-start gap-3 rounded-[10px] border border-[var(--ledger-rule)] p-3 text-left leading-relaxed hover:border-[var(--ledger-blue)] focus-visible:outline',
                        state.choice === index &&
                          (solved
                            ? 'border-[var(--banknote-green)] bg-[var(--green-wash)]'
                            : 'border-[var(--risk-brick)] bg-[var(--risk-wash)]')
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="font-data mt-0.5 grid size-7 shrink-0 place-items-center rounded-[6px] border border-[var(--ledger-rule)] bg-[var(--surface)] text-sm"
                      >
                        {String.fromCharCode(65 + index)}
                      </span>
                      <span className="min-w-0">{choice}</span>
                    </button>
                  ))}
                </fieldset>
                <div
                  ref={feedbackRef}
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                  className="min-h-8 text-sm"
                >
                  {state.choice !== null && (
                    <div
                      className={cn(
                        'rounded-[10px] border p-3',
                        solved
                          ? 'border-[var(--banknote-green)] bg-[var(--green-wash)] text-[var(--banknote-green)]'
                          : 'border-[var(--risk-brick)] bg-[var(--risk-wash)] text-[var(--risk-brick)]'
                      )}
                    >
                      <p className="font-semibold">{solved ? content.correct : content.retry}</p>
                      <p className="mt-1 leading-relaxed">{lessonFeedback(card, state.choice)}</p>
                    </div>
                  )}
                </div>
                <Button
                  type="button"
                  size="lg"
                  className="w-full sm:w-auto"
                  disabled={!solved}
                  onClick={() => dispatch({ type: 'next' })}
                >
                  {state.step === cards.length - 1 ? content.finish : content.next}
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </main>
  );
}
