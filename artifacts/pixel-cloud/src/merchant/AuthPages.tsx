import { SignIn, SignUp } from '@clerk/react';
import { Link } from 'wouter';
import { ArrowLeft } from 'lucide-react';
import { PcMark } from './PcMark';
import './merchant.css';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function AuthShell({ children, note }: { children: React.ReactNode; note: string }) {
  return (
    <div className="mc-auth">
      <aside className="mc-auth-side">
        <Link href="/" className="mc-brand" data-testid="link-storefront">
          <PcMark /> <span>pixel cloud</span>
        </Link>
        <div>
          <p className="mc-kicker">Merchant studio</p>
          <h1>Every setup on the shelf starts here.</h1>
          <p className="mc-auth-note">{note}</p>
        </div>
        <Link href="/" className="mc-ghost-link" data-testid="link-back-store">
          <ArrowLeft size={14} /> Back to the storefront
        </Link>
      </aside>
      <main className="mc-auth-main">{children}</main>
    </div>
  );
}

export function SignInPage() {
  return (
    <AuthShell note="Sign in to draft, review and publish catalog pieces. Access is limited to accounts the owner has granted merchant role.">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} fallbackRedirectUrl={`${basePath}/merchant`} />
    </AuthShell>
  );
}

export function SignUpPage() {
  return (
    <AuthShell note="Creating an account does not grant catalog access on its own. The store owner assigns merchant role separately.">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} fallbackRedirectUrl={`${basePath}/merchant`} />
    </AuthShell>
  );
}
