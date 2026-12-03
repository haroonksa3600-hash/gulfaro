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
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Mail,
  MessageCircle,
  RotateCcw,
  Save,
  Send,
  X
} from 'lucide-react';

interface SuperAdminPostJobViewProps {
  editingJob?: JobAd | null;
  onClearEditing?: () => void;
  onNavigateJobs?: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

type AdminFormApplicationMethod = '' | 'gulfaro' | 'email' | 'whatsapp';

interface AdminJobFormState {
  title: string;
  description: string;
  category: string;
  experienceLevel: string;
  vacanciesCount: string;
  salaryMin: string;
  salaryMax: string;
  currency: string;
  country: string;
  city: string;
  applicationMethod: AdminFormApplicationMethod;
  contactEmail: string;
  contactWhatsapp: string;
}

const INITIAL_FORM_STATE: AdminJobFormState = {
  title: '',
  description: '',
  category: '',
  experienceLevel: '',
  vacanciesCount: '',
  salaryMin: '',
  salaryMax: '',
  currency: '',
  country: '',
  city: '',
  applicationMethod: '',
  contactEmail: '',
  contactWhatsapp: ''
};

const CURRENCY_OPTIONS = ['SAR', 'AED', 'QAR', 'KWD', 'BHD', 'OMR'];

function normalizeFormAppMethod(method?: ApplicationMethod | ''): AdminFormApplicationMethod {
  if (method === 'gulfaro' || method === 'email' || method === 'whatsapp') {
    return method;
  }
  return '';
}

function buildFormFromJob(job: JobAd): AdminJobFormState {
  return {
    title: job.title || '',
    description: job.description || '',
    category: job.category || '',
    experienceLevel: job.experienceLevel || '',
    vacanciesCount: job.vacanciesCount ? String(job.vacanciesCount) : '',
    salaryMin: job.salaryMin ? String(job.salaryMin) : '',
    salaryMax: job.salaryMax ? String(job.salaryMax) : '',
    currency: job.currency || '',
    country: job.country || '',
    city: job.city || '',
    applicationMethod: normalizeFormAppMethod(job.applicationMethod),
    contactEmail: job.contactEmail || '',
    contactWhatsapp: job.contactWhatsapp || ''
  };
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

  const buildPayload = (targetStatus: 'active' | 'draft') => ({
    title: form.title.trim(),
    description: form.description.trim(),
    category: form.category,
    experienceLevel: form.experienceLevel,
    vacanciesCount: form.vacanciesCount ? Number(form.vacanciesCount) : null,
    salaryMin: form.salaryMin ? Number(form.salaryMin) : null,
    salaryMax: form.salaryMax ? Number(form.salaryMax) : null,
    currency: form.currency,
    country: form.country,
    city: form.city.trim(),
    applicationMethod: form.applicationMethod || '',
    contactEmail: form.contactEmail.trim(),
    contactWhatsapp: form.contactWhatsapp.trim(),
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

  const showEmailField =
    form.applicationMethod === '' ||
    form.applicationMethod === 'email' ||
    Boolean(form.contactEmail.trim());
  const showWhatsappField =
    form.applicationMethod === '' ||
    form.applicationMethod === 'whatsapp' ||
    Boolean(form.contactWhatsapp.trim());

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
  const previewWhatsappHref = form.contactWhatsapp.trim()
    ? buildWhatsAppChatUrl(form.contactWhatsapp.trim())
    : null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">
              {editingJob ? `Edit Job Posting (${editingJob.id})` : 'Post a Job'}
            </h2>
            {editingJob?.status === 'draft' && (
              <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold uppercase tracking-wider">
                Draft
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            All fields are optional — leave any field blank or save as a draft at any time.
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

      {/* Main Form (Single Section: Job Information with 12 Approved Fields) */}
      <form
        noValidate
        onSubmit={e => {
          e.preventDefault();
          handleSubmit('active');
        }}
        className="space-y-6"
      >
        <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">Job Information</h3>
            </div>
            <span className="text-[11px] font-medium text-slate-400">All fields optional</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* 1. Job Title */}
            <div className="md:col-span-2">
              <label htmlFor="sa-job-title" className="block font-semibold text-slate-700 mb-1">
                Job Title
              </label>
              <input
                id="sa-job-title"
                type="text"
                value={form.title}
                onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Senior Civil Project Engineer"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            {/* 2. Job Description */}
            <div className="md:col-span-2">
              <label htmlFor="sa-job-description" className="block font-semibold text-slate-700 mb-1">
                Job Description
              </label>
              <textarea
                id="sa-job-description"
                rows={5}
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
                placeholder="Describe the vacancy details, role overview, or any information you have..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            {/* 3. Industry / Job Category */}
            <div>
              <label htmlFor="sa-job-category" className="block font-semibold text-slate-700 mb-1">
                Industry / Job Category
              </label>
              <select
                id="sa-job-category"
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

            {/* 4. Experience Required */}
            <div>
              <label htmlFor="sa-job-experience" className="block font-semibold text-slate-700 mb-1">
                Experience Required
              </label>
              <select
                id="sa-job-experience"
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

            {/* 5. Number of Vacancies */}
            <div>
              <label htmlFor="sa-job-vacancies" className="block font-semibold text-slate-700 mb-1">
                Number of Vacancies
              </label>
              <input
                id="sa-job-vacancies"
                type="number"
                min={1}
                value={form.vacanciesCount}
                onChange={e => setForm({ ...form, vacanciesCount: e.target.value })}
                placeholder="Optional"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            {/* 7. Salary Currency */}
            <div>
              <label htmlFor="sa-job-currency" className="block font-semibold text-slate-700 mb-1">
                Salary Currency
              </label>
              <select
                id="sa-job-currency"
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

            {/* 6. Salary Range (Minimum Salary and Maximum Salary combined) */}
            <div className="md:col-span-2">
              <span className="block font-semibold text-slate-700 mb-1">Salary Range</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sa-job-salary-min" className="sr-only">
                    Minimum Salary
                  </label>
                  <input
                    id="sa-job-salary-min"
                    type="number"
                    min={0}
                    value={form.salaryMin}
                    onChange={e => setForm({ ...form, salaryMin: e.target.value })}
                    placeholder="Minimum Salary"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="sa-job-salary-max" className="sr-only">
                    Maximum Salary
                  </label>
                  <input
                    id="sa-job-salary-max"
                    type="number"
                    min={0}
                    value={form.salaryMax}
                    onChange={e => setForm({ ...form, salaryMax: e.target.value })}
                    placeholder="Maximum Salary"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>
            </div>

            {/* 8. Country */}
            <div>
              <label htmlFor="sa-job-country" className="block font-semibold text-slate-700 mb-1">
                Country
              </label>
              <select
                id="sa-job-country"
                value={form.country}
                onChange={e => {
                  const nextCountry = e.target.value;
                  const matchedCurrency = nextCountry
                    ? GCC_COUNTRIES[nextCountry as GccCountry]?.currencyCode
                    : '';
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

            {/* 9. City */}
            <div>
              <label htmlFor="sa-job-city" className="block font-semibold text-slate-700 mb-1">
                City
              </label>
              <input
                id="sa-job-city"
                type="text"
                value={form.city}
                onChange={e => setForm({ ...form, city: e.target.value })}
                placeholder="e.g. Riyadh, Dubai, Doha..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              />
            </div>

            {/* 10. Application Method */}
            <div className="md:col-span-2">
              <label htmlFor="sa-job-app-method" className="block font-semibold text-slate-700 mb-1">
                Application Method
              </label>
              <select
                id="sa-job-app-method"
                value={form.applicationMethod}
                onChange={e =>
                  setForm({
                    ...form,
                    applicationMethod: e.target.value as AdminFormApplicationMethod
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
              >
                <option value="">Not Selected</option>
                <option value="gulfaro">Apply through Gulfaro</option>
                <option value="email">Email</option>
                <option value="whatsapp">WhatsApp</option>
              </select>
              {form.applicationMethod === 'gulfaro' && (
                <p className="text-[11px] text-teal-700 mt-1.5 font-medium">
                  Candidates will be able to submit their application directly through Gulfaro.
                </p>
              )}
            </div>

            {/* 11. Application Email */}
            {showEmailField && (
              <div>
                <label htmlFor="sa-job-email" className="block font-semibold text-slate-700 mb-1">
                  Application Email
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="sa-job-email"
                    type="text"
                    inputMode="email"
                    value={form.contactEmail}
                    onChange={e => setForm({ ...form, contactEmail: e.target.value })}
                    placeholder="careers@company.com"
                    className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>
            )}

            {/* 12. WhatsApp Number */}
            {showWhatsappField && (
              <div>
                <label htmlFor="sa-job-whatsapp" className="block font-semibold text-slate-700 mb-1">
                  WhatsApp Number
                </label>
                <div className="relative">
                  <MessageCircle className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    id="sa-job-whatsapp"
                    type="text"
                    value={form.contactWhatsapp}
                    onChange={e => setForm({ ...form, contactWhatsapp: e.target.value })}
                    placeholder="+966 50 123 4567"
                    className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>
            )}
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

      {/* Public Listing Preview Modal */}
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
                {(previewCountry || form.city) && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    {previewCountry && (
                      <span className="text-base leading-none">{previewCountry.flag}</span>
                    )}
                    {(form.city || previewCountry) && (
                      <span className="font-bold text-slate-800">
                        {[form.city.trim(), previewCountry?.name].filter(Boolean).join(', ')}
                      </span>
                    )}
                  </div>
                )}

                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    {form.title || 'Untitled Vacancy'}
                  </h1>
                  {previewCategory && (
                    <div className="text-xs text-slate-600 mt-1.5">{previewCategory}</div>
                  )}
                </div>

                {(previewSalary || form.experienceLevel || form.vacanciesCount) && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                    {previewSalary && (
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">
                          Salary Range
                        </span>
                        <span className="font-bold text-teal-700">{previewSalary}</span>
                      </div>
                    )}
                    {form.experienceLevel && (
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">
                          Experience Required
                        </span>
                        <span className="font-semibold text-slate-900 capitalize">
                          {form.experienceLevel.replace(/-/g, ' ')}
                        </span>
                      </div>
                    )}
                    {form.vacanciesCount && (
                      <div>
                        <span className="block text-[10px] uppercase font-bold text-slate-400">
                          Vacancies
                        </span>
                        <span className="font-semibold text-slate-900">{form.vacanciesCount}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Position Details Preview */}
              {form.description && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100">
                    Position Details
                  </h2>
                  <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {form.description}
                  </div>
                </div>
              )}

              {/* Application Options Preview */}
              {(form.applicationMethod || form.contactEmail || form.contactWhatsapp) && (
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
