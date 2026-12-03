import React, { useEffect, useState } from 'react';
import {
  ApplicationMethod,
  GCC_COUNTRIES,
  GccCountry,
  JobAd
} from '../../types/job';
import { JOB_CATEGORIES, getJobCategoryName } from '../../data/categories';
import { buildWhatsAppChatUrl } from '../../utils/phoneContact';
import { saFetch } from './api';
import {
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Image as ImageIcon,
  Link2,
  Mail,
  MessageCircle,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
  Zap
} from 'lucide-react';

interface SuperAdminPostJobViewProps {
  editingJob?: JobAd | null;
  onClearEditing?: () => void;
  onNavigateJobs?: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

interface AdminJobFormState {
  company: string;
  companyLogo: string;
  companyWebsite: string;
  title: string;
  description: string;
  requirementsText: string;
  responsibilitiesText: string;
  category: string;
  employmentType: string;
  workMode: string;
  experienceLevel: string;
  vacanciesCount: string;
  salaryMin: string;
  salaryMax: string;
  currency: string;
  country: string;
  city: string;
  expiresAtDate: string;
  applicationMethod: ApplicationMethod | '';
  applicationUrl: string;
  contactEmail: string;
  contactWhatsapp: string;
  isFeatured: boolean;
  isUrgent: boolean;
}

const INITIAL_FORM_STATE: AdminJobFormState = {
  company: '',
  companyLogo: '',
  companyWebsite: '',
  title: '',
  description: '',
  requirementsText: '',
  responsibilitiesText: '',
  category: '',
  employmentType: '',
  workMode: '',
  experienceLevel: '',
  vacanciesCount: '',
  salaryMin: '',
  salaryMax: '',
  currency: '',
  country: '',
  city: '',
  expiresAtDate: '',
  applicationMethod: '',
  applicationUrl: '',
  contactEmail: '',
  contactWhatsapp: '',
  isFeatured: false,
  isUrgent: false
};

const CURRENCY_OPTIONS = ['SAR', 'AED', 'QAR', 'KWD', 'BHD', 'OMR'];

function toDateInputValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function buildFormFromJob(job: JobAd): AdminJobFormState {
  return {
    company: job.company || '',
    companyLogo: job.companyLogo || '',
    companyWebsite: job.companyWebsite || '',
    title: job.title || '',
    description: job.description || '',
    requirementsText: Array.isArray(job.requirements) ? job.requirements.join('\n') : '',
    responsibilitiesText: Array.isArray(job.responsibilities) ? job.responsibilities.join('\n') : '',
    category: job.category || '',
    employmentType: job.employmentType || '',
    workMode: job.workMode || '',
    experienceLevel: job.experienceLevel || '',
    vacanciesCount: job.vacanciesCount ? String(job.vacanciesCount) : '',
    salaryMin: job.salaryMin ? String(job.salaryMin) : '',
    salaryMax: job.salaryMax ? String(job.salaryMax) : '',
    currency: job.currency || '',
    country: job.country || '',
    city: job.city || '',
    expiresAtDate: toDateInputValue(job.expiresAt),
    applicationMethod: job.applicationMethod || '',
    applicationUrl: job.applicationUrl || '',
    contactEmail: job.contactEmail || '',
    contactWhatsapp: job.contactWhatsapp || '',
    isFeatured: Boolean(job.isFeatured),
    isUrgent: Boolean(job.isUrgent)
  };
}

function parseMultilineItems(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map(line => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
}

export const SuperAdminPostJobView: React.FC<SuperAdminPostJobViewProps> = ({
  editingJob = null,
  onClearEditing,
  onNavigateJobs,
  onToast
}) => {
  const [form, setForm] = useState<AdminJobFormState>(() =>
    editingJob ? buildFormFromJob(editingJob) : INITIAL_FORM_STATE
  );
  const [submitting, setSubmitting] = useState<'draft' | 'publish' | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [publishedResult, setPublishedResult] = useState<{
    job: JobAd;
    action: 'published' | 'draft' | 'updated';
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (editingJob) {
      setForm(buildFormFromJob(editingJob));
      setPublishedResult(null);
    } else {
      setForm(INITIAL_FORM_STATE);
    }
  }, [editingJob]);

  const getPublicJobUrl = (job: JobAd): string => {
    const slugOrId = encodeURIComponent(job.slug || job.id);
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/job/${slugOrId}`;
    }
    return `https://www.gulfaro.net/job/${slugOrId}`;
  };

  const handleCopyUrl = async (url: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.left = '-99999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
      onToast('Job URL copied to clipboard.', 'success');
    } catch {
      onToast('Could not copy URL automatically.', 'error');
    }
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'].includes(file.type)) {
      onToast('Please upload a PNG, JPG, WEBP, or GIF logo image.', 'error');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      onToast('Logo image file must be under 4 MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 360;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setForm(prev => ({ ...prev, companyLogo: dataUrl }));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const outputMime = file.type === 'image/png' || file.type === 'image/webp' ? 'image/png' : 'image/jpeg';
        const resized = canvas.toDataURL(outputMime, 0.88);
        setForm(prev => ({ ...prev, companyLogo: resized }));
      };
      img.onerror = () => {
        onToast('Could not read the selected image file.', 'error');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const buildPayload = (targetStatus: 'active' | 'draft') => ({
    company: form.company.trim(),
    companyLogo: form.companyLogo.trim(),
    companyWebsite: form.companyWebsite.trim(),
    title: form.title.trim(),
    description: form.description.trim(),
    requirements: parseMultilineItems(form.requirementsText),
    responsibilities: parseMultilineItems(form.responsibilitiesText),
    category: form.category,
    employmentType: form.employmentType,
    workMode: form.workMode,
    experienceLevel: form.experienceLevel,
    vacanciesCount: form.vacanciesCount ? Number(form.vacanciesCount) : null,
    salaryMin: form.salaryMin ? Number(form.salaryMin) : null,
    salaryMax: form.salaryMax ? Number(form.salaryMax) : null,
    currency: form.currency,
    country: form.country,
    city: form.city.trim(),
    expiresAt: form.expiresAtDate ? form.expiresAtDate : null,
    applicationMethod: form.applicationMethod || '',
    applicationUrl: form.applicationUrl.trim(),
    contactEmail: form.contactEmail.trim(),
    contactWhatsapp: form.contactWhatsapp.trim(),
    isFeatured: form.isFeatured,
    isUrgent: form.isUrgent,
    status: targetStatus,
    saveAsDraft: targetStatus === 'draft'
  });

  const handleSubmit = async (targetStatus: 'active' | 'draft') => {
    setSubmitting(targetStatus === 'draft' ? 'draft' : 'publish');
    try {
      const payload = buildPayload(targetStatus);
      if (editingJob) {
        const res = await saFetch<{ success: boolean; job: JobAd }>(`/jobs/${editingJob.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
        setPublishedResult({
          job: res.job,
          action: targetStatus === 'draft' ? 'draft' : 'updated'
        });
        onToast(
          targetStatus === 'draft'
            ? `Saved job ${res.job.id} as draft.`
            : `Updated and published job ${res.job.id}.`,
          'success'
        );
      } else {
        const res = await saFetch<{ success: boolean; job: JobAd }>('/jobs', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        setPublishedResult({
          job: res.job,
          action: targetStatus === 'draft' ? 'draft' : 'published'
        });
        onToast(
          targetStatus === 'draft'
            ? `Draft ${res.job.id} saved successfully.`
            : `Job ${res.job.id} published to Gulfaro.`,
          'success'
        );
      }
    } catch (err: any) {
      onToast(err.message || 'Could not save job.', 'error');
    } finally {
      setSubmitting(null);
    }
  };

  const handleReset = () => {
    setForm(INITIAL_FORM_STATE);
    setPublishedResult(null);
    if (editingJob && onClearEditing) {
      onClearEditing();
    }
  };

  // Build preview data without fabricating any missing fields
  const previewRequirements = parseMultilineItems(form.requirementsText);
  const previewResponsibilities = parseMultilineItems(form.responsibilitiesText);
  const previewCountry = form.country ? GCC_COUNTRIES[form.country as GccCountry] : undefined;
  const previewCategory = form.category ? getJobCategoryName(form.category) : '';
  const previewSalary = (() => {
    const min = Number(form.salaryMin);
    const max = Number(form.salaryMax);
    const cur = form.currency ? `${form.currency} ` : '';
    if (min > 0 && max > min) return `${cur}${min.toLocaleString()} – ${max.toLocaleString()}`;
    if (min > 0) return `${cur}${min.toLocaleString()}`;
    if (max > 0) return `Up to ${cur}${max.toLocaleString()}`;
    return '';
  })();
  const previewWhatsappHref = form.contactWhatsapp.trim() ? buildWhatsAppChatUrl(form.contactWhatsapp.trim()) : null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">
              {editingJob ? `Edit Job Posting (${editingJob.id})` : 'Post a Job Independently'}
            </h2>
            {editingJob?.status === 'draft' && (
              <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold uppercase tracking-wider">
                Draft
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Create or publish a vacancy for any company without an employer account. Every field is 100% optional — leave blank anything not needed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {editingJob && onClearEditing && (
            <button
              type="button"
              onClick={() => {
                onClearEditing();
                if (onNavigateJobs) onNavigateJobs();
              }}
              className="px-3 py-2 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 rounded-lg text-xs font-semibold"
            >
              Back to Manage Jobs
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-300 hover:border-teal-600 text-slate-800 rounded-lg text-xs font-bold"
          >
            <Eye className="w-3.5 h-3.5 text-teal-700" />
            <span>Preview Job</span>
          </button>
        </div>
      </div>

      {/* Post-Publish / Post-Draft Success Card */}
      {publishedResult && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-emerald-950">
                  {publishedResult.action === 'draft'
                    ? `Saved as Draft (${publishedResult.job.id})`
                    : publishedResult.action === 'updated'
                    ? `Job Updated & Published (${publishedResult.job.id})`
                    : `Job Published Live (${publishedResult.job.id})`}
                </h3>
                <p className="text-xs text-emerald-800 mt-0.5">
                  {publishedResult.action === 'draft'
                    ? 'This draft is hidden from the public website and saved in Manage Jobs until you publish it.'
                    : 'This vacancy is now live on Gulfaro and accessible via its public URL.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {publishedResult.job.status === 'active' && (
                <>
                  <a
                    href={getPublicJobUrl(publishedResult.job)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Job</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(getPublicJobUrl(publishedResult.job))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-900 rounded-lg text-xs font-bold"
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedUrl ? 'Copied' : 'Copy Job URL'}</span>
                  </button>
                </>
              )}
              {onNavigateJobs && (
                <button
                  type="button"
                  onClick={onNavigateJobs}
                  className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-lg text-xs font-semibold"
                >
                  Manage Jobs
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="px-3 py-1.5 bg-slate-900 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold"
              >
                Post Another Job
              </button>
            </div>
          </div>

          {publishedResult.job.status === 'active' && (
            <div className="bg-white border border-emerald-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <span className="font-mono text-slate-700 truncate">
                {getPublicJobUrl(publishedResult.job)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Main Form */}
      <form
        onSubmit={e => {
          e.preventDefault();
          handleSubmit('active');
        }}
        className="space-y-6"
      >
        {/* Section 1: Company Information */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">Company Information</h3>
            </div>
            <span className="text-[11px] font-medium text-slate-400">All fields optional</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Company Name</label>
              <input
                type="text"
                value={form.company}
                onChange={e => setForm({ ...form, company: e.target.value })}
                placeholder="e.g. Saudi Aramco, Emirates Group, Almarai..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Company Website</label>
              <div className="relative">
                <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={form.companyWebsite}
                  onChange={e => setForm({ ...form, companyWebsite: e.target.value })}
                  placeholder="https://company.com"
                  className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>
          </div>

          {/* Company Logo URL or Upload */}
          <div className="pt-1 text-xs space-y-2">
            <label className="block font-semibold text-slate-700">Company Logo (URL or Upload)</label>
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
              <div className="flex-1 w-full relative">
                <ImageIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={form.companyLogo}
                  onChange={e => setForm({ ...form, companyLogo: e.target.value })}
                  placeholder="Paste image URL (https://...) or upload logo file"
                  className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
                />
              </div>

              <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 rounded-lg font-semibold cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5 text-teal-700" />
                <span>Upload Logo</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
              </label>

              {form.companyLogo && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, companyLogo: '' })}
                  className="inline-flex items-center gap-1 px-2.5 py-2 text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg font-semibold shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            {form.companyLogo && (
              <div className="flex items-center gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded-lg w-fit">
                <img
                  src={form.companyLogo}
                  alt={form.company || 'Company logo preview'}
                  className="w-11 h-11 rounded-lg object-contain bg-white border border-slate-200 p-1"
                  onError={e => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
                <span className="text-[11px] text-slate-600 font-medium">Logo preview attached</span>
              </div>
            )}
          </div>
        </section>

        {/* Section 2: Job Information */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">Job Information</h3>
            </div>
            <span className="text-[11px] font-medium text-slate-400">All fields optional</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Job Title</label>
              <input
                type="text"
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Senior Civil Project Engineer"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Job Description</label>
              <textarea
                rows={5}
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="Describe the role, project scope, work environment, or any available details..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Responsibilities <span className="text-slate-400 font-normal">(one per line)</span>
              </label>
              <textarea
                rows={4}
                value={form.responsibilitiesText}
                onChange={e => setForm({ ...form, responsibilitiesText: e.target.value })}
                placeholder="Lead site inspection teams&#10;Coordinate with consultants&#10;Prepare weekly progress reports"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Job Requirements <span className="text-slate-400 font-normal">(one per line)</span>
              </label>
              <textarea
                rows={4}
                value={form.requirementsText}
                onChange={e => setForm({ ...form, requirementsText: e.target.value })}
                placeholder="Bachelor's degree in relevant field&#10;Valid GCC driving license&#10;Strong communication skills"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Industry / Job Category</label>
              <select
                value={form.category}
                onChange={e => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              >
                <option value="">Not Selected</option>
                {JOB_CATEGORIES.map(cat => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Employment Type</label>
              <select
                value={form.employmentType}
                onChange={e => setForm({ ...form, employmentType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              >
                <option value="">Not Selected</option>
                <option value="full-time">Full-time</option>
                <option value="part-time">Part-time</option>
                <option value="contract">Contract</option>
                <option value="temporary">Temporary</option>
                <option value="remote">Remote</option>
                <option value="walk-in">Walk-in Interview</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Work Mode</label>
              <select
                value={form.workMode}
                onChange={e => setForm({ ...form, workMode: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              >
                <option value="">Not Selected</option>
                <option value="on-site">On-site</option>
                <option value="hybrid">Hybrid</option>
                <option value="remote">Remote</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Experience Required</label>
              <select
                value={form.experienceLevel}
                onChange={e => setForm({ ...form, experienceLevel: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              >
                <option value="">Not Selected</option>
                <option value="fresher">Fresher / Entry Level</option>
                <option value="1-3-years">1–3 Years</option>
                <option value="3-5-years">3–5 Years</option>
                <option value="5-10-years">5–10 Years</option>
                <option value="10-plus-years">10+ Years</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Number of Vacancies</label>
              <input
                type="number"
                min={1}
                value={form.vacanciesCount}
                onChange={e => setForm({ ...form, vacanciesCount: e.target.value })}
                placeholder="Optional"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Minimum Salary</label>
              <input
                type="number"
                min={0}
                value={form.salaryMin}
                onChange={e => setForm({ ...form, salaryMin: e.target.value })}
                placeholder="Optional"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Maximum Salary</label>
              <input
                type="number"
                min={0}
                value={form.salaryMax}
                onChange={e => setForm({ ...form, salaryMax: e.target.value })}
                placeholder="Optional"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Salary Currency</label>
              <select
                value={form.currency}
                onChange={e => setForm({ ...form, currency: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              >
                <option value="">Not Selected</option>
                {CURRENCY_OPTIONS.map(code => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Country</label>
              <select
                value={form.country}
                onChange={e => {
                  const nextCountry = e.target.value;
                  const matchedCurrency = nextCountry ? GCC_COUNTRIES[nextCountry as GccCountry]?.currencyCode : '';
                  setForm(prev => ({
                    ...prev,
                    country: nextCountry,
                    currency: prev.currency || matchedCurrency || ''
                  }));
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              >
                <option value="">Not Selected</option>
                {Object.values(GCC_COUNTRIES).map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name === 'United Arab Emirates' ? 'UAE' : c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">City</label>
              <input
                type="text"
                value={form.city}
                onChange={e => setForm({ ...form, city: e.target.value })}
                placeholder="e.g. Riyadh, Dubai, Doha..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Application Deadline / Expiry Date</label>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="date"
                    value={form.expiresAtDate}
                    onChange={e => setForm({ ...form, expiresAtDate: e.target.value })}
                    className="w-full pl-8 pr-2 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
                  />
                </div>
                {form.expiresAtDate && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, expiresAtDate: '' })}
                    className="px-2 py-2 border border-slate-200 hover:bg-slate-100 rounded-lg text-slate-500"
                    title="Clear deadline"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2 border-t border-slate-100 text-xs">
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={e => setForm({ ...form, isFeatured: e.target.checked })}
                className="rounded border-slate-300 text-teal-600 focus:ring-teal-600"
              />
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Featured Job</span>
            </label>

            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isUrgent}
                onChange={e => setForm({ ...form, isUrgent: e.target.checked })}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-600"
              />
              <Zap className="w-3.5 h-3.5 text-rose-600" />
              <span>Urgent Hiring</span>
            </label>
          </div>
        </section>

        {/* Section 3: Application Information */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">Application Information</h3>
            </div>
            <span className="text-[11px] font-medium text-slate-400">All fields optional</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Application Method</label>
              <select
                value={form.applicationMethod}
                onChange={e => setForm({ ...form, applicationMethod: e.target.value as ApplicationMethod | '' })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              >
                <option value="">Not Selected / Automatic from Contact Fields</option>
                <option value="gulfaro">Apply through Gulfaro</option>
                <option value="external_url">External Application URL</option>
                <option value="email">Company Email</option>
                <option value="whatsapp">WhatsApp</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Application URL</label>
              <div className="relative">
                <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={form.applicationUrl}
                  onChange={e => setForm({ ...form, applicationUrl: e.target.value })}
                  placeholder="https://careers.company.com/apply"
                  className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Application Email</label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  value={form.contactEmail}
                  onChange={e => setForm({ ...form, contactEmail: e.target.value })}
                  placeholder="careers@company.com"
                  className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">WhatsApp Number</label>
              <div className="relative">
                <MessageCircle className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={form.contactWhatsapp}
                  onChange={e => setForm({ ...form, contactWhatsapp: e.target.value })}
                  placeholder="+966 50 123 4567"
                  className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Action Controls Footer */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleReset}
            disabled={submitting !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Form</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              disabled={submitting !== null}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-300 hover:border-teal-600 text-slate-800 rounded-lg text-xs font-bold disabled:opacity-50"
            >
              <Eye className="w-3.5 h-3.5 text-teal-700" />
              <span>Preview Job</span>
            </button>

            <button
              type="button"
              onClick={() => handleSubmit('draft')}
              disabled={submitting !== null}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 rounded-lg text-xs font-bold disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{submitting === 'draft' ? 'Saving Draft...' : 'Save as Draft'}</span>
            </button>

            <button
              type="submit"
              disabled={submitting !== null}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold shadow-xs disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {submitting === 'publish'
                  ? 'Publishing...'
                  : editingJob
                  ? 'Save & Publish Job'
                  : 'Publish Job'}
              </span>
            </button>
          </div>
        </div>
      </form>

      {/* Faithful Public Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-50 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 shadow-2xl">
            <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Public Listing Preview</h3>
                <p className="text-[11px] text-slate-500">
                  Empty fields are automatically hidden on Gulfaro — only provided details appear.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-5">
              {/* Overview Card Preview */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
                {(previewCountry || form.city || form.isFeatured || form.isUrgent) && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    {previewCountry && (
                      <span className="text-base leading-none">{previewCountry.flag}</span>
                    )}
                    {(form.city || previewCountry) && (
                      <span className="font-bold text-slate-800">
                        {[form.city.trim(), previewCountry?.name].filter(Boolean).join(', ')}
                      </span>
                    )}
                    {form.isFeatured && <span className="text-teal-700 font-bold">· Featured</span>}
                    {form.isUrgent && <span className="text-rose-700 font-bold">· Urgent Hiring</span>}
                  </div>
                )}

                <div className="flex items-start gap-4">
                  {form.companyLogo && (
                    <img
                      src={form.companyLogo}
                      alt={form.company || 'Company logo'}
                      className="w-14 h-14 rounded-xl object-contain bg-white border border-slate-200 p-1.5 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                      {form.title || form.company || 'Untitled Vacancy'}
                    </h1>
                    {(form.company || form.companyWebsite || previewCategory) && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 mt-1.5">
                        {form.company && form.title && (
                          <span className="font-bold text-slate-900 text-sm">{form.company}</span>
                        )}
                        {form.companyWebsite && (
                          <span className="inline-flex items-center gap-1 text-teal-700 font-medium">
                            <Globe className="w-3 h-3" />
                            {form.companyWebsite}
                          </span>
                        )}
                        {previewCategory && <span>· {previewCategory}</span>}
                      </div>
                    )}
                  </div>
                </div>

                {(previewSalary ||
                  form.employmentType ||
                  form.workMode ||
                  form.experienceLevel ||
                  form.vacanciesCount ||
                  form.expiresAtDate) && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                    {previewSalary && (
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">Salary</span>
                        <span className="font-bold text-teal-700">{previewSalary}</span>
                      </div>
                    )}
                    {form.employmentType && (
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">Employment Type</span>
                        <span className="font-semibold text-slate-900 capitalize">
                          {form.employmentType.replace(/-/g, ' ')}
                        </span>
                      </div>
                    )}
                    {form.workMode && (
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">Work Location</span>
                        <span className="font-semibold text-slate-900 capitalize">{form.workMode}</span>
                      </div>
                    )}
                    {form.experienceLevel && (
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">Experience</span>
                        <span className="font-semibold text-slate-900 capitalize">
                          {form.experienceLevel.replace(/-/g, ' ')}
                        </span>
                      </div>
                    )}
                    {form.vacanciesCount && (
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">Vacancies</span>
                        <span className="font-semibold text-slate-900">{form.vacanciesCount}</span>
                      </div>
                    )}
                    {form.expiresAtDate && (
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">Deadline</span>
                        <span className="font-semibold text-slate-900">{form.expiresAtDate}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Position Details Preview */}
              {(form.description || previewResponsibilities.length > 0 || previewRequirements.length > 0) && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100">
                    Position Details
                  </h2>
                  {form.description && (
                    <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {form.description}
                    </div>
                  )}
                  {previewResponsibilities.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Responsibilities</h3>
                      <ul className="space-y-1.5 text-sm text-slate-700">
                        {previewResponsibilities.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-teal-600 mt-2 shrink-0" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {previewRequirements.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Requirements</h3>
                      <ul className="space-y-1.5 text-sm text-slate-700">
                        {previewRequirements.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-teal-600 mt-2 shrink-0" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Application Options Preview */}
              {(form.applicationMethod || form.applicationUrl || form.contactEmail || form.contactWhatsapp) && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-teal-700">
                    Application Actions
                  </h3>
                  <div className="flex flex-wrap gap-2.5 text-xs font-bold">
                    {form.applicationMethod === 'gulfaro' && (
                      <span className="px-4 py-2.5 rounded-xl bg-teal-600 text-white">
                        Apply Through Gulfaro
                      </span>
                    )}
                    {form.applicationUrl && (
                      <span className="px-4 py-2.5 rounded-xl bg-slate-900 text-white">
                        Apply via External URL
                      </span>
                    )}
                    {form.contactEmail && (
                      <span className="px-4 py-2.5 rounded-xl bg-teal-700 text-white">
                        Apply via Email ({form.contactEmail})
                      </span>
                    )}
                    {(previewWhatsappHref || form.contactWhatsapp) && (
                      <span className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white">
                        WhatsApp ({form.contactWhatsapp})
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
