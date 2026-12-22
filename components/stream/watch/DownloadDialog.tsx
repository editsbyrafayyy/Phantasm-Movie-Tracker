import { ExternalLink } from 'lucide-react';
import Modal from '@/components/ui/Modal';

/** Searches for the film on outside download sites. Each opens in a new tab. */
export default function DownloadDialog({ title, year, onClose }: { title: string; year?: number | null; onClose: () => void }) {
  const q = encodeURIComponent(`${title} ${year ?? ''}`.trim());
  const sites = [
    { name: 'YTS', href: `https://yts.mx/browse-movies/${encodeURIComponent(title)}` },
    { name: 'Torrentz2', href: `https://torrentz2.nz/search?q=${q}` },
    { name: '1337x', href: `https://1337x.to/search/${q}/1/` },
  ];
  return (
    <Modal title="Download" onClose={onClose} size="sm">
      <p className="dialog-body">Search for <strong>{title}</strong> on:</p>
      <ul className="watch-download-list">
        {sites.map(s => (
          <li key={s.name}>
            <a href={s.href} target="_blank" rel="noopener noreferrer" className="btn-secondary watch-download-link">
              {s.name}
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
