import { longDate, today } from '../domain/dates';

type HeaderProps = {
  onHome: () => void;
  onSealDay: () => void;
};

export function Header({ onHome, onSealDay }: HeaderProps) {
  return (
    <header
      className="bg-azure-deep text-on-primary sticky z-40 border-b border-white/10"
      style={{ top: 'env(safe-area-inset-top, 0px)' }}
    >
      <div className="flex justify-between items-center gap-3 w-full px-4 md:px-8 h-14">
        <button
          type="button"
          onClick={onHome}
          className="text-[20px] tracking-tight text-surface-bright font-semibold flex items-center gap-2.5"
        >
          <span className="w-2.5 h-2.5 circ bg-gold-leaf inline-block shadow-[0_0_8px_rgba(181,135,52,0.8)]" />
          Aura
        </button>
        <span className="hidden md:inline text-azure-pale/70 text-body-sm">
          {longDate(today())}
        </span>
        <button
          type="button"
          onClick={onSealDay}
          className="bg-primary-container hover:bg-primary text-on-primary px-3 py-1.5 rounded text-label-md uppercase border border-gold-leaf/40 flex items-center gap-1.5 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)] transition-colors"
        >
          <span className="text-gold-leaf text-xs">✦</span>
          <span>Seal the Day</span>
        </button>
      </div>
    </header>
  );
}
