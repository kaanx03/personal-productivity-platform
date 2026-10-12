import { Button } from '../../components/ui/Button';
import { Panel } from '../../components/ui/Panel';
import { SettingRow } from '../../components/ui/SettingRow';
import { Stepper } from '../../components/ui/Stepper';
import { today as todayFn } from '../../domain/dates';
import { latestWeight, weightSeries } from '../../domain/nutrition';
import { macroTargets } from '../../domain/plan';
import { EAT_LIMITS } from '../../domain/profile';
import { useI18n } from '../../i18n';
import { useAppStore } from '../../store/useAppStore';

/**
 * The day's calorie goal, and the grams it splits into. Opened from Goal on the Calories
 * hero; it was a row in Settings until the owner had every page's settings put on its own
 * page (October 2026). The plan sets it in the setup; this is where it is changed by hand.
 */
export function CalorieGoalPanel({ onClose }: { onClose: () => void }) {
  const tx = useI18n();
  const goals = useAppStore((s) => s.data.goals);
  const weights = useAppStore((s) => s.data.weights);
  const goal = useAppStore((s) => s.data.profile.goal);
  const setGoals = useAppStore((s) => s.setGoals);
  const macros = macroTargets(
    goals.eat,
    latestWeight(weightSeries(weights, todayFn(), 90))?.kg,
    goal,
  );

  return (
    <Panel
      title={tx.t('calories.goalTitle')}
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          {tx.t('common.done')}
        </Button>
      }
    >
      <SettingRow title={tx.t('settings.eatLabel')} body={tx.t('settings.caloriesBody')}>
        <div className="max-w-[220px]">
          <p className="font-ui text-label uppercase text-ink-3 mb-2">{tx.t('settings.eat')}</p>
          <Stepper
            label={tx.t('settings.eatLabel')}
            value={goals.eat}
            step={50}
            min={EAT_LIMITS.min}
            max={EAT_LIMITS.max}
            unit="kcal"
            onChange={(eat) => setGoals({ eat })}
          />
        </div>
        {/* The grams follow from the calories, the latest weight and the goal. */}
        <p className="mt-3 text-meta text-ink-3">
          {tx.t('settings.macros', {
            p: tx.num(macros.protein),
            c: tx.num(macros.carbs),
            f: tx.num(macros.fat),
          })}
        </p>
      </SettingRow>
    </Panel>
  );
}
