'use client';

import { useEffect, useRef, useState } from 'react';
import { RULES, type RulesId } from './rules';

/** The round "?" in a game's top corner, and the rules it opens. */
export function RulesButton({ game }: { game: RulesId }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const { title, goal, sections } = RULES[game];

  // Keys belong to the dialog while it is open: reading must not fold a hand or start a spin.
  useEffect(() => {
    if (!open) return;
    const swallow = (event: KeyboardEvent) => event.stopPropagation();
    window.addEventListener('keydown', swallow, true);
    return () => window.removeEventListener('keydown', swallow, true);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label={`How to play ${title}`}
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
        className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-[#e4c36a]/45 text-lg leading-none font-extrabold text-[#f0d78c] hover:border-[#e4c36a] hover:bg-[#e4c36a]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0d78c]"
      >
        ?
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={`rules-${game}`}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current.close();
        }}
        className="m-auto max-h-[calc(100dvh-24px)] w-[min(600px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-[#e4c36a]/45 bg-[#12151b] p-0 text-left text-base font-normal text-[#f6f1e7] backdrop:bg-black/70"
      >
        <div className="flex max-h-[calc(100dvh-26px)] flex-col">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
            <h2 id={`rules-${game}`} className="m-0 font-display text-3xl leading-none font-bold text-[#f0d78c]">
              {title}
            </h2>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="min-h-10 cursor-pointer rounded-xl border border-[#e4c36a]/35 px-4 font-bold text-[#e7dcc8] hover:border-[#e4c36a] focus-visible:outline-2 focus-visible:outline-[#f0d78c]"
            >
              Close
            </button>
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-label="Rules"
            className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 pb-5 outline-none [scrollbar-color:#6b5a33_transparent] [scrollbar-width:thin] sm:px-5"
          >
            <p className="m-0 text-lg leading-snug font-semibold text-balance">{goal}</p>
            {sections.map((section) => (
              <section key={section.title} className={section.keyboard ? '[@media(hover:none)]:hidden' : ''}>
                <h3 className="mt-5 mb-1.5 text-base font-bold text-[#f0d78c]">{section.title}</h3>
                {section.points && (
                  <ul className="m-0 list-disc space-y-1.5 pl-5 text-[0.95rem] leading-snug text-[#e7dcc8] marker:text-[#e4c36a]">
                    {section.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
                {section.rows && (
                  <dl className="m-0 text-[0.95rem] leading-snug">
                    {section.rows.map(([name, meaning]) => (
                      <div key={name} className="grid grid-cols-[2fr_3fr] gap-3 border-t border-white/10 py-1.5 first:border-t-0">
                        <dt className="font-bold">{name}</dt>
                        <dd className="m-0 text-[#e7dcc8]">{meaning}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </section>
            ))}
          </div>
        </div>
      </dialog>
    </>
  );
}
