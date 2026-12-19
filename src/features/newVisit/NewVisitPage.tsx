import { Link } from 'react-router';

/** Placeholder until Phase 1 (patients and visits). */
export function NewVisitPage() {
  return (
    <section>
      <h1>New patient</h1>
      <p className="muted">Coming in Phase 1.</p>
      <Link to="/">Back to board</Link>
    </section>
  );
}
