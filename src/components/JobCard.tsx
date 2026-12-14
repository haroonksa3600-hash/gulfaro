import React from 'react';
import { JobAd, GCC_COUNTRIES } from '../types/job';
import { getJobCategoryName } from '../data/categories';
import { isJobActiveAndUnexpired } from '../data/gccDirectory';
import { storageService } from '../services/storage';
import { buildTelHref, buildWhatsAppChatUrl } from '../utils/phoneContact';
import {
  Clock,
  Bookmark,
  Mail,
  PhoneCall,
  Building,
  ShieldCheck,
  ArrowRight,
  ExternalLink,
  Check
} from 'lucide-react';

interface JobCardProps {
  job: JobAd;
  isSaved: boolean;
  isViewed?: boolean;
  onToggleSave: (id: string) => void;
  onSelectJob: (job: JobAd) => void;
}

function getSafeHttpUrl(raw?: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export const JobCard: React.FC<JobCardProps> = ({
  job,
  isSaved,
  isViewed = false,
  onToggleSave,
  onSelectJob
}) => {
  const countryInfo = job.country ? GCC_COUNTRIES[job.country] : undefined;
  const categoryName = job.category?.trim()
    ? getJobCategoryName(job.category, {
        title: job.title,
        subcategory: job.subcategory
      })
    : '';
  const isActive = isJobActiveAndUnexpired(job);

  const now = new Date();
  const hasExpiry = Boolean(job.expiresAt?.trim());
  const expiryDate = hasExpiry ? new Date(job.expiresAt) : null;
  const validExpiry = Boolean(expiryDate && !Number.isNaN(expiryDate.getTime()));
  const diffDays =
    validExpiry && expiryDate
      ? Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null;

  const getRelativeTime = (isoString?: string) => {
    if (!isoString) return '';
    const postDate = new Date(isoString);
    if (Number.isNaN(postDate.getTime())) return '';
    const diffHours = Math.floor((now.getTime() - postDate.getTime()) / (1000 * 60 * 60));
    if (diffHours < 1) return 'Today';
    if (diffHours < 24) return `${diffHours}h ago`;
    const days = Math.floor(diffHours / 24);
    if (days === 1) return 'Yesterday';
    return `${days}d ago`;
  };

  const formatSalary = (): string | null => {
    const currencyPrefix = job.currency ? `${job.currency} ` : '';
    const periodSuffix = job.salaryPeriod === 'monthly' || !job.salaryPeriod ? 'mo' : job.salaryPeriod;
    if (job.salaryMin && job.salaryMax) {
      return `${currencyPrefix}${job.salaryMin.toLocaleString()} – ${job.salaryMax.toLocaleString()}/${periodSuffix}`;
    }
    if (job.salaryMin) {
      return `${currencyPrefix}${job.salaryMin.toLocaleString()}/${periodSuffix}`;
    }
    if (job.salaryMax) {
      return `Up to ${currencyPrefix}${job.salaryMax.toLocaleString()}/${periodSuffix}`;
    }
    if (job.salaryDisplay && !/negotiable/i.test(job.salaryDisplay)) {
      return `${currencyPrefix}${job.salaryDisplay}/mo`;
    }
    if (job.salaryNegotiable && !job.isAdminPosted) {
      return 'Competitive / Negotiable';
    }
    return null;
  };

  const salaryText = formatSalary();
  const isFeatured = job.packageType === 'sponsored' || job.isFeatured;
  const isEmployerVerified = storageService.isEmployerVerified(job);
  const hasTitle = Boolean(job.title?.trim());
  const displayTitle = job.title?.trim() || job.company?.trim() || `Vacancy #${job.id}`;
  const locationText = [job.city?.trim(), countryInfo?.name].filter(Boolean).join(', ');
  const postedLabel = getRelativeTime(job.postedAt);

  const showEmailContact = Boolean(job.contactEmail) && job.contactMethod !== 'phone';
  const showPhoneContact = Boolean(job.contactPhone) && job.contactMethod !== 'email';
  const whatsappUrl =
    buildWhatsAppChatUrl(job.contactWhatsapp || (showPhoneContact ? job.contactPhone : '')) || null;
  const telHref = showPhoneContact ? buildTelHref(job.contactPhone) : null;
  const safeAppUrl = getSafeHttpUrl(job.applicationUrl);

  const metadataItems: { label: string; className?: string }[] = [];
  if (salaryText) {
    metadataItems.push({ label: salaryText, className: 'font-bold text-teal-700' });
  }
  if (job.employmentType?.trim()) {
    metadataItems.push({
      label: job.employmentType.replace(/-/g, ' '),
      className: 'capitalize'
    });
  }
  if (job.workMode?.trim()) {
    metadataItems.push({
      label: job.workMode === 'on-site' ? 'On-site' : job.workMode,
      className: 'capitalize'
    });
  }
  if (job.experienceLevel?.trim()) {
    metadataItems.push({
      label: `${job.experienceLevel.replace(/-/g, ' ')} Exp`,
      className: 'capitalize'
    });
  }

  return (
    <article
      onClick={() => onSelectJob(job)}
      className={`group relative p-5 rounded-xl border cursor-pointer transition-colors ${
        isFeatured
          ? 'bg-white border-teal-600/50 hover:border-teal-700'
          : 'bg-white border-slate-200 hover:border-slate-400'
      }`}
    >
      {/* Top Location & Actions Row */}
      {(locationText || categoryName || isFeatured || job.isUrgent || true) && (
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 min-h-[20px]">
            {countryInfo?.flag && (
              <span className="text-base leading-none" role="img" aria-label={countryInfo.name}>
                {countryInfo.flag}
              </span>
            )}
            {locationText && (
              <span className="font-semibold text-slate-800">{locationText}</span>
            )}
            {categoryName && (
              <>
                {locationText && <span aria-hidden="true" className="text-slate-300">·</span>}
                <span className="text-slate-500">
                  {categoryName}
                  {job.subcategory && job.subcategory.toLowerCase() !== categoryName.toLowerCase()
                    ? ` · ${job.subcategory}`
                    : ''}
                </span>
              </>
            )}
            {isFeatured && (
              <>
                {(locationText || categoryName) && <span aria-hidden="true" className="text-slate-300">·</span>}
                <span className="font-bold text-teal-700">Featured</span>
              </>
            )}
            {job.isUrgent && (
              <>
                {(locationText || categoryName || isFeatured) && (
                  <span aria-hidden="true" className="text-slate-300">·</span>
                )}
                <span className="font-bold text-rose-700">Urgent Hiring</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isViewed && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-semibold tracking-wide uppercase"
                aria-label="You have viewed this job"
                title="Viewed"
              >
                <Check className="w-3 h-3 text-teal-700 shrink-0" />
                <span>VIEWED</span>
              </span>
            )}
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onToggleSave(job.id);
              }}
              aria-label={isSaved ? 'Remove from saved jobs' : 'Save this job'}
              className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
                isSaved
                  ? 'bg-teal-50 border-teal-300 text-teal-700'
                  : 'border-slate-200 text-slate-400 hover:text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-teal-700' : ''}`} />
            </button>
          </div>
        </div>
      )}

      {/* Title + Optional Company Logo */}
      <div className="flex items-start gap-3 mb-1.5">
        {job.companyLogo && (
          <img
            src={job.companyLogo}
            alt={job.company ? `${job.company} logo` : 'Company logo'}
            className="w-10 h-10 rounded-lg object-contain bg-slate-50 border border-slate-200 p-0.5 shrink-0"
            onError={e => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
          />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-teal-700 transition-colors leading-snug">
            {displayTitle}
          </h3>

          {/* Company Name & Optional Verification */}
          {((hasTitle && job.company?.trim()) || isEmployerVerified) && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mt-1 flex-wrap">
              <Building className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {hasTitle && job.company?.trim() && (
                <span className="font-semibold text-slate-800">{job.company}</span>
              )}
              {isEmployerVerified && (
                <span
                  className="inline-flex items-center gap-1 text-emerald-700 font-semibold"
                  title="Registered Gulfaro Employer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Verified Employer</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Clean Unboxed Metadata */}
      {metadataItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 mt-2 mb-3">
          {metadataItems.map((item, idx) => (
            <React.Fragment key={`${item.label}-${idx}`}>
              {idx > 0 && <span aria-hidden="true" className="text-slate-300">·</span>}
              <span className={item.className}>{item.label}</span>
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Description Excerpt (shown only if provided) */}
      {job.description?.trim() && (
        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed mt-2 mb-4 pb-3 border-b border-slate-100">
          {job.description}
        </p>
      )}

      {/* Footer Strip */}
      <div className={`flex flex-wrap items-center justify-between gap-3 ${!job.description?.trim() ? 'mt-3 pt-3 border-t border-slate-100' : ''}`}>
        <div className="flex items-center gap-2.5 text-[11px] text-slate-500">
          {postedLabel && (
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-400" />
              {postedLabel}
            </span>
          )}
          {diffDays !== null && (
            <>
              {postedLabel && <span aria-hidden="true" className="text-slate-300">·</span>}
              <span className={diffDays <= 5 ? 'text-rose-700 font-semibold' : 'text-slate-500'}>
                {isActive && diffDays > 0 ? `Deadline in ${diffDays}d` : 'Expired'}
              </span>
            </>
          )}
          {(postedLabel || diffDays !== null) && (
            <span aria-hidden="true" className="text-slate-300">·</span>
          )}
          <span className="font-mono text-slate-400">#{job.id}</span>
        </div>

        <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
          {safeAppUrl && job.applicationMethod === 'external_url' && (
            <a
              href={safeAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 bg-teal-50 hover:bg-teal-100 text-teal-800 font-semibold text-xs px-2.5 py-1.5 rounded-lg transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Apply</span>
            </a>
          )}

          {showEmailContact && (
            <a
              href={`mailto:${job.contactEmail}?subject=${encodeURIComponent(`Application for ${displayTitle} (Ref: ${job.id})`)}`}
              className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs px-2.5 py-1.5 rounded-lg transition-colors"
              title={`Email ${job.contactEmail}`}
            >
              <Mail className="w-3.5 h-3.5 text-teal-700" />
              <span>Email</span>
            </a>
          )}

          {whatsappUrl && (job.applicationMethod === 'whatsapp' || !showEmailContact) && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold text-xs px-2.5 py-1.5 rounded-lg transition-colors"
            >
              <span>WhatsApp</span>
            </a>
          )}

          {showPhoneContact && telHref && (
            <a
              href={telHref}
              className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs px-2.5 py-1.5 rounded-lg transition-colors"
              title={`Call ${job.contactPhone}`}
            >
              <PhoneCall className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden sm:inline">Call</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => onSelectJob(job)}
            className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-900 px-2 py-1.5"
          >
            <span>View Job</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
