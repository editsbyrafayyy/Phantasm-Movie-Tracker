import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import PageHeader from '@/components/ui/PageHeader';

const ONBOARD_STEPS = [
  { href: '/add',       title: 'Log a film',     body: 'Search for anything you’ve watched and score it. Same eight categories I use.' },
  { href: '/stream',    title: 'Find something', body: 'Pick a genre or a mood, watch it right here, then rate it straight from the player.' },
  { href: '/watchlist', title: 'Save for later', body: 'Put things in Watch Later so you don’t forget about them.' },
];

/** A member's first visit: what the vault is for and where to start. Also its own loading screen. */
export default function VaultOnboarding({ actions }: { actions?: React.ReactNode }) {
  return (
    <>
      <div className="vault-content vault-head">
        <PageHeader title="Your" accent="vault" actions={actions} eyebrow="Nothing rated yet" subtitle="Anything you rate ends up here. Your stats show up on your profile once there’s enough to work with." />
      </div>
      <div className="vault-content">
        <ol className="vault-onboard">
          {ONBOARD_STEPS.map((step, i) => (
            <li key={step.href}>
              <Link href={step.href} className="vault-onboard-step">
                <span className="vault-onboard-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <span className="vault-onboard-title">{step.title}</span>
                <span className="vault-onboard-body">{step.body}</span>
                <ArrowRight size={18} className="vault-onboard-arrow" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
