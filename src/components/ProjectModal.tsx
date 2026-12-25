import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react';
import type { DisciplineCategory, ProjectItem } from '../data/studio';
import { StudioImage } from './StudioImage';

interface ProjectModalProps {
  project: ProjectItem | null;
  onClose: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onInquireDiscipline: (category: DisciplineCategory, projectTitle: string) => void;
}

export function ProjectModal({
  project,
  onClose,
  onPrevious,
  onNext,
  onInquireDiscipline,
}: ProjectModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!project) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowLeft') {
        onPrevious();
      } else if (event.key === 'ArrowRight') {
        onNext();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [project, onClose, onPrevious, onNext]);

  if (!project) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111315]/70 p-4 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#111315]/10 px-6 py-4">
          <div className="flex min-w-0 items-center gap-2 text-xs text-[#525866]">
            <span className="truncate font-medium text-[#111315]">{project.category}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0 tabular-nums">{project.year}</span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span className="hidden truncate sm:inline">{project.location}</span>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close case study"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#111315]/15 text-[#111315] transition-colors duration-150 hover:bg-[#F6F7F8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto">
          <div className="aspect-[16/9] w-full overflow-hidden bg-[#E7E9ED]">
            <StudioImage
              src={project.imageUrl}
              alt={project.imageAlt}
              title={project.title}
              category={project.category}
              className="h-full w-full"
            />
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 border-b border-[#111315]/10 pb-6 sm:flex-row sm:items-end">
              <div>
                <h2
                  id="project-modal-title"
                  className="text-balance font-display text-2xl font-bold tracking-tight text-[#111315] sm:text-3xl"
                >
                  {project.title}
                </h2>
                <p className="mt-1.5 text-sm text-[#525866]">
                  {project.client} <span aria-hidden="true">·</span> {project.duration}
                </p>
              </div>
              <p className="shrink-0 font-mono text-sm font-medium text-[#1E40AF] tabular-nums">
                {project.headlineMetric}
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
              <div className="space-y-6 md:col-span-2">
                <div>
                  <h3 className="text-xs font-semibold text-[#525866]">Brief</h3>
                  <p className="mt-2 max-w-[65ch] text-[15px] leading-relaxed text-[#252930]">
                    {project.brief}
                  </p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[#525866]">Outcome</h3>
                  <p className="mt-2 max-w-[65ch] text-[15px] leading-relaxed text-[#252930]">
                    {project.outcome}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-[#525866]">Scope & Deliverables</h3>
                <ul className="mt-3 space-y-2.5 border-t border-[#111315]/10 pt-3">
                  {project.deliverables.map((item) => (
                    <li key={item} className="text-sm leading-snug text-[#252930]">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#111315]/10 pt-6">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onPrevious}
                  className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-[#111315]/15 px-3.5 text-sm font-medium text-[#111315] transition-colors duration-150 hover:bg-[#F6F7F8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-[#111315]/15 px-3.5 text-sm font-medium text-[#111315] transition-colors duration-150 hover:bg-[#F6F7F8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
                >
                  Next
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => onInquireDiscipline(project.category, project.title)}
                className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-md bg-[#1E40AF] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#1E3A8A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
              >
                Discuss Similar Project
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
