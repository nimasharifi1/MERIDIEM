import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { apiSend } from '@/lib/api';
import useAction from '@/lib/useAction';

export default function PasswordForm() {
  const action = useAction();

  function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget; // read before the await: currentTarget is cleared afterwards
    const { currentPassword, newPassword } = Object.fromEntries(
      new FormData(form),
    );

    action.run(async () => {
      await apiSend('PATCH', '/api/account/password', {
        currentPassword,
        newPassword,
      });
      form.reset();
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-8">
      <Input
        label="Current password"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        error={action.fields.currentPassword}
      />
      <Input
        label="New password"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters."
        error={action.fields.newPassword}
      />

      {action.formError && (
        <p role="alert" className="text-small text-error">
          {action.formError}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" loading={action.pending}>
          Change password
        </Button>
        {action.done && (
          <p role="status" className="text-small text-success">
            Password changed. Your other devices were signed out.
          </p>
        )}
      </div>
    </form>
  );
}
