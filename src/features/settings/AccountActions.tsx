import { Button } from '../../components/ui/Button';
import { signOut } from '../../cloud/auth';
import { useI18n } from '../../i18n';

/** Signing out, on this device or on every one at once (with the record in an account). */
export function AccountActions() {
  const tx = useI18n();
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" icon="logout" onClick={() => void signOut()}>
        {tx.t('auth.signOut')}
      </Button>
      <Button variant="ghost" onClick={() => void signOut('global')}>
        {tx.t('cloud.signOutAll')}
      </Button>
    </div>
  );
}
