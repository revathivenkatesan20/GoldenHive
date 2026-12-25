import { useState } from 'react';
import { Menu, X } from 'lucide-react';

interface HeaderProps {
  onStartProject: () => void;
}

const NAV_LINKS = [
  { label: 'Selected Work', href: '#work' },
  { label: 'Capabilities', href: '#capabilities' },
  { label: 'Process', href: '#process' },
  { label: 'Inquire', href: '#inquire' },
];

export function Header({ onStartProject }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleActionClick = () => {
    setMobileMenuOpen(false);
    onStartProject();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#111315]/10 bg-[#F6F7F8]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-6 lg:px-8">
        <a
          href="#top"
          className="shrink-0 whitespace-nowrap font-display text-lg font-bold tracking-tight text-[#111315] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E40AF]"
        >
          Kestrel Studio
        </a>

        <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="shrink-0 whitespace-nowrap border-b border-transparent py-1 text-sm font-medium text-[#474D57] transition-colors duration-150 hover:border-[#111315] hover:text-[#111315] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E40AF]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={handleActionClick}
            className="hidden shrink-0 whitespace-nowrap rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#1E3A8A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] md:inline-flex"
          >
            Start a Project
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[#111315]/15 text-[#111315] transition-colors hover:bg-[#111315]/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-[#111315]/10 bg-[#F6F7F8] px-6 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2.5 text-sm font-medium text-[#111315] transition-colors hover:text-[#1E40AF]"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={handleActionClick}
              className="mt-3 w-full rounded-md bg-[#1E40AF] px-4 py-2.5 text-center text-sm font-medium text-white transition-colors hover:bg-[#1E3A8A]"
            >
              Start a Project
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
