import { VaultSkeleton } from '@/components/vault/VaultSkeleton';

// In a (group) folder so it stays this page's own: one level up, it would cover film pages too.
export default function VaultLoading() {
  return (
    <div className="vault-page">
      <VaultSkeleton />
    </div>
  );
}
