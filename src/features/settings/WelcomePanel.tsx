import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import { Panel } from '../../components/ui/Panel';
import { NAME_MAX, useProfile } from '../../lib/profilePref';

/**
 * The first open: one question, what to call you, and nothing else. Skipping is as good
 * as answering — either way it is not asked again, and the name can be set in Settings.
 */
export function WelcomePanel({ onClose }: { onClose: () => void }) {
  const setProfile = useProfile((s) => s.set);
  const [name, setName] = useState('');

  function finish(withName: boolean) {
    setProfile({ welcomed: true, ...(withName ? { name } : {}) });
    onClose();
  }

  return (
    <Panel
      title="Welcome to Aura"
      onClose={() => finish(false)}
      footer={
        <>
          <Button variant="ghost" onClick={() => finish(false)}>
            Skip
          </Button>
          <Button type="submit" form="welcome-form" variant="primary" disabled={!name.trim()}>
            Continue
          </Button>
        </>
      }
    >
      <form
        id="welcome-form"
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) finish(true);
        }}
      >
        <p className="text-body text-ink-2">
          nowhere else.
        </p>
        <Field
          label="What should we call you?"
          hint="It greets you on Today. Change it in Settings."
        >
          {(id, describedBy) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              value={name}
              maxLength={NAME_MAX}
              placeholder="Your name"
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
      </form>
    </Panel>
  );
}
