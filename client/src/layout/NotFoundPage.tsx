import { Link } from 'react-router';
import { primaryButtonClass } from '../ui/styles';
import { PageTitle } from '../ui/PageTitle';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      <PageTitle>Page not found</PageTitle>
      <h1 className="font-display text-3xl text-ink">Page not found</h1>
      <p className="mt-2 text-ink-soft">This ticket does not match any page we know.</p>
      <Link to="/" className={`mt-6 inline-block ${primaryButtonClass}`}>
        Go to events
      </Link>
    </div>
  );
}
