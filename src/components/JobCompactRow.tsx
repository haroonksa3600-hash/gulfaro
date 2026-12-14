import React from 'react';
import { JobAd, GCC_COUNTRIES } from '../types/job';
import { storageService } from '../services/storage';
import { buildTelHref } from '../utils/phoneContact';
import { Mail, PhoneCall, Bookmark, ShieldCheck, Check } from 'lucide-react';

interface JobCompactRowProps {
  job: JobAd;
  isSaved: boolean;
  isViewed?: boolean;
  onToggleSave: (id: string) => void;
  onSelectJob: (job: JobAd) => void;
}

export const JobCompactRow: React.FC<JobCompactRowProps> = ({
  job,
  isSaved,
  isViewed = false,
  onToggleSave,
  onSelectJob
}) => {
  const countryInfo = job.country ? GCC_COUNTRIES[job.country] : undefined;

  const formatSalary = (): string | null => {
    const currencyPrefix = job.currency ? `${job.currency} ` : '';
    if (job.salaryMin && job.salaryMax) {
      return `${currencyPrefix}${job.salaryMin.toLocaleString()}-${job.salaryMax.toLocaleString()}`;
    }
    if (job.salaryMin) {
      return `${currencyPrefix}${job.salaryMin.toLocaleString()}`;
    }
    if (job.salaryMax) {
      return `Up to ${currencyPrefix}${job.salaryMax.toLocaleString()}`;
    }
    if (job.salaryDisplay && !/negotiable/i.test(job.salaryDisplay)) {
      return `${currencyPrefix}${job.salaryDisplay}`;
    }
    if (job.salaryNegotiable && !job.isAdminPosted) {
      return 'Negotiable';
    }
    return null;
  };

  const salaryText = formatSalary();
  const isFeatured = job.packageType === 'sponsored' || job.isFeatured;
  const isEmployerVerified = storageService.isEmployerVerified(job);
  const showEmailContact = Boolean(job.contactEmail) && job.contactMethod !== 'phone';
  const showPhoneContact = Boolean(job.contactPhone) && job.contactMethod !== 'email';
  const telHref = showPhoneContact ? buildTelHref(job.contactPhone) : null;

  const hasTitle = Boolean(job.title?.trim());
  const displayTitle = job.title?.trim() || job.company?.trim() || `Vacancy #${job.id}`;
  const locationText = job.city?.trim() || countryInfo?.name || '';
  const employmentText = job.employmentType?.trim() ? job.employmentType.replace(/-/g, ' ') : '';

  const postDate = job.postedAt ? new Date(job.postedAt) : null;
  const formattedDate =
    postDate && !Number.isNaN(postDate.getTime())
      ? postDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : '';

  const subtitleParts: React.ReactNode[] = [];
  if (locationText) {
    subtitleParts.push(
      <span key="loc" className="text-slate-700 font-medium">
        {locationText}
      </span>
    );
  }
  if ((hasTitle && job.company?.trim()) || isEmployerVerified) {
    subtitleParts.push(
      <span key="comp" className="inline-flex items-center gap-1">
        {hasTitle && job.company?.trim() && <span>{job.company}</span>}
        {isEmployerVerified && (
          <span title="Verified Employer" className="inline-flex items-center">
            <ShieldCheck className="w-3 h-3 text-emerald-600 inline shrink-0" />
          </span>
        )}
      </span>
    );
  }
  if (employmentText) {
    subtitleParts.push(
      <span key="emp" className="capitalize">
        {employmentText}
      </span>
    );
  }
  if (salaryText) {
    subtitleParts.push(
      <span key="sal" className="font-semibold text-teal-700">
        {salaryText}
      </span>
    );
  }

  return (
    <div
      onClick={() => onSelectJob(job)}
      className={`group flex items-center justify-between px-4 py-3 border-b cursor-pointer transition-colors text-xs ${
        isFeatured
          ? 'bg-teal-50/20 hover:bg-teal-50/40 border-slate-200'
          : 'bg-white hover:bg-slate-50 border-slate-200'
      }`}
    >
      <div className="flex items-center gap-2.5 shrink-0 w-24 sm:w-28 text-slate-500">
        {countryInfo?.flag && (
          <span className="text-sm" role="img" aria-label={countryInfo.name}>
            {countryInfo.flag}
          </span>
        )}
        {formattedDate && (
          <span className="font-mono text-[11px] text-slate-500">{formattedDate}</span>
        )}
      </div>

      <div className="flex-1 min-w-0 pr-3">
        <div className="flex items-center gap-2">
          {isFeatured && (
            <span className="shrink-0 text-[11px] font-bold text-teal-700">
              Featured ·
            </span>
          )}
          {job.isUrgent && (
            <span className="shrink-0 text-[11px] font-bold text-rose-700">
              Urgent ·
            </span>
          )}
          <span className="font-bold text-slate-900 group-hover:text-teal-700 transition-colors truncate">
            {displayTitle}
          </span>
          {isViewed && (
            <span
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-semibold tracking-wide uppercase shrink-0"
              aria-label="You have viewed this job"
              title="Viewed"
            >
              <Check className="w-2.5 h-2.5 text-teal-700 shrink-0" />
              <span>VIEWED</span>
            </span>
          )}
        </div>

        {subtitleParts.length > 0 && (
          <div className="text-[11px] text-slate-500 truncate flex items-center gap-1.5 mt-0.5">
            {subtitleParts.map((part, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <span>·</span>}
                {part}
              </React.Fragment>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
        {showEmailContact && (
          <a
            href={`mailto:${job.contactEmail}?subject=${encodeURIComponent(`Application for ${displayTitle} (Ref: ${job.id})`)}`}
            title="Direct Email"
            className="p-1.5 text-teal-700 hover:bg-teal-50 rounded transition-colors"
          >
            <Mail className="w-4 h-4" />
          </a>
        )}

        {showPhoneContact && telHref && (
          <a
            href={telHref}
            title="Direct Call"
            className="p-1.5 text-slate-500 hover:bg-slate-100 rounded transition-colors"
          >
            <PhoneCall className="w-4 h-4" />
          </a>
        )}

        <button
          type="button"
          onClick={() => onToggleSave(job.id)}
          title="Bookmark Job"
          className="p-1.5 text-slate-400 hover:text-teal-700 rounded transition-colors"
        >
          <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-teal-700 text-teal-700' : ''}`} />
        </button>
      </div>
    </div>
  );
};
