// src/components/studio/StepStack.tsx — le Studio en volets, comme des pochettes de vinyles empilées.
// Une seule étape est ouverte ; les autres sont rangées en tranches (bandeaux sur mobile, tranches verticales sur ordinateur).
// Toutes les étapes restent montées (seulement masquées) : une recherche ou une affiche collée n'est pas perdue en changeant d'étape.
import { ReactNode } from 'react';
import { Groove } from '@/components/vinyl/Ui';

export interface StackStep {
  key: string;
  title: string;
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
      className={`group relative flex h-12 w-full items-center gap-3 overflow-hidden rounded-md px-3 text-left transition-[filter,transform] lg:h-full lg:min-h-[560px] lg:w-14 lg:flex-col lg:justify-start lg:gap-4 lg:px-0 lg:py-4 ${
        lit ? 'cursor-pointer shadow-md hover:brightness-110 lg:hover:-translate-y-1' : 'cursor-default border border-dashed border-[var(--sl-groove)]'
      }`}
      style={lit ? { background: step.color, color: step.fg } : { background: 'var(--sl-paper-dim)', color: 'var(--sl-muted)' }}
    >
      {/* filet doré, comme le liseré d'une tranche de pochette */}
      {lit && <span className="absolute inset-y-0 left-0 w-1 bg-[var(--sl-gold-bright)] opacity-60 lg:inset-x-0 lg:bottom-auto lg:h-1 lg:w-auto" aria-hidden="true" />}
      <span
        className="sl-display flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-lg leading-none"
        style={{ borderColor: 'currentColor' }}
      >
        {done ? '✓' : index + 1}
      </span>
      <span className="flex min-w-0 flex-1 items-baseline gap-2 lg:flex-none lg:rotate-180 lg:[text-orientation:sideways] lg:[writing-mode:vertical-rl]">
        <span className="sl-display shrink-0 text-lg leading-none">{step.title}</span>
        {step.summary && <span className="sl-mono truncate text-[10px] uppercase tracking-widest opacity-75">{step.summary}</span>}
      </span>
      {lit && <span className="sl-mono hidden shrink-0 text-[10px] uppercase tracking-widest opacity-70 sm:inline lg:hidden">Ouvrir</span>}
    </button>
  );
}

export default function StepStack({ steps, active, onGo }: Props) {
  return (
    <div id="studio" className="flex scroll-mt-20 flex-col gap-2 lg:min-h-[560px] lg:flex-row lg:items-stretch lg:gap-2.5">
      {steps.map((s, i) => {
        const on = i === active;
        return (
          <section key={s.key} className={on ? 'min-w-0 flex-1' : 'shrink-0 lg:w-14'} data-step={s.key} aria-current={on ? 'step' : undefined}>
            {!on && <Spine step={s} index={i} done={i < active && s.reachable} onClick={() => onGo(i)} />}
            <div className={on ? 'flex h-full flex-col overflow-hidden rounded-lg border border-[var(--sl-groove)] bg-[var(--sl-paper)] shadow-xl animate-in fade-in slide-in-from-bottom-2 lg:slide-in-from-bottom-0 lg:slide-in-from-right-4 duration-300' : 'hidden'}>
              <header className="relative overflow-hidden px-4 py-4 md:px-6" style={{ background: s.color, color: s.fg }}>
                {/* le disque qui dépasse de la pochette */}
                <Groove className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 opacity-20" />
                <div className="relative flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="sl-mono text-[10px] uppercase tracking-[0.3em] opacity-80">Étape {i + 1} / {steps.length}</p>
                    <h2 className="sl-display mt-1 text-3xl leading-none md:text-4xl">{s.title}</h2>
                  </div>
                  {s.actions && <div className="flex flex-wrap items-center gap-2">{s.actions}</div>}
                </div>
              </header>
              <div className="min-w-0 flex-1 p-3 sm:p-4 md:p-8">{s.content}</div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
