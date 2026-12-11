// import { Link } from 'react-router-dom';

// import Button from '@/components/ui/Button';
// import Input from '@/components/ui/Input';
// import { apiSend } from '@/lib/api';
// import useAction from '@/lib/useAction';

// /* Saves the address to the server. The server answers the same way for a new and a repeat address. */
// export default function Newsletter() {
//   const action = useAction();

//   function handleSubmit(event) {
//     event.preventDefault();
//     const email = new FormData(event.currentTarget).get('email');
//     action.run(() => apiSend('POST', '/api/newsletter', { email }));
//   }

//   return (
//     <section
//       aria-labelledby="newsletter-heading"
//       className="container-page py-16 md:py-24 lg:py-32"
//     >
//       <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-16">
//         <div className="lg:col-span-6">
//           <h2 id="newsletter-heading" className="font-display text-h2">
//             Letters from Meridiem.
//           </h2>
//           <p className="mt-4 max-w-[46ch] text-body text-umber">
//             New arrivals, and the occasional note on fabric and care. No more
//             than once a month.
//           </p>
//         </div>

//         <div className="lg:col-span-5 lg:col-start-8">
//           {action.done ? (
//             <div role="status">
//               <p className="font-display text-h3">
//                 Thank you. You are on the list.
//               </p>
//               <p className="mt-3 text-small text-umber">
//                 We do not send a confirmation email yet. To leave the list,
//                 write to us from the contact page.
//               </p>
//             </div>
//           ) : (
//             <form noValidate onSubmit={handleSubmit}>
//               <div className="flex items-end gap-4">
//                 <Input
//                   className="flex-1"
//                   label="Email"
//                   type="email"
//                   name="email"
//                   autoComplete="email"
//                   placeholder="you@example.com"
//                   error={action.fields.email}
//                 />
//                 <Button type="submit" loading={action.pending}>
//                   Subscribe
//                 </Button>
//               </div>
//               {action.formError && (
//                 <p role="alert" className="mt-3 text-small text-error">
//                   {action.formError}
//                 </p>
//               )}
//               <p className="mt-4 text-small text-umber">
//                 By subscribing you agree to our{' '}
//                 <Link to="/privacy" className="link-draw text-ink">
//                   privacy policy
//                 </Link>
//                 .
//               </p>
//             </form>
//           )}
//         </div>
//       </div>
//     </section>
//   );
// }

export default function Newsletter() {
  return (
    <section
      aria-labelledby="newsletter-heading"
      className="container-page py-16 md:py-24 lg:py-32"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-6">
          <h2 id="newsletter-heading" className="font-display text-h2">
            Letters from Meridiem.
          </h2>
          <p className="mt-4 max-w-[46ch] text-body text-umber">
            New arrivals, and the occasional note on fabric and care. No more
            than once a month.
          </p>
        </div>

        <div className="lg:col-span-5 lg:col-start-8 flex items-center">
          <div
            role="status"
            className="w-full border border-stone/60 bg-paper px-6 py-7 md:px-8"
          >
            <p className="font-display text-h3">Coming soon.</p>
            <p className="mt-3 text-small text-umber">
              Our newsletter isn't available just yet. Stay tuned for updates
              from Meridiem.
            </p>
            <div className="mt-6 h-px w-full bg-stone/60" />
            <p className="mt-3 text-[11px] uppercase tracking-[0.16em] text-umber">
              Newsletter · Currently unavailable
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
