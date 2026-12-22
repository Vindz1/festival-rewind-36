// src/components/studio/StepStack.tsx — le Studio en volets, comme des pochettes de vinyles empilées.
// Une seule étape est ouverte. Sur ordinateur, les autres sont rangées en tranches verticales ; sur téléphone, une rangée de quatre pastilles.
// Toutes les tranches ont le même style « sticker » (blanc cerné de noir) : l'étape se repère à son numéro.
// Toutes les étapes restent montées (seulement masquées) : une recherche ou une affiche collée n'est pas perdue en changeant d'étape.
import { ReactNode } from 'react';
import { Groove } from '@/components/vinyl/Ui';

export interface StackStep {
  key: string;
  title: string;
  /** Nom court, pour la rangée d'étapes du téléphone. */
  short: string;
  /** Résumé affiché sur la tranche (ex. « 12 concerts »). */
  summary?: string;
  /** Couleur de la pochette (tranche et bandeau). */
  color: string;
  /** Couleur du texte sur cette couleur. */
  fg: string;
  /** L'étape peut-elle être ouverte maintenant ? */
  reachable: boolean;
  /** Boutons en haut à droite du volet ouvert (ex. « Continuer »). */
  actions?: ReactNode;
  content: ReactNode;
}

interface Props {
  steps: StackStep[];
  active: number;
  onGo: (i: number) => void;
}

function Spine({ step, index, done, onClick }: { step: StackStep; index: number; done: boolean; onClick: () => void }) {
  const lit = step.reachable;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!lit}
      data-testid={`spine-${step.key}`}
      aria-label={`Étape ${index + 1} : ${step.title}${step.summary ? ` (${step.summary})` : ''}`}
      className={`group relative hidden h-12 w-full items-center gap-3 overflow-hidden rounded-[14px] px-3 text-left transition-[transform,box-shadow] duration-100 lg:flex lg:h-full lg:min-h-[560px] lg:w-14 lg:flex-col lg:justify-start lg:gap-4 lg:px-0 lg:py-4 ${
        lit
          ? 'cursor-pointer border-[2.5px] border-[var(--sl-ink)] bg-[var(--sl-paper)] text-[var(--sl-ink)] shadow-[3px_3px_0_var(--sl-ink)] hover:-translate-x-px hover:-translate-y-px hover:shadow-[4px_4px_0_var(--sl-ink)]'
          : 'cursor-default border-2 border-dashed border-[var(--sl-muted)]/50 bg-[var(--sl-paper-dim)] text-[var(--sl-muted)]'
      }`}
    >
      <span
        className={`sl-display flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-base leading-none ${
          done ? 'border-[var(--sl-ink)] bg-[var(--sl-gold)] text-[var(--sl-ink)]'
          : lit ? 'border-[var(--sl-ink)] bg-[var(--sl-ink)] text-[var(--sl-paper)]'
          : 'border-current'
        }`}
      >
        {done ? '✓' : index + 1}
      </span>
      <span className="flex min-w-0 flex-1 items-baseline gap-2 lg:flex-none lg:rotate-180 lg:[text-orientation:sideways] lg:[writing-mode:vertical-rl]">
        <span className="sl-display shrink-0 text-base leading-none sm:text-lg">{step.title}</span>
        {step.summary && <span className="truncate text-[10.5px] font-bold uppercase tracking-[0.1em] opacity-70">{step.summary}</span>}
      </span>
      {lit && <span className="hidden shrink-0 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-[var(--sl-gold)] sm:inline lg:hidden">Ouvrir</span>}
    </button>
  );
}

/** Téléphone : les quatre étapes sur une ligne (l'étape en cours est noire, les étapes faites sont cochées). */
function Stepper({ steps, active, onGo }: Props) {
  return (
    <nav aria-label="Étapes" className="mb-3 grid grid-cols-4 gap-1.5 lg:hidden">
      {steps.map((s, i) => {
        const on = i === active;
        const done = i < active && s.reachable;
        return (
          <button
            key={s.key}
            type="button"
            onClick={() => onGo(i)}
            disabled={!s.reachable}
            data-testid={`step-${s.key}`}
            aria-current={on ? 'true' : undefined}
            className={`flex min-w-0 flex-col items-center gap-1 rounded-xl border-2 py-1.5 ${
              on ? 'border-[var(--sl-ink)] bg-[var(--sl-ink)] text-[var(--sl-paper)]'
              : s.reachable ? 'border-[var(--sl-ink)] bg-[var(--sl-paper)]'
              : 'border-dashed border-[var(--sl-muted)]/50 text-[var(--sl-muted)]'
            }`}
          >
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-black leading-none ${
              on || done ? 'bg-[var(--sl-gold)] text-[var(--sl-ink)]' : s.reachable ? 'bg-[var(--sl-ink)] text-[var(--sl-paper)]' : 'border-2 border-current'
            }`}>{done ? '✓' : i + 1}</span>
            <span className="max-w-full truncate text-[10px] font-extrabold uppercase tracking-[0.04em]">{s.short}</span>
          </button>
        );
      })}
    </nav>
  );
}

export default function StepStack({ steps, active, onGo }: Props) {
  return (
    <div id="studio" className="scroll-mt-16 lg:scroll-mt-20">
    <Stepper steps={steps} active={active} onGo={onGo} />
    <div className="flex flex-col lg:min-h-[560px] lg:flex-row lg:items-stretch lg:gap-2.5">
      {steps.map((s, i) => {
        const on = i === active;
        return (
          <section key={s.key} className={on ? 'min-w-0 flex-1' : 'hidden shrink-0 lg:block lg:w-14'} data-step={s.key} aria-current={on ? 'step' : undefined}>
            {!on && <Spine step={s} index={i} done={i < active && s.reachable} onClick={() => onGo(i)} />}
            <div className={on ? 'flex h-full flex-col lg:overflow-hidden lg:rounded-[18px] lg:border-[3px] lg:border-[var(--sl-ink)] lg:bg-[var(--sl-paper)] lg:shadow-[5px_5px_0_var(--sl-ink)] lg:animate-in lg:fade-in lg:slide-in-from-right-4 lg:duration-300' : 'hidden'}>
              <header className="relative hidden overflow-hidden border-b-[3px] border-[var(--sl-ink)] px-4 py-4 md:px-6 lg:block" style={{ background: s.color, color: s.fg }}>
                {/* le disque qui dépasse de la pochette */}
                <Groove className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 opacity-20" />
                <div className="relative flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[var(--sl-gold-bright)]">Étape {i + 1} / {steps.length}</p>
                    <h2 className="sl-display mt-1.5 text-[1.7rem] leading-none md:text-4xl">{s.title}</h2>
                  </div>
                  {s.actions && <div className="flex flex-wrap items-center gap-2">{s.actions}</div>}
                </div>
              </header>
              <div className="min-w-0 flex-1 lg:p-8">{s.content}</div>
            </div>
          </section>
        );
      })}
    </div>
    </div>
  );
}
