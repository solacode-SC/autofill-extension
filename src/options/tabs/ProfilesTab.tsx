import React, { useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Star,
  Copy,
  FileText,
  RotateCcw,
} from 'lucide-react';
import {
  createEmptyProfile,
  generateId,
  type Profile,
} from '../../core/schema';
import { readCVFile, type ParsedCVFile } from '../../core/ai/cv-reader';
import type { RuntimeResponse } from '../../shared/messages';

interface ProfilesTabProps {
  profiles: Profile[];
  activeProfileId: string | null;
  hasApiKey: boolean;
  onProfilesChange: (next: Profile[]) => void;
  onActiveProfileChange: (id: string) => void;
}

export function ProfilesTab({
  profiles,
  activeProfileId,
  hasApiKey,
  onProfilesChange,
  onActiveProfileChange,
}: ProfilesTabProps) {
  const [selectedId, setSelectedId] = useState<string>(activeProfileId ?? profiles[0]?.id ?? '');
  const [importing, setImporting] = useState(false);
  const [importStage, setImportStage] = useState<string>('');
  const [importError, setImportError] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<ParsedCVFile | null>(null);
  const [reviewProfile, setReviewProfile] = useState<Profile | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const selected =
    reviewProfile ?? profiles.find((p) => p.id === selectedId) ?? profiles[0] ?? null;

  function updateCurrent(updater: (p: Profile) => Profile) {
    if (reviewProfile) {
      setReviewProfile(updater(reviewProfile));
      return;
    }
    if (!selected) return;
    onProfilesChange(profiles.map((p) => (p.id === selected.id ? updater(p) : p)));
  }

  function addProfile() {
    const next = createEmptyProfile(`Profile ${profiles.length + 1}`);
    onProfilesChange([...profiles, next]);
    setSelectedId(next.id);
    if (!activeProfileId) onActiveProfileChange(next.id);
  }

  function duplicateProfile() {
    if (!selected || reviewProfile) return;
    const copy: Profile = {
      ...structuredClone(selected),
      id: generateId('prof'),
      name: `${selected.name} (Copy)`,
    };
    onProfilesChange([...profiles, copy]);
    setSelectedId(copy.id);
  }

  function deleteProfile(id: string) {
    if (profiles.length <= 1) return;
    const remaining = profiles.filter((p) => p.id !== id);
    onProfilesChange(remaining);
    if (selectedId === id) setSelectedId(remaining[0]?.id ?? '');
    if (activeProfileId === id && remaining[0]) {
      onActiveProfileChange(remaining[0].id);
    }
  }

  async function runCVImport(parsedFile: ParsedCVFile) {
    setImporting(true);
    setImportStage('Sending CV to AI...');
    setImportError(null);
    try {
      const sendPromise = chrome.runtime.sendMessage({
        type: 'AI_IMPORT_CV',
        filename: parsedFile.filename,
        mimeType: parsedFile.mimeType,
        base64Pdf: parsedFile.extractedText ? undefined : parsedFile.base64Pdf,
        extractedText: parsedFile.extractedText,
      }) as Promise<RuntimeResponse<{ profile: Profile }>>;

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(
          () =>
            reject(
              new Error(
                'CV extraction timed out after 65s. Try a smaller file or check your AI provider.'
              )
            ),
          65_000
        )
      );

      const resp = await Promise.race([sendPromise, timeoutPromise]);

      if (!resp || !resp.ok) {
        setImportError(resp?.error || 'CV import failed with no response from background worker.');
        return;
      }
      setReviewProfile(resp.profile);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'CV import failed.');
    } finally {
      setImporting(false);
      setImportStage('');
    }
  }

  async function handleFileSelected(file: File) {
    setImportError(null);
    setImporting(true);
    setImportStage('Reading file...');
    try {
      const parsed = await readCVFile(file);
      setLastFile(parsed);
      await runCVImport(parsed);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to read file.');
      setImporting(false);
      setImportStage('');
    }
  }

  function confirmReviewSave() {
    if (!reviewProfile) return;
    const next = [...profiles, reviewProfile];
    onProfilesChange(next);
    onActiveProfileChange(reviewProfile.id);
    setSelectedId(reviewProfile.id);
    setReviewProfile(null);
    setLastFile(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Profiles</h2>
          <p className="text-sm text-ink-muted">
            Manage multiple autofill profiles or import one from your CV with AI.
          </p>
        </div>
        {!reviewProfile && (
          <button
            type="button"
            onClick={addProfile}
            className="flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" /> New Profile
          </button>
        )}
      </div>

      {/* CV Import Card */}
      <section className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-accent" />
            <div>
              <h3 className="text-sm font-semibold">Import Profile from CV (AI)</h3>
              <p className="text-xs text-ink-muted">
                Upload a PDF, DOCX, or TXT resume. You can review and edit every field before
                saving.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={importing || !hasApiKey}
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-2 rounded-xl border border-accent bg-accent-soft px-4 py-2 text-xs font-semibold text-accent transition hover:bg-accent hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {importing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {importing ? importStage || 'Extracting CV...' : 'Upload CV (PDF/DOCX/TXT)'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileSelected(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <p className="text-[11px] text-ink-muted">
          <strong>What will be sent:</strong> Only the uploaded CV file/text is sent directly to
          your configured AI provider to extract structured profile JSON.
          {!hasApiKey && (
            <span className="ml-1 text-amber-600 dark:text-amber-400">
              Add your API key in the AI tab first.
            </span>
          )}
        </p>

        {importError && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{importError}</span>
            </div>
            {lastFile && (
              <button
                type="button"
                onClick={() => runCVImport(lastFile)}
                className="flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-white hover:bg-rose-700"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Retry
              </button>
            )}
          </div>
        )}
      </section>

      {/* Review Mode Banner */}
      {reviewProfile && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-accent bg-accent-soft p-4">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-accent" />
            <div>
              <div className="text-sm font-semibold">Review Extracted CV Profile</div>
              <div className="text-xs text-ink-muted">
                Inspect and edit any field below. Nothing is saved until you confirm.
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setReviewProfile(null)}
              className="rounded-xl border border-surface-border bg-surface-card px-3.5 py-2 text-xs font-medium"
            >
              Discard
            </button>
            <button
              type="button"
              onClick={confirmReviewSave}
              className="rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              Confirm & Save Profile
            </button>
          </div>
        </div>
      )}

      {/* Profile Selector Pills */}
      {!reviewProfile && (
        <div className="flex flex-wrap items-center gap-2">
          {profiles.map((p) => {
            const isSel = p.id === selected?.id;
            const isAct = p.id === activeProfileId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                  isSel
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-surface-border bg-surface-card text-ink hover:border-accent/50'
                }`}
              >
                {isAct && <Star className="h-3.5 w-3.5 fill-current" />}
                <span>{p.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Profile Editor */}
      {selected && (
        <div className="space-y-5">
          {/* Profile Meta Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-surface-border bg-surface-card p-4 shadow-sm">
            <div className="flex flex-1 items-center gap-2">
              <input
                type="text"
                value={selected.name}
                onChange={(e) => updateCurrent((p) => ({ ...p, name: e.target.value }))}
                className="w-full max-w-xs rounded-xl border border-surface-border bg-surface px-3 py-1.5 text-sm font-semibold text-ink outline-none focus:border-accent"
                placeholder="Profile name"
              />
              {!reviewProfile && selected.id !== activeProfileId && (
                <button
                  type="button"
                  onClick={() => onActiveProfileChange(selected.id)}
                  className="rounded-xl border border-surface-border bg-surface px-3 py-1.5 text-xs font-medium hover:border-accent"
                >
                  Set Active
                </button>
              )}
              {!reviewProfile && selected.id === activeProfileId && (
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  Active
                </span>
              )}
            </div>
            {!reviewProfile && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={duplicateProfile}
                  className="flex items-center gap-1 rounded-xl border border-surface-border px-3 py-1.5 text-xs hover:border-accent"
                >
                  <Copy className="h-3.5 w-3.5" /> Duplicate
                </button>
                {profiles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteProfile(selected.id)}
                    className="flex items-center gap-1 rounded-xl border border-rose-500/30 px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Personal Info */}
          <SectionCard title="Personal Information">
            <div className="grid gap-3 sm:grid-cols-2">
              <FieldInput
                label="First Name"
                value={selected.personal.firstName}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, personal: { ...p.personal, firstName: v } }))
                }
              />
              <FieldInput
                label="Last Name"
                value={selected.personal.lastName}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, personal: { ...p.personal, lastName: v } }))
                }
              />
              <FieldInput
                label="Full Name (optional override)"
                value={selected.personal.fullName}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, personal: { ...p.personal, fullName: v } }))
                }
              />
              <FieldInput
                label="Email"
                type="email"
                value={selected.personal.email}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, personal: { ...p.personal, email: v } }))
                }
              />
              <FieldInput
                label="Phone (include country code e.g. +33 6...)"
                value={selected.personal.phone}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, personal: { ...p.personal, phone: v } }))
                }
              />
              <FieldInput
                label="Date of Birth (YYYY-MM-DD)"
                type="date"
                value={selected.personal.dateOfBirth}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, personal: { ...p.personal, dateOfBirth: v } }))
                }
              />
              <FieldInput
                label="Nationality"
                value={selected.personal.nationality}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, personal: { ...p.personal, nationality: v } }))
                }
              />
              <FieldInput
                label="Gender"
                value={selected.personal.gender}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, personal: { ...p.personal, gender: v } }))
                }
              />
            </div>
          </SectionCard>

          {/* Address */}
          <SectionCard title="Address">
            <div className="grid gap-3 sm:grid-cols-2">
              <FieldInput
                label="Address Line 1"
                value={selected.address.line1}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, address: { ...p.address, line1: v } }))
                }
              />
              <FieldInput
                label="Address Line 2"
                value={selected.address.line2}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, address: { ...p.address, line2: v } }))
                }
              />
              <FieldInput
                label="City"
                value={selected.address.city}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, address: { ...p.address, city: v } }))
                }
              />
              <FieldInput
                label="State / Region"
                value={selected.address.region}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, address: { ...p.address, region: v } }))
                }
              />
              <FieldInput
                label="Postal / ZIP Code"
                value={selected.address.postalCode}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, address: { ...p.address, postalCode: v } }))
                }
              />
              <FieldInput
                label="Country"
                value={selected.address.country}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, address: { ...p.address, country: v } }))
                }
              />
            </div>
          </SectionCard>

          {/* Links */}
          <SectionCard title="Links">
            <div className="grid gap-3 sm:grid-cols-2">
              <FieldInput
                label="LinkedIn"
                value={selected.links.linkedin}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, links: { ...p.links, linkedin: v } }))
                }
              />
              <FieldInput
                label="GitHub"
                value={selected.links.github}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, links: { ...p.links, github: v } }))
                }
              />
              <FieldInput
                label="Portfolio"
                value={selected.links.portfolio}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, links: { ...p.links, portfolio: v } }))
                }
              />
              <FieldInput
                label="Website"
                value={selected.links.website}
                onChange={(v) =>
                  updateCurrent((p) => ({ ...p, links: { ...p.links, website: v } }))
                }
              />
            </div>
          </SectionCard>

          {/* Summary & Skills */}
          <SectionCard title="Summary & Skills">
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  Professional Summary
                </label>
                <textarea
                  rows={3}
                  value={selected.summary}
                  onChange={(e) => updateCurrent((p) => ({ ...p, summary: e.target.value }))}
                  className="w-full rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-accent"
                />
              </div>
              <FieldInput
                label="Skills (comma-separated)"
                value={selected.skills.join(', ')}
                onChange={(v) =>
                  updateCurrent((p) => ({
                    ...p,
                    skills: v
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }))
                }
              />
            </div>
          </SectionCard>

          {/* Experience */}
          <SectionCard
            title="Work Experience"
            action={
              <button
                type="button"
                onClick={() =>
                  updateCurrent((p) => ({
                    ...p,
                    experience: [
                      ...p.experience,
                      { company: '', title: '', start: '', end: '', current: false, description: '' },
                    ],
                  }))
                }
                className="flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Role
              </button>
            }
          >
            {selected.experience.length === 0 ? (
              <p className="text-xs text-ink-muted">No experience entries yet.</p>
            ) : (
              <div className="space-y-4">
                {selected.experience.map((exp, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-surface-border bg-surface p-3.5 space-y-2.5"
                  >
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <FieldInput
                        label="Company"
                        value={exp.company}
                        onChange={(v) =>
                          updateCurrent((p) => ({
                            ...p,
                            experience: p.experience.map((x, idx) =>
                              idx === i ? { ...x, company: v } : x
                            ),
                          }))
                        }
                      />
                      <FieldInput
                        label="Job Title"
                        value={exp.title}
                        onChange={(v) =>
                          updateCurrent((p) => ({
                            ...p,
                            experience: p.experience.map((x, idx) =>
                              idx === i ? { ...x, title: v } : x
                            ),
                          }))
                        }
                      />
                      <FieldInput
                        label="Start"
                        value={exp.start}
                        onChange={(v) =>
                          updateCurrent((p) => ({
                            ...p,
                            experience: p.experience.map((x, idx) =>
                              idx === i ? { ...x, start: v } : x
                            ),
                          }))
                        }
                      />
                      <FieldInput
                        label="End"
                        value={exp.end}
                        onChange={(v) =>
                          updateCurrent((p) => ({
                            ...p,
                            experience: p.experience.map((x, idx) =>
                              idx === i ? { ...x, end: v } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <textarea
                      rows={2}
                      placeholder="Key achievements & responsibilities..."
                      value={exp.description}
                      onChange={(e) =>
                        updateCurrent((p) => ({
                          ...p,
                          experience: p.experience.map((x, idx) =>
                            idx === i ? { ...x, description: e.target.value } : x
                          ),
                        }))
                      }
                      className="w-full rounded-xl border border-surface-border bg-surface-card px-3 py-2 text-xs text-ink outline-none focus:border-accent"
                    />
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1.5 text-xs text-ink-muted">
                        <input
                          type="checkbox"
                          checked={exp.current}
                          onChange={(e) =>
                            updateCurrent((p) => ({
                              ...p,
                              experience: p.experience.map((x, idx) =>
                                idx === i ? { ...x, current: e.target.checked } : x
                              ),
                            }))
                          }
                          className="accent-accent"
                        />
                        Current role
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          updateCurrent((p) => ({
                            ...p,
                            experience: p.experience.filter((_, idx) => idx !== i),
                          }))
                        }
                        className="text-xs text-rose-500 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {/* Education */}
          <SectionCard
            title="Education"
            action={
              <button
                type="button"
                onClick={() =>
                  updateCurrent((p) => ({
                    ...p,
                    education: [
                      ...p.education,
                      { school: '', degree: '', field: '', start: '', end: '', description: '' },
                    ],
                  }))
                }
                className="flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Education
              </button>
            }
          >
            {selected.education.length === 0 ? (
              <p className="text-xs text-ink-muted">No education entries yet.</p>
            ) : (
              <div className="space-y-3">
                {selected.education.map((edu, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-surface-border bg-surface p-3.5 space-y-2.5"
                  >
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <FieldInput
                        label="School / University"
                        value={edu.school}
                        onChange={(v) =>
                          updateCurrent((p) => ({
                            ...p,
                            education: p.education.map((x, idx) =>
                              idx === i ? { ...x, school: v } : x
                            ),
                          }))
                        }
                      />
                      <FieldInput
                        label="Degree"
                        value={edu.degree}
                        onChange={(v) =>
                          updateCurrent((p) => ({
                            ...p,
                            education: p.education.map((x, idx) =>
                              idx === i ? { ...x, degree: v } : x
                            ),
                          }))
                        }
                      />
                      <FieldInput
                        label="Field of Study"
                        value={edu.field}
                        onChange={(v) =>
                          updateCurrent((p) => ({
                            ...p,
                            education: p.education.map((x, idx) =>
                              idx === i ? { ...x, field: v } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          updateCurrent((p) => ({
                            ...p,
                            education: p.education.filter((_, idx) => idx !== i),
                          }))
                        }
                        className="text-xs text-rose-500 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {/* Languages & Projects & Custom Fields */}
          <SectionCard
            title="Languages"
            action={
              <button
                type="button"
                onClick={() =>
                  updateCurrent((p) => ({
                    ...p,
                    languages: [...p.languages, { name: '', level: '' }],
                  }))
                }
                className="flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Language
              </button>
            }
          >
            {selected.languages.length === 0 ? (
              <p className="text-xs text-ink-muted">No languages added yet.</p>
            ) : (
              <div className="space-y-2">
                {selected.languages.map((lang, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Language (e.g. English)"
                      value={lang.name}
                      onChange={(e) =>
                        updateCurrent((p) => ({
                          ...p,
                          languages: p.languages.map((x, idx) =>
                            idx === i ? { ...x, name: e.target.value } : x
                          ),
                        }))
                      }
                      className="flex-1 rounded-xl border border-surface-border bg-surface px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Level (e.g. Native, C1)"
                      value={lang.level}
                      onChange={(e) =>
                        updateCurrent((p) => ({
                          ...p,
                          languages: p.languages.map((x, idx) =>
                            idx === i ? { ...x, level: e.target.value } : x
                          ),
                        }))
                      }
                      className="flex-1 rounded-xl border border-surface-border bg-surface px-3 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateCurrent((p) => ({
                          ...p,
                          languages: p.languages.filter((_, idx) => idx !== i),
                        }))
                      }
                      className="px-2 text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Projects"
            action={
              <button
                type="button"
                onClick={() =>
                  updateCurrent((p) => ({
                    ...p,
                    projects: [...p.projects, { name: '', description: '', url: '' }],
                  }))
                }
                className="flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Project
              </button>
            }
          >
            {selected.projects.length === 0 ? (
              <p className="text-xs text-ink-muted">No projects added yet.</p>
            ) : (
              <div className="space-y-3">
                {selected.projects.map((proj, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-surface-border bg-surface p-3 space-y-2"
                  >
                    <div className="grid gap-2 sm:grid-cols-2">
                      <FieldInput
                        label="Project Name"
                        value={proj.name}
                        onChange={(v) =>
                          updateCurrent((p) => ({
                            ...p,
                            projects: p.projects.map((x, idx) =>
                              idx === i ? { ...x, name: v } : x
                            ),
                          }))
                        }
                      />
                      <FieldInput
                        label="URL"
                        value={proj.url}
                        onChange={(v) =>
                          updateCurrent((p) => ({
                            ...p,
                            projects: p.projects.map((x, idx) =>
                              idx === i ? { ...x, url: v } : x
                            ),
                          }))
                        }
                      />
                    </div>
                    <FieldInput
                      label="Description"
                      value={proj.description}
                      onChange={(v) =>
                        updateCurrent((p) => ({
                          ...p,
                          projects: p.projects.map((x, idx) =>
                            idx === i ? { ...x, description: v } : x
                          ),
                        }))
                      }
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          updateCurrent((p) => ({
                            ...p,
                            projects: p.projects.filter((_, idx) => idx !== i),
                          }))
                        }
                        className="text-xs text-rose-500 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard
            title="Custom Fields"
            action={
              <button
                type="button"
                onClick={() =>
                  updateCurrent((p) => ({
                    ...p,
                    custom: [...p.custom, { key: '', label: '', value: '' }],
                  }))
                }
                className="flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Custom Field
              </button>
            }
          >
            {selected.custom.length === 0 ? (
              <p className="text-xs text-ink-muted">
                Add custom key/value pairs (e.g. Notice Period, Salary Expectation, Work
                Authorization).
              </p>
            ) : (
              <div className="space-y-2">
                {selected.custom.map((cf, i) => (
                  <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_1.5fr_auto]">
                    <input
                      type="text"
                      placeholder="Key (e.g. notice_period)"
                      value={cf.key}
                      onChange={(e) =>
                        updateCurrent((p) => ({
                          ...p,
                          custom: p.custom.map((x, idx) =>
                            idx === i ? { ...x, key: e.target.value } : x
                          ),
                        }))
                      }
                      className="rounded-xl border border-surface-border bg-surface px-3 py-1.5 font-mono text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Label (e.g. Notice Period)"
                      value={cf.label}
                      onChange={(e) =>
                        updateCurrent((p) => ({
                          ...p,
                          custom: p.custom.map((x, idx) =>
                            idx === i ? { ...x, label: e.target.value } : x
                          ),
                        }))
                      }
                      className="rounded-xl border border-surface-border bg-surface px-3 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Value (e.g. 30 days)"
                      value={cf.value}
                      onChange={(e) =>
                        updateCurrent((p) => ({
                          ...p,
                          custom: p.custom.map((x, idx) =>
                            idx === i ? { ...x, value: e.target.value } : x
                          ),
                        }))
                      }
                      className="rounded-xl border border-surface-border bg-surface px-3 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateCurrent((p) => ({
                          ...p,
                          custom: p.custom.filter((_, idx) => idx !== i),
                        }))
                      }
                      className="px-2 text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      )}
    </div>
  );
}

function SectionCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function FieldInput({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-ink-muted">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-surface-border bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-accent"
      />
    </div>
  );
}
