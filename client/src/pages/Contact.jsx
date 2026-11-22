import { TextArea } from '@/components/admin/fields';
import ContentPage from '@/components/layout/ContentPage';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { CONTACT_EMAIL } from '@/config';
import { apiSend } from '@/lib/api';
import useAction from '@/lib/useAction';

export default function Contact() {
  const action = useAction();

  function handleSubmit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    action.run(() =>
      apiSend('POST', '/api/contact', {
        name: data.get('name'),
        email: data.get('email'),
        message: data.get('message'),
        website: data.get('website'),
      }),
    );
  }

  return (
    <ContentPage
      eyebrow="Help"
      title="Contact"
      intro="Questions about fit, fabric, an order or a return? Write to us and we will answer as soon as we can, usually within one working day."
    >
      <div className="grid gap-12 lg:grid-cols-5">
        <div className="lg:col-span-3">
          {action.done ? (
            <div role="status">
              <p className="font-display text-h3">
                Thank you. Your message is with us.
              </p>
              <p className="mt-3 text-body text-umber">
                We will reply to the email address you gave.
              </p>
            </div>
          ) : (
            <form
              noValidate
              onSubmit={handleSubmit}
              className="flex flex-col gap-8"
            >
              <Input
                label="Name"
                name="name"
                autoComplete="name"
                error={action.fields.name}
              />
              <Input
                label="Email"
                name="email"
                type="email"
                autoComplete="email"
                error={action.fields.email}
              />
              <TextArea
                label="Message"
                name="message"
                rows={6}
                error={action.fields.message}
              />

              {/* Honeypot: people never see this field. Bots fill it, and then nothing is saved. */}
              <div
                aria-hidden="true"
                className="absolute left-[-9999px] h-0 w-0 overflow-hidden"
              >
                <label>
                  Leave this field empty
                  <input name="website" tabIndex={-1} autoComplete="off" />
                </label>
              </div>

              {action.formError && (
                <p role="alert" className="text-small text-error">
                  {action.formError}
                </p>
              )}
              <div>
                <Button type="submit" loading={action.pending}>
                  Send message
                </Button>
              </div>
            </form>
          )}
        </div>

        <aside aria-label="Other ways to reach us" className="lg:col-span-2">
          <h2 className="type-label text-umber">Email</h2>
          <p className="mt-3 text-body">
            <a href={`mailto:${CONTACT_EMAIL}`} className="link-draw">
              {CONTACT_EMAIL}
            </a>
          </p>
          <h2 className="type-label mt-8 text-umber">About an order</h2>
          <p className="mt-3 text-body text-umber">
            Please include your order number (it looks like MER-ABCD2345) and
            the email address used at checkout.
          </p>
        </aside>
      </div>
    </ContentPage>
  );
}
