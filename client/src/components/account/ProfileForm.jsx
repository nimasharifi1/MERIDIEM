import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { useAuth } from '@/context/auth';
import { apiSend } from '@/lib/api';
import useAction from '@/lib/useAction';

export default function ProfileForm() {
  const { user, updateUser } = useAuth();
  const action = useAction();

  function handleSubmit(event) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get('name');
    action.run(async () => {
      const { user: updated } = await apiSend('PATCH', '/api/account', {
        name,
      });
      updateUser(updated);
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-8">
      <Input
        label="Name"
        name="name"
        autoComplete="name"
        defaultValue={user.name}
        error={action.fields.name}
      />

      <div>
        <p className="type-label text-umber">Email</p>
        <p className="mt-2 text-body">{user.email}</p>
      </div>

      {action.formError && (
        <p role="alert" className="text-small text-error">
          {action.formError}
        </p>
      )}

      <div className="flex items-center gap-4">
        <Button type="submit" loading={action.pending}>
          Save
        </Button>
        {action.done && (
          <p role="status" className="text-small text-success">
            Saved.
          </p>
        )}
      </div>
    </form>
  );
}
