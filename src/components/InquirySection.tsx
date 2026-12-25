import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, AlertCircle } from 'lucide-react';
import type { DisciplineCategory } from '../data/studio';

const DISCIPLINES: DisciplineCategory[] = ['Architecture', 'Product', 'Exhibition'];

const TIMELINES = ['Within 3 months', '3–6 months', '6–12 months', 'Exploratory'];

interface InquirySectionProps {
  selectedDiscipline: DisciplineCategory;
  referenceProject?: string;
  focusTrigger: number;
  onDisciplineChange: (discipline: DisciplineCategory) => void;
}

interface FormValues {
  name: string;
  email: string;
  organization: string;
  timeline: string;
  message: string;
}

interface FormErrors {
  name?: string;
  email?: string;
  message?: string;
}

export function InquirySection({
  selectedDiscipline,
  referenceProject,
  focusTrigger,
  onDisciplineChange,
}: InquirySectionProps) {
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState<FormValues>({
    name: '',
    email: '',
    organization: '',
    timeline: TIMELINES[1],
    message: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submittedRecord, setSubmittedRecord] = useState<{
    name: string;
    email: string;
    discipline: DisciplineCategory;
    timeline: string;
  } | null>(null);

  useEffect(() => {
    if (focusTrigger > 0) {
      nameInputRef.current?.focus({ preventScroll: true });
    }
  }, [focusTrigger]);

  useEffect(() => {
    if (referenceProject) {
      setValues((prev) => ({
        ...prev,
        message: prev.message.trim()
          ? prev.message
          : `Interested in discussing a ${selectedDiscipline.toLowerCase()} commission similar in scope to ${referenceProject}.`,
      }));
    }
  }, [referenceProject, selectedDiscipline]);

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (!values.name.trim()) {
      nextErrors.name = 'Please enter your full name.';
    }
    if (!values.email.trim()) {
      nextErrors.email = 'Please enter a work email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      nextErrors.email = 'Please enter a valid email address (for example, name@company.com).';
    }
    if (values.message.trim().length < 16) {
      nextErrors.message = 'Please share a brief overview of at least 16 characters.';
    }
    return nextErrors;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setSubmittedRecord({
      name: values.name.trim(),
      email: values.email.trim(),
      discipline: selectedDiscipline,
      timeline: values.timeline,
    });
  };

  const handleReset = () => {
    setSubmittedRecord(null);
    setValues({
      name: '',
      email: '',
      organization: '',
      timeline: TIMELINES[1],
      message: '',
    });
    setErrors({});
  };

  return (
    <section
      id="inquire"
      className="scroll-mt-20 border-t border-[#111315]/10 bg-white py-20 lg:py-24"
    >
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-12 px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
        <div className="lg:col-span-5">
          <p className="text-sm font-medium text-[#1E40AF]">New Commissions</p>
          <h2 className="mt-3 text-balance font-display text-3xl font-bold tracking-tight text-[#111315] sm:text-4xl">
            Schedule a studio scoping call
          </h2>
          <p className="mt-4 max-w-[46ch] text-[15px] leading-relaxed text-[#474D57]">
            We accept six architectural, product, and exhibition commissions each year. Share your
            site or product goals, and a principal responds within two business days.
          </p>

          <dl className="mt-10 divide-y divide-[#111315]/10 border-y border-[#111315]/10 text-sm">
            <div className="flex items-baseline justify-between gap-4 py-4">
              <dt className="text-[#525866]">Direct Email</dt>
              <dd className="font-medium text-[#111315]">
                <a
                  href="mailto:commissions@kestrelstudio.example"
                  className="hover:text-[#1E40AF] hover:underline"
                >
                  commissions@kestrelstudio.example
                </a>
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-4">
              <dt className="text-[#525866]">Studios</dt>
              <dd className="font-medium text-[#111315]">Portland · Zurich · Copenhagen</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-4">
              <dt className="text-[#525866]">Next Availability</dt>
              <dd className="font-mono font-medium text-[#111315] tabular-nums">Q2 2027</dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-7">
          {submittedRecord ? (
            <div className="rounded-xl border border-[#111315]/12 bg-[#F6F7F8] p-8">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1E40AF] text-white">
                  <Check className="h-5 w-5" />
                </span>
                <h3 className="font-display text-xl font-bold text-[#111315]">
                  Inquiry received
                </h3>
              </div>

              <p className="mt-4 max-w-[56ch] text-[15px] leading-relaxed text-[#3F454F]">
                Thank you, {submittedRecord.name}. Your {submittedRecord.discipline.toLowerCase()}{' '}
                brief has been recorded for our studio principals. This showcase runs locally, so no
                external email was sent; in production, a reply goes to{' '}
                <span className="font-medium text-[#111315]">{submittedRecord.email}</span>.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#111315]/10 pt-5 text-xs text-[#525866]">
                <span>Discipline: {submittedRecord.discipline}</span>
                <span aria-hidden="true">·</span>
                <span>Target Timeline: {submittedRecord.timeline}</span>
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="mt-6 inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-md border border-[#111315]/15 bg-white px-4 text-sm font-medium text-[#111315] transition-colors hover:bg-[#ECEEF1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
              >
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-xl border border-[#111315]/12 bg-[#F6F7F8] p-6 sm:p-8"
            >
              <fieldset className="mb-6">
                <legend className="text-sm font-medium text-[#111315]">Discipline</legend>
                <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-lg bg-[#E9ECEF] p-1">
                  {DISCIPLINES.map((discipline) => {
                    const isActive = selectedDiscipline === discipline;
                    return (
                      <button
                        key={discipline}
                        type="button"
                        onClick={() => onDisciplineChange(discipline)}
                        className={`h-10 shrink-0 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF] ${
                          isActive
                            ? 'bg-white text-[#111315] shadow-xs'
                            : 'text-[#4F5560] hover:text-[#111315]'
                        }`}
                      >
                        {discipline}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="inquiry-name" className="block text-sm font-medium text-[#111315]">
                    Full name
                  </label>
                  <input
                    ref={nameInputRef}
                    id="inquiry-name"
                    type="text"
                    autoComplete="name"
                    value={values.name}
                    onChange={(e) => {
                      setValues((prev) => ({ ...prev, name: e.target.value }));
                      if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                    }}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? 'inquiry-name-error' : undefined}
                    placeholder="Claire Bennett"
                    className={`mt-1.5 h-11 w-full rounded-md border bg-white px-3.5 text-sm text-[#111315] placeholder:text-[#7A818E] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E40AF] ${
                      errors.name ? 'border-[#B91C1C]' : 'border-[#111315]/15'
                    }`}
                  />
                  {errors.name && (
                    <p
                      id="inquiry-name-error"
                      className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="inquiry-email"
                    className="block text-sm font-medium text-[#111315]"
                  >
                    Work email
                  </label>
                  <input
                    id="inquiry-email"
                    type="email"
                    autoComplete="email"
                    value={values.email}
                    onChange={(e) => {
                      setValues((prev) => ({ ...prev, email: e.target.value }));
                      if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                    }}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'inquiry-email-error' : undefined}
                    placeholder="claire@organization.org"
                    className={`mt-1.5 h-11 w-full rounded-md border bg-white px-3.5 text-sm text-[#111315] placeholder:text-[#7A818E] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E40AF] ${
                      errors.email ? 'border-[#B91C1C]' : 'border-[#111315]/15'
                    }`}
                  />
                  {errors.email && (
                    <p
                      id="inquiry-email-error"
                      className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]"
                    >
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="inquiry-organization"
                    className="block text-sm font-medium text-[#111315]"
                  >
                    Organization <span className="font-normal text-[#525866]">(optional)</span>
                  </label>
                  <input
                    id="inquiry-organization"
                    type="text"
                    autoComplete="organization"
                    value={values.organization}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, organization: e.target.value }))
                    }
                    placeholder="Morrow Museum of Craft"
                    className="mt-1.5 h-11 w-full rounded-md border border-[#111315]/15 bg-white px-3.5 text-sm text-[#111315] placeholder:text-[#7A818E] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E40AF]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inquiry-timeline"
                    className="block text-sm font-medium text-[#111315]"
                  >
                    Target timeline
                  </label>
                  <select
                    id="inquiry-timeline"
                    value={values.timeline}
                    onChange={(e) => setValues((prev) => ({ ...prev, timeline: e.target.value }))}
                    className="mt-1.5 h-11 w-full rounded-md border border-[#111315]/15 bg-white px-3.5 text-sm text-[#111315] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E40AF]"
                  >
                    {TIMELINES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-5">
                <label
                  htmlFor="inquiry-message"
                  className="block text-sm font-medium text-[#111315]"
                >
                  Project scope
                </label>
                <textarea
                  id="inquiry-message"
                  rows={4}
                  value={values.message}
                  onChange={(e) => {
                    setValues((prev) => ({ ...prev, message: e.target.value }));
                    if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
                  }}
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? 'inquiry-message-error' : undefined}
                  placeholder="Share site location, approximate footprint or unit volume, and key goals."
                  className={`mt-1.5 w-full resize-y rounded-md border bg-white px-3.5 py-2.5 text-sm text-[#111315] placeholder:text-[#7A818E] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E40AF] ${
                    errors.message ? 'border-[#B91C1C]' : 'border-[#111315]/15'
                  }`}
                />
                {errors.message && (
                  <p
                    id="inquiry-message-error"
                    className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#B91C1C]"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.message}
                  </p>
                )}
              </div>

              <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <p className="text-xs text-[#525866]">
                  Response within 2 business days from a studio principal.
                </p>
                <button
                  type="submit"
                  className="inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-md bg-[#1E40AF] px-6 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#1E3A8A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E40AF]"
                >
                  Request Scoping Call
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
