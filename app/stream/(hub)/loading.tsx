import BrowseSkeleton from '@/components/browse/BrowseSkeleton';

// In a (group) folder so it stays this page's own: one level up, it would cover title pages and the player too.
export default function StreamLoading() {
  return <BrowseSkeleton />;
}
