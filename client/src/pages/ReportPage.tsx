import { useState, useEffect, useRef, FormEvent, DragEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiClient } from '../api/client';
import { reportSchema, ISSUE_TYPES, type ReportFormErrors } from '../validation/report';
import { validateAttachment } from '../validation/file';
import { REPORT_NOTICE_MESSAGES } from '../validation/notice';
import { useAuth } from '../auth/AuthContext';

const SCREEN_CAPTURE_SUPPORTED =
  typeof navigator !== 'undefined' &&
  typeof navigator.mediaDevices?.getDisplayMedia === 'function';

export function ReportPage() {
  const [searchParams] = useSearchParams();
  const { auth } = useAuth();
  const [issueType, setIssueType] = useState('');
  const [description, setDescription] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState(() => auth?.email ?? '');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [errors, setErrors] = useState<ReportFormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [serverError, setServerError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const noticeKey = searchParams.get('notice');
  const noticeMessage = noticeKey ? REPORT_NOTICE_MESSAGES[noticeKey] ?? null : null;

  useEffect(() => {
    if (noticeKey) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [noticeKey]);

  function applyFile(file: File | null) {
    const error = validateAttachment(file);
    if (error) {
      setAttachment(null);
      setErrors((prev) => ({ ...prev, attachment: error }));
    } else {
      setAttachment(file);
      setErrors((prev) => ({ ...prev, attachment: undefined }));
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    applyFile(e.target.files?.[0] ?? null);
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    applyFile(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleCaptureScreenshot() {
    if (!SCREEN_CAPTURE_SUPPORTED) return;
    let stream: MediaStream | null = null;
    setIsCapturing(true);
    setErrors((prev) => ({ ...prev, attachment: undefined }));
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true });

      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;

      await new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => {
          video.play().then(resolve).catch(reject);
        };
        video.onerror = () => reject(new Error('Video load failed'));
      });

      const RAW_W = video.videoWidth || 1280;
      const RAW_H = video.videoHeight || 720;
      const MAX_DIM = 1280;
      const scale = RAW_W > MAX_DIM || RAW_H > MAX_DIM
        ? Math.min(MAX_DIM / RAW_W, MAX_DIM / RAW_H)
        : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(RAW_W * scale);
      canvas.height = Math.round(RAW_H * scale);
      canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);

      stream.getTracks().forEach((t) => t.stop());
      stream = null;

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Canvas conversion failed'))), 'image/png'),
      );

      applyFile(new File([blob], 'screenshot.png', { type: 'image/png' }));
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      const isDenied =
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      setErrors((prev) => ({
        ...prev,
        attachment: isDenied
          ? 'Screen capture permission was denied. Please allow access or upload a file instead.'
          : 'Screenshot capture failed. Please try again or upload a file.',
      }));
    } finally {
      setIsCapturing(false);
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSuccessMessage('');
    setServerError('');

    const parsed = reportSchema.safeParse({ issueType, description, contactName, contactEmail });
    const attachmentError = validateAttachment(attachment);

    const fieldErrors: ReportFormErrors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof ReportFormErrors;
        fieldErrors[field] = issue.message;
      }
    }
    if (attachmentError) {
      fieldErrors.attachment = attachmentError;
    }

    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('issueType', issueType);
      formData.append('description', description);
      formData.append('contactName', contactName);
      formData.append('contactEmail', contactEmail);
      if (attachment) {
        formData.append('attachment', attachment);
      }

      await apiClient.createReport(formData);

      setSuccessMessage('Report submitted successfully!');
      setIssueType('');
      setDescription('');
      setContactName('');
      setContactEmail('');
      setAttachment(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'An unexpected error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card p-4 md:p-8">
      <div className="mb-6 md:mb-8">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Bug report form</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Use this form to report any bugs or issues you encounter.
        </p>
      </div>

      {noticeMessage && <div className="alert-danger mb-6">{noticeMessage}</div>}

      {successMessage && <div className="alert-success mb-6">{successMessage}</div>}

      {serverError && <div className="alert-danger mb-6">{serverError}</div>}

      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="issueType" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Issue type <span className="text-red-500">*</span>
          </label>
          <select
            id="issueType"
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
            aria-invalid={errors.issueType ? 'true' : undefined}
            aria-describedby={errors.issueType ? 'issueType-error' : undefined}
            className={`input text-sm ${errors.issueType ? 'input-error' : ''}`}
          >
            <option value="">Select issue type…</option>
            {ISSUE_TYPES.map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
          {errors.issueType && (
            <p id="issueType-error" className="text-xs text-red-600 dark:text-red-400">
              {errors.issueType}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="contactName" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Your name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            id="contactName"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Enter your name"
            aria-invalid={errors.contactName ? 'true' : undefined}
            aria-describedby={errors.contactName ? 'contactName-error' : undefined}
            className={`input text-sm ${errors.contactName ? 'input-error' : ''}`}
          />
          {errors.contactName && (
            <p id="contactName-error" className="text-xs text-red-600 dark:text-red-400">
              {errors.contactName}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="contactEmail" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Your email <span className="text-red-500">*</span>
          </label>
          <input
            type="email"
            id="contactEmail"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="you@example.com"
            aria-invalid={errors.contactEmail ? 'true' : undefined}
            aria-describedby={errors.contactEmail ? 'contactEmail-error' : undefined}
            className={`input text-sm ${errors.contactEmail ? 'input-error' : ''}`}
          />
          {errors.contactEmail && (
            <p id="contactEmail-error" className="text-xs text-red-600 dark:text-red-400">
              {errors.contactEmail}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="description" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Steps to reproduce the issue <span className="text-red-500">*</span>
          </label>
          <p className="text-xs text-slate-400 dark:text-slate-500">Please be as detailed as possible!</p>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            aria-invalid={errors.description ? 'true' : undefined}
            aria-describedby={errors.description ? 'description-error' : undefined}
            className={`input text-sm resize-none ${errors.description ? 'input-error' : ''}`}
          />
          {errors.description && (
            <p id="description-error" className="text-xs text-red-600 dark:text-red-400">
              {errors.description}
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          <label
            id="attachment-label"
            htmlFor="attachment"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Screenshot of the issue
          </label>

          <div
            role="group"
            aria-labelledby="attachment-label"
            aria-describedby={errors.attachment ? 'attachment-error' : undefined}
            className="space-y-3"
          >
            <div
              role="button"
              tabIndex={0}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`flex flex-col items-center justify-center gap-2 w-full py-8 border-2 border-dashed rounded-lg cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                isDragging
                  ? 'border-indigo-400 bg-indigo-50/50 dark:border-indigo-500 dark:bg-indigo-900/10'
                  : 'border-slate-300 dark:border-slate-600 hover:border-slate-400 dark:hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700/50'
              }`}
            >
              {attachment ? (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">{attachment.name}</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    {(attachment.size / 1024).toFixed(1)} KB
                  </p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      applyFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-xs text-slate-400 hover:text-red-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-slate-950 rounded px-1"
                  >
                    Remove file
                  </button>
                </>
              ) : (
                <>
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7a2 2 0 012-2h3.172a2 2 0 011.414.586l1.828 1.828A2 2 0 0012.828 8H19a2 2 0 012 2v7a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
                  </svg>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Drag &amp; drop a file or{' '}
                    <span className="font-medium text-slate-700 dark:text-slate-200">browse</span>
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500">PNG, JPG or PDF — max 5 MB</p>
                </>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              id="attachment"
              accept=".png,.jpg,.jpeg,.pdf"
              onChange={handleFileChange}
              aria-invalid={errors.attachment ? 'true' : undefined}
              aria-describedby={errors.attachment ? 'attachment-error' : undefined}
              className="sr-only"
            />
            {SCREEN_CAPTURE_SUPPORTED && (
              <button
                type="button"
                onClick={handleCaptureScreenshot}
                disabled={isCapturing}
                aria-busy={isCapturing}
                className="btn-secondary w-full gap-2 min-h-[44px]"
              >
                {isCapturing ? (
                  <>
                    <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    <span>Select a window to capture…</span>
                  </>
                ) : (
                  <>
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>Capture Screenshot</span>
                  </>
                )}
              </button>
            )}
          </div>

          {errors.attachment && (
            <p id="attachment-error" role="alert" className="text-xs text-red-600 dark:text-red-400">
              {errors.attachment}
            </p>
          )}
        </div>

        <button type="submit" disabled={submitting} className="btn-primary w-full min-h-[44px]">
          {submitting ? 'Submitting…' : 'Report Bug'}
        </button>
      </form>
    </div>
  );
}
