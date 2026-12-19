import LockedDoor from '@/components/brand/LockedDoor';
import PageHeader from '@/components/ui/PageHeader';

/** Sign-in while it loads: the same locked door and form, not yet usable. */
export default function LoginLoading() {
  return (
    <section className="login-page" aria-busy="true" aria-label="Loading sign in">
      <div className="login-container">
        <LockedDoor state="shut" />
        <PageHeader title="Sign in" subtitle="Phantasm is invite-only. Use the account I set up for you." className="login-header" />
        <div className="login-form" aria-hidden="true">
          {['Email', 'Password'].map(l => <div key={l} className="form-field"><p className="form-label">{l}</p><div className="form-input">&nbsp;</div></div>)}
          <span className="btn-primary">Sign in</span>
        </div>
      </div>
    </section>
  );
}
