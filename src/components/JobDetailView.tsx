import React, { useState, useEffect } from 'react';
import { JobAd, GCC_COUNTRIES, User } from '../types/job';
import { apiUrl } from '../services/apiConfig';
import { getJobCategoryName, jobMatchesCategoryFilter } from '../data/categories';
import { isJobActiveAndUnexpired } from '../data/gccDirectory';
import { storageService } from '../services/storage';
import { buildTelHref, buildWhatsAppChatUrl } from '../utils/phoneContact';
import { JobDetailAdBanner } from './AdBanner';
import { AdsterraNativeBanner } from './AdsterraNativeBanner';
import {
  PhoneCall,
  Mail,
  Bookmark,
  Share2,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  ChevronLeft,
  Eye,
  Check,
  Flag,
  ExternalLink,
  Globe,
  Send
} from 'lucide-react';

interface JobDetailViewProps {
  job: JobAd;
  currentUser: User | null;
  onBack: () => void;
  onSelectSimilarJob: (job: JobAd) => void;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  allJobs: JobAd[];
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

export const JobDetailView: React.FC<JobDetailViewProps> = ({
  job,
  currentUser,
  onBack,
  onSelectSimilarJob,
  isSaved,
  onToggleSave,
  allJobs
}) => {
  const [copiedLink, setCopiedLink] = useState(false);

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportCategory, setReportCategory] = useState<'scam_fraud' | 'visa_fee' | 'fake_job' | 'spam' | 'other'>('scam_fraud');
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportEmail, setReportEmail] = useState(currentUser?.email || '');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const [showApplyModal, setShowApplyModal] = useState(false);
  const [applyName, setApplyName] = useState(currentUser?.name || '');
  const [applyEmail, setApplyEmail] = useState(currentUser?.email || '');
  const [applyPhone, setApplyPhone] = useState(currentUser?.phone || '');
  const [applyWhatsapp, setApplyWhatsapp] = useState(currentUser?.whatsapp || '');
  const [applyCity, setApplyCity] = useState('');
  const [applyExp, setApplyExp] = useState('');
  const [applyNote, setApplyNote] = useState('');
  const [applySubmitting, setApplySubmitting] = useState(false);
  const [applySuccess, setApplySuccess] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  const countryInfo = job.country ? GCC_COUNTRIES[job.country] : undefined;
  const categoryName = job.category?.trim()
    ? getJobCategoryName(job.category, {
        title: job.title,
        subcategory: job.subcategory
      })
    : '';
  const isEmployerVerified = storageService.isEmployerVerified(job);
  const isActiveListing = isJobActiveAndUnexpired(job);

  const hasTitle = Boolean(job.title?.trim());
  const displayTitle = job.title?.trim() || job.company?.trim() || `Vacancy #${job.id}`;
  const safeCompanyWebsite = getSafeHttpUrl(job.companyWebsite);
  const safeApplicationUrl = getSafeHttpUrl(job.applicationUrl);

  useEffect(() => {
    storageService.incrementViews(job.id);
  }, [job.id]);

  const getPublicJobUrl = (): string => {
    const slugOrId = encodeURIComponent(job.slug || job.id);
    if (typeof window !== 'undefined') {
      const hostname = window.location.hostname.toLowerCase();
      if (hostname === 'gulfaro.net' || hostname === 'www.gulfaro.net') {
        return `https://www.gulfaro.net/job/${slugOrId}`;
      }
      if (
        hostname !== 'localhost' &&
        hostname !== '127.0.0.1' &&
        !hostname.includes('ais-dev-') &&
        !hostname.includes('webcontainer') &&
        !hostname.includes('local')
      ) {
        return `${window.location.origin}/job/${slugOrId}`;
      }
    }
    return `https://www.gulfaro.net/job/${slugOrId}`;
  };

  const canonicalShareUrl = getPublicJobUrl();
  const companySuffix = hasTitle && job.company?.trim() ? ` – ${job.company.trim()}` : '';
  const companyLocationClause = hasTitle && job.company?.trim() ? ` at ${job.company.trim()}` : '';
  const locationParts = [job.city?.trim(), countryInfo?.name].filter(Boolean);
  const locationLabel = locationParts.join(', ');
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `${displayTitle}${companySuffix}${locationLabel ? ` (${locationLabel})` : ''}\nApply directly on Gulfaro:\n${canonicalShareUrl}`
  )}`;

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share && /mobile|android|iphone|ipad/i.test(navigator.userAgent)) {
      try {
        await navigator.share({
          title: `${displayTitle}${companySuffix}`,
          text: `View vacancy on Gulfaro: ${displayTitle}${companyLocationClause}${locationLabel ? ` (${locationLabel})` : ''}`,
          url: canonicalShareUrl
        });
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(canonicalShareUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
        return;
      } catch {
        // Fallback below
      }
    }

    try {
      const textArea = document.createElement('textarea');
      textArea.value = canonicalShareUrl;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand('copy');
      textArea.remove();
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Ignore
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReportError(null);
    setReportSubmitting(true);
    try {
      const res = await fetch(apiUrl('/api/reports'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: 'job',
          targetId: job.id,
          targetTitle: `${displayTitle}${hasTitle && job.company ? ` — ${job.company}` : ''}`,
          category: reportCategory,
          reason: reportReason.trim() || reportCategory.replace('_', ' '),
          details: reportDetails.trim(),
          reporterName: currentUser?.name || 'Gulfaro Visitor',
          reporterEmail: reportEmail.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setReportError(data.error || 'Could not submit report.');
      } else {
        setReportSuccess(true);
        setTimeout(() => {
          setShowReportModal(false);
          setReportSuccess(false);
          setReportReason('');
          setReportDetails('');
        }, 1800);
      }
    } catch {
      setReportError('Network error submitting report.');
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleGulfaroApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApplyError(null);
    setApplySubmitting(true);
    try {
      const res = await fetch(apiUrl(`/api/jobs/${encodeURIComponent(job.id)}/apply`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          applicantName: applyName.trim(),
          applicantEmail: applyEmail.trim(),
          applicantPhone: applyPhone.trim(),
          applicantWhatsapp: applyWhatsapp.trim() || applyPhone.trim(),
          currentCity: applyCity.trim(),
          yearsExperience: applyExp.trim(),
          coverNote: applyNote.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setApplyError(data.error || 'Could not submit application.');
      } else {
        setApplySuccess(true);
        setTimeout(() => {
          setShowApplyModal(false);
        }, 2000);
      }
    } catch {
      setApplyError('Network error submitting your application.');
    } finally {
      setApplySubmitting(false);
    }
  };

  const similarJobs = allJobs
    .filter(
      j =>
        j.id !== job.id &&
        isJobActiveAndUnexpired(j) &&
        ((job.country && j.country === job.country) ||
          (job.category?.trim() && jobMatchesCategoryFilter(j, job.category)))
    )
    .slice(0, 3);

  const now = new Date();
  const hasExpiry = Boolean(job.expiresAt?.trim());
  const expiryDate = hasExpiry ? new Date(job.expiresAt) : null;
  const validExpiry = Boolean(expiryDate && !Number.isNaN(expiryDate.getTime()));
  const diffDays =
    validExpiry && expiryDate
      ? Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null;
  const deadlineFormatted =
    validExpiry && expiryDate
      ? expiryDate.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
      : null;

  const postedDateObj = job.postedAt ? new Date(job.postedAt) : null;
  const postedFormatted =
    postedDateObj && !Number.isNaN(postedDateObj.getTime())
      ? postedDateObj.toLocaleDateString()
      : '';

  const formatSalaryValue = (): string | null => {
    const currencyPrefix = job.currency ? `${job.currency} ` : '';
    if (job.salaryMin && job.salaryMax) {
      return `${currencyPrefix}${job.salaryMin.toLocaleString()} – ${job.salaryMax.toLocaleString()}`;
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

  const salaryValue = formatSalaryValue();

  const factItems: { label: string; value: string; valueClass: string }[] = [];
  if (salaryValue) {
    factItems.push({
      label: 'Monthly Salary',
      value: salaryValue,
      valueClass: 'font-bold text-teal-700 text-sm'
    });
  }
  if (job.employmentType?.trim()) {
    factItems.push({
      label: 'Employment Type',
      value: job.employmentType.replace(/-/g, ' '),
      valueClass: 'font-semibold text-slate-900 capitalize'
    });
  }
  if (job.workMode?.trim()) {
    factItems.push({
      label: 'Work Location',
      value: job.workMode === 'on-site' ? 'On-site' : job.workMode,
      valueClass: 'font-semibold text-slate-900 capitalize'
    });
  }
  if (job.experienceLevel?.trim()) {
    factItems.push({
      label: 'Experience Required',
      value: job.experienceLevel.replace(/-/g, ' '),
      valueClass: 'font-semibold text-slate-900 capitalize'
    });
  }
  if (job.educationLevel?.trim()) {
    factItems.push({
      label: 'Education',
      value: job.educationLevel,
      valueClass: 'font-semibold text-slate-900'
    });
  }
  if (job.vacanciesCount && job.vacanciesCount > 0) {
    factItems.push({
      label: 'Vacancies',
      value: String(job.vacanciesCount),
      valueClass: 'font-semibold text-slate-900'
    });
  }
  if (deadlineFormatted) {
    factItems.push({
      label: 'Application Deadline',
      value: deadlineFormatted,
      valueClass: `font-semibold ${isActiveListing ? 'text-slate-900' : 'text-rose-700'}`
    });
  }

  const cleanResponsibilities = (job.responsibilities || []).map(r => r.trim()).filter(Boolean);
  const cleanRequirements = Array.from(
    new Set([
      ...(job.requirements || [])
        .map(r => r.trim())
        .filter(r => r && r !== 'Relevant GCC experience preferred'),
      ...(job.skills || []).map(s => s.trim()).filter(Boolean)
    ])
  );
  const hasDescription = Boolean(job.description?.trim());
  const hasPositionDetails =
    hasDescription || cleanResponsibilities.length > 0 || cleanRequirements.length > 0;

  return (
    <div className="bg-slate-50 min-h-screen py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        {/* Top Back Link & Breadcrumbs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 px-3 py-1.5 rounded-lg transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to All Jobs</span>
          </button>

          <nav className="hidden md:flex items-center gap-1.5 text-xs text-slate-500">
            <span>Gulfaro</span>
            {countryInfo?.name && (
              <>
                <span>/</span>
                <span>{countryInfo.name}</span>
              </>
            )}
            {categoryName && (
              <>
                <span>/</span>
                <span>{categoryName}</span>
              </>
            )}
            <span>/</span>
            <span className="font-mono text-slate-700">#{job.id}</span>
          </nav>
        </div>

        {/* Expired Listing Banner (SEO & User Honesty) */}
        {!isActiveListing && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3 text-amber-950 text-xs sm:text-sm">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-bold text-amber-950">This Job Vacancy Has Expired</h2>
              <p className="text-amber-900 mt-0.5">
                {deadlineFormatted
                  ? `The application deadline (${deadlineFormatted}) has passed or this posting has closed. Browse active opportunities on the homepage or country directory.`
                  : 'This posting has closed. Browse active opportunities on the homepage or country directory.'}
              </p>
            </div>
          </div>
        )}

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Columns */}
          <div className="lg:col-span-2 space-y-6">
            {/* Header Summary Card */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                  {countryInfo?.flag && (
                    <span className="text-lg leading-none" role="img" aria-label={countryInfo.name}>
                      {countryInfo.flag}
                    </span>
                  )}
                  {locationLabel && <span className="font-bold text-slate-800">{locationLabel}</span>}
                  {job.district && <span className="text-slate-400">· {job.district}</span>}
                  {job.isFeatured && (
                    <span className="text-teal-700 font-bold">
                      {locationLabel || job.district ? '· ' : ''}Featured
                    </span>
                  )}
                  {job.isUrgent && isActiveListing && (
                    <span className="text-rose-700 font-bold">
                      {locationLabel || job.district || job.isFeatured ? '· ' : ''}Urgent Hiring
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={handleShare}
                    className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 transition-colors ${
                      copiedLink
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700 font-semibold'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Copied' : 'Share'}</span>
                  </button>

                  <button
                    onClick={() => onToggleSave(job.id)}
                    className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 transition-colors ${
                      isSaved ? 'bg-teal-50 border-teal-300 text-teal-700 font-medium' : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-teal-700' : ''}`} />
                    <span>{isSaved ? 'Saved' : 'Save'}</span>
                  </button>

                  <button
                    onClick={() => setShowReportModal(true)}
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-700 hover:bg-rose-50 text-xs flex items-center gap-1 transition-colors"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>Report</span>
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-4 mb-2">
                {job.companyLogo && (
                  <img
                    src={job.companyLogo}
                    alt={job.company ? `${job.company} logo` : 'Company logo'}
                    className="w-14 h-14 rounded-xl object-contain bg-slate-50 border border-slate-200 p-1.5 shrink-0"
                    onError={e => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-snug">
                    {displayTitle}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 mb-5 pb-4 border-b border-slate-100">
                {((hasTitle && job.company?.trim()) || isEmployerVerified || safeCompanyWebsite) && (
                  <>
                    {hasTitle && job.company?.trim() && (
                      <span className="font-bold text-slate-900 text-sm">{job.company}</span>
                    )}
                    {isEmployerVerified && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Verified Employer</span>
                      </span>
                    )}
                    {safeCompanyWebsite && (
                      <a
                        href={safeCompanyWebsite}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-900 font-semibold underline underline-offset-2"
                      >
                        <Globe className="w-3.5 h-3.5 shrink-0" />
                        <span>Company Website</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    )}
                    {(categoryName || postedFormatted) && <span className="text-slate-300">·</span>}
                  </>
                )}
                {categoryName && (
                  <>
                    <span>
                      {categoryName}
                      {job.subcategory && job.subcategory.toLowerCase() !== categoryName.toLowerCase()
                        ? ` · ${job.subcategory}`
                        : ''}
                    </span>
                    <span className="text-slate-300">·</span>
                  </>
                )}
                {postedFormatted && (
                  <>
                    <span>Posted {postedFormatted}</span>
                    <span className="text-slate-300">·</span>
                  </>
                )}
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Eye className="w-3.5 h-3.5" />
                  {job.viewsCount} views
                </span>
              </div>

              {/* Structured Key Facts Grid (only render populated fields) */}
              {factItems.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                  {factItems.map(fact => (
                    <div key={fact.label}>
                      <span className="block text-[10px] uppercase font-bold text-slate-400">
                        {fact.label}
                      </span>
                      <span className={fact.valueClass}>{fact.value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {job.walkInInterview && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900">
                <div className="flex items-start gap-3">
                  <Calendar className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-bold text-sm text-amber-950 mb-1">Walk-In Interview Details</h2>
                    <p className="mb-1"><span className="font-semibold">Dates:</span> {job.walkInInterview.dates}</p>
                    <p className="mb-1"><span className="font-semibold">Timings:</span> {job.walkInInterview.timing}</p>
                    <p><span className="font-semibold">Venue:</span> {job.walkInInterview.venue}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Dedicated Job Details Adsterra Placement (between Job Overview & Position Details) */}
            <JobDetailAdBanner jobId={job.id} />

            {/* Position Details (render only populated sections) */}
            {hasPositionDetails && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
                <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100">
                  Position Details
                </h2>

                {hasDescription && (
                  <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {job.description}
                  </div>
                )}

                {cleanResponsibilities.length > 0 && (
                  <div className={hasDescription ? 'pt-3 border-t border-slate-100' : ''}>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                      Responsibilities
                    </h3>
                    <ul className="space-y-2 text-sm text-slate-700">
                      {cleanResponsibilities.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-teal-600 mt-2 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {cleanRequirements.length > 0 && (
                  <div className={hasDescription || cleanResponsibilities.length > 0 ? 'pt-3 border-t border-slate-100' : ''}>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                      Requirements
                    </h3>
                    <ul className="space-y-2 text-sm text-slate-700">
                      {cleanRequirements.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-teal-600 mt-2 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Native Banner Advertisement below Job Description */}
            <AdsterraNativeBanner />

            {/* Benefits */}
            {job.benefits && job.benefits.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-3">
                <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100">
                  Benefits & Allowances
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-700">
                  {job.benefits.map((benefit, idx) => (
                    <div key={idx} className="flex items-center gap-2 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                      <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                      <span>{benefit}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Anti-Fraud Notice */}
            <div className="bg-slate-100 border border-slate-300/80 rounded-xl p-4 text-xs text-slate-700 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-bold text-slate-900 mb-0.5">Candidate Safety Notice</h2>
                <p className="leading-relaxed">
                  Never pay any money for visas, medical certificates, work permits, or interview processing. Legitimate GCC employers never charge job seekers recruitment fees.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Application Instructions & Direct Contact */}
          <div className="space-y-6">
            {(() => {
              const showGulfaroApply = job.applicationMethod === 'gulfaro';
              const showEmail = Boolean(job.contactEmail?.trim()) && job.contactMethod !== 'phone';
              const showPhoneCall = Boolean(job.contactPhone?.trim()) && job.contactMethod !== 'email';
              const rawWhatsapp =
                job.contactWhatsapp?.trim() || (showPhoneCall ? job.contactPhone?.trim() : '');
              const whatsappHref = rawWhatsapp ? buildWhatsAppChatUrl(rawWhatsapp) : null;
              const telHref = showPhoneCall ? buildTelHref(job.contactPhone!) : null;
              const hasAnyApplyAction =
                showGulfaroApply || Boolean(safeApplicationUrl) || showEmail || Boolean(whatsappHref) || Boolean(telHref);

              const contactInstruction = (() => {
                if (job.applicationMethod === 'gulfaro') {
                  return 'Submit your details directly through Gulfaro for this vacancy.';
                }
                if (job.applicationMethod === 'external_url' && safeApplicationUrl) {
                  return 'Apply directly on the company application portal.';
                }
                if (showEmail && !whatsappHref && !telHref) {
                  return 'Send your CV and cover note directly via email.';
                }
                if (!showEmail && (whatsappHref || telHref)) {
                  return 'Contact directly via WhatsApp or phone call regarding this vacancy.';
                }
                if (hasAnyApplyAction) {
                  return 'Choose your preferred contact method below to apply for this vacancy.';
                }
                return null;
              })();

              return (
                <div className="bg-white rounded-xl border border-slate-200 p-5 sticky top-20 space-y-4">
                  <div className="pb-3 border-b border-slate-100">
                    <span className="text-xs font-bold text-teal-700 uppercase tracking-wider block mb-1">
                      {hasAnyApplyAction ? 'Application Details' : 'Listing Summary'}
                    </span>
                    {(job.contactPerson || job.company) && (
                      <h2 className="font-bold text-slate-900 text-sm">
                        {job.contactPerson || job.company}
                      </h2>
                    )}
                    {contactInstruction && (
                      <p className="text-xs text-slate-500 mt-0.5">{contactInstruction}</p>
                    )}
                  </div>

                  {isActiveListing ? (
                    hasAnyApplyAction && (
                      <div className="space-y-2.5">
                        {showGulfaroApply && (
                          <button
                            type="button"
                            onClick={() => {
                              setApplyError(null);
                              setApplySuccess(false);
                              setShowApplyModal(true);
                            }}
                            className="w-full flex items-center justify-center gap-2 bg-teal-600 hover:bg-teal-700 text-white font-bold py-3 px-4 min-h-[44px] rounded-xl transition-colors text-sm"
                          >
                            <Send className="w-4 h-4 shrink-0" />
                            <span>Apply Through Gulfaro</span>
                          </button>
                        )}

                        {safeApplicationUrl && (
                          <a
                            href={safeApplicationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => storageService.incrementInquiries(job.id)}
                            className={`w-full flex items-center justify-center gap-2 font-bold py-3 px-4 min-h-[44px] rounded-xl transition-colors text-sm ${
                              job.applicationMethod === 'external_url' || !showGulfaroApply
                                ? 'bg-teal-600 hover:bg-teal-700 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-900'
                            }`}
                          >
                            <ExternalLink className="w-4 h-4 shrink-0" />
                            <span>Apply on Company Portal</span>
                          </a>
                        )}

                        {showEmail && (
                          <a
                            href={`mailto:${job.contactEmail}?subject=${encodeURIComponent(`Application for ${displayTitle} (Ref: ${job.id})`)}`}
                            onClick={() => storageService.incrementInquiries(job.id)}
                            className={`w-full flex items-center justify-center gap-2 font-bold py-3 px-4 min-h-[44px] rounded-xl transition-colors text-sm ${
                              !showGulfaroApply && job.applicationMethod !== 'external_url'
                                ? 'bg-teal-600 hover:bg-teal-700 text-white'
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-900'
                            }`}
                          >
                            <Mail className="w-4 h-4 shrink-0" />
                            <span>Apply via Direct Email</span>
                          </a>
                        )}

                        {(whatsappHref || telHref) && (
                          <div className="space-y-2.5">
                            {whatsappHref && (
                              <a
                                href={whatsappHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => storageService.incrementInquiries(job.id)}
                                className="w-full flex items-center justify-center gap-2 bg-[#16a34a] hover:bg-[#15803d] active:scale-[0.99] text-white font-bold py-3 px-4 min-h-[44px] rounded-xl shadow-xs transition-all text-sm"
                              >
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="currentColor"
                                  className="w-4 h-4 shrink-0"
                                  aria-hidden="true"
                                >
                                  <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.47 0 .11 5.36.11 11.95c0 2.1.55 4.16 1.6 5.97L0 24l6.25-1.64a11.93 11.93 0 0 0 5.81 1.48h.01c6.59 0 11.95-5.36 11.95-11.95 0-3.19-1.24-6.19-3.5-8.41ZM12.07 21.82h-.01a9.89 9.89 0 0 1-5.04-1.38l-.36-.21-3.71.97.99-3.62-.24-.37a9.86 9.86 0 0 1-1.52-5.26c0-5.46 4.44-9.9 9.9-9.9 2.64 0 5.13 1.03 7 2.9a9.82 9.82 0 0 1 2.89 7c0 5.46-4.44 9.9-9.9 9.9Zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.05 1.02-1.05 2.49s1.07 2.89 1.22 3.09c.15.2 2.11 3.22 5.11 4.52.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" />
                                </svg>
                                <span>WhatsApp</span>
                              </a>
                            )}

                            {telHref && (
                              <a
                                href={telHref}
                                onClick={() => storageService.incrementInquiries(job.id)}
                                className="w-full flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white border border-slate-800 font-semibold py-2.5 px-4 min-h-[44px] rounded-xl transition-all text-sm"
                              >
                                <PhoneCall className="w-4 h-4 text-teal-400 shrink-0" />
                                <span>Call</span>
                              </a>
                            )}

                            {whatsappHref && telHref && (
                              <p className="text-[11px] text-slate-500 leading-snug text-center">
                                If WhatsApp is unavailable on this number, tap Call to dial directly.
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  ) : (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 font-medium">
                      Applications for this vacancy are closed.
                    </div>
                  )}

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                    {showEmail && (
                      <p className="truncate">
                        <strong className="text-slate-800">Email:</strong> {job.contactEmail}
                      </p>
                    )}
                    {job.contactWhatsapp?.trim() && (
                      <p>
                        <strong className="text-slate-800">WhatsApp:</strong> {job.contactWhatsapp}
                      </p>
                    )}
                    {showPhoneCall && job.contactPhone !== job.contactWhatsapp && (
                      <p>
                        <strong className="text-slate-800">Phone:</strong> {job.contactPhone}
                      </p>
                    )}
                    {job.vacanciesCount && job.vacanciesCount > 0 && (
                      <p>
                        <strong className="text-slate-800">Vacancies:</strong> {job.vacanciesCount}
                      </p>
                    )}
                    <p>
                      <strong className="text-slate-800">Reference ID:</strong> #{job.id}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span>Listing Status:</span>
                      <span className={`font-bold capitalize ${isActiveListing ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {isActiveListing
                          ? diffDays !== null
                            ? `Active (${diffDays}d left)`
                            : 'Active'
                          : 'Expired'}
                      </span>
                    </div>
                    {deadlineFormatted && (
                      <div className="flex justify-between items-center">
                        <span>Deadline:</span>
                        <span className="font-semibold text-slate-700">{deadlineFormatted}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Share Direct Link */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5 text-teal-700" />
                  <span>Share Vacancy Link</span>
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={canonicalShareUrl}
                  aria-label="Direct job link"
                  className="w-full text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-600 select-all focus:outline-none"
                  onClick={e => (e.target as HTMLInputElement).select()}
                />
                <button
                  onClick={handleShare}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 hover:bg-teal-700 text-white shrink-0 flex items-center gap-1"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share via WhatsApp</span>
              </a>
            </div>

            {/* Similar Active Vacancies */}
            {similarJobs.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-3">
                  Related Active Vacancies
                </h2>
                <div className="space-y-3">
                  {similarJobs.map(sim => {
                    const simTitle = sim.title?.trim() || sim.company?.trim() || `Vacancy #${sim.id}`;
                    const simLoc = sim.city?.trim() || (sim.country ? GCC_COUNTRIES[sim.country]?.name : '') || '';
                    const simCompany = sim.title?.trim() && sim.company?.trim() ? sim.company.trim() : '';
                    return (
                      <div
                        key={sim.id}
                        onClick={() => onSelectSimilarJob(sim)}
                        className="p-3 rounded-lg border border-slate-200 hover:border-teal-600 cursor-pointer transition-colors text-xs"
                      >
                        <h3 className="font-bold text-slate-900 line-clamp-1">{simTitle}</h3>
                        {(simLoc || simCompany) && (
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {[simLoc, simCompany].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Apply Through Gulfaro Modal */}
      {showApplyModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h2 className="font-bold text-base text-slate-900">Apply Through Gulfaro</h2>
                <p className="text-xs text-slate-500 truncate max-w-xs">{displayTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowApplyModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                ✕
              </button>
            </div>

            {applySuccess ? (
              <div className="text-center py-8 space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <h3 className="font-bold text-slate-900 text-sm">Application Submitted</h3>
                <p className="text-xs text-slate-600">
                  Your details have been submitted for this vacancy.
                </p>
              </div>
            ) : (
              <form onSubmit={handleGulfaroApplySubmit} className="space-y-3 text-xs">
                {applyError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg font-medium">
                    {applyError}
                  </div>
                )}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={applyName}
                    onChange={e => setApplyName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={applyEmail}
                    onChange={e => setApplyEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Phone Number *</label>
                    <input
                      type="tel"
                      required
                      value={applyPhone}
                      onChange={e => setApplyPhone(e.target.value)}
                      placeholder="+966 5X XXX XXXX"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">WhatsApp (Optional)</label>
                    <input
                      type="tel"
                      value={applyWhatsapp}
                      onChange={e => setApplyWhatsapp(e.target.value)}
                      placeholder="+966 5X XXX XXXX"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Current City</label>
                    <input
                      type="text"
                      value={applyCity}
                      onChange={e => setApplyCity(e.target.value)}
                      placeholder="e.g. Riyadh / Dubai"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Years of Experience</label>
                    <input
                      type="text"
                      value={applyExp}
                      onChange={e => setApplyExp(e.target.value)}
                      placeholder="e.g. 4 years"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cover Note (Optional)</label>
                  <textarea
                    rows={3}
                    value={applyNote}
                    onChange={e => setApplyNote(e.target.value)}
                    placeholder="Briefly highlight your relevant background..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowApplyModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-600 rounded-lg font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={applySubmitting}
                    className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg font-bold disabled:opacity-60"
                  >
                    {applySubmitting ? 'Submitting...' : 'Submit Application'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h2 className="font-bold text-base text-slate-900">Report Job Listing</h2>
                <p className="text-xs text-slate-500 truncate max-w-xs">{displayTitle} ({job.id})</p>
              </div>
              <button onClick={() => setShowReportModal(false)} className="text-slate-400 hover:text-slate-700 p-1">
                ✕
              </button>
            </div>

            {reportSuccess ? (
              <div className="text-center py-8 space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <h3 className="font-bold text-slate-900 text-sm">Report Submitted</h3>
                <p className="text-xs text-slate-600">Our Trust & Safety team has received this report.</p>
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-3 text-xs">
                {reportError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg font-medium">
                    {reportError}
                  </div>
                )}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Violation Category *</label>
                  <select
                    value={reportCategory}
                    onChange={e => setReportCategory(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50"
                  >
                    <option value="scam_fraud">Scam or Fraudulent Activity</option>
                    <option value="visa_fee">Demanding Visa / Recruitment Fee</option>
                    <option value="fake_job">Fake or Expired Job Listing</option>
                    <option value="spam">Spam or Misleading Information</option>
                    <option value="other">Other Policy Violation</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Summary Reason *</label>
                  <input
                    type="text"
                    required
                    value={reportReason}
                    onChange={e => setReportReason(e.target.value)}
                    placeholder="Briefly describe the issue"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Additional Details</label>
                  <textarea
                    rows={3}
                    value={reportDetails}
                    onChange={e => setReportDetails(e.target.value)}
                    placeholder="Provide helpful details for review..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Your Email (Optional)</label>
                  <input
                    type="email"
                    value={reportEmail}
                    onChange={e => setReportEmail(e.target.value)}
                    placeholder="Optional contact for follow-up"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    className="px-4 py-2 border border-slate-300 text-slate-600 rounded-lg font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={reportSubmitting}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold disabled:opacity-60"
                  >
                    {reportSubmitting ? 'Submitting...' : 'Submit Report'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
