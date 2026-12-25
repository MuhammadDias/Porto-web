import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiCheck, FiCpu, FiEdit, FiExternalLink, FiFileText, FiImage, FiLogOut, FiPlus, FiSave, FiTrash2, FiUser, FiX } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { supabase } from '../supabase/client';
import { ensureProfileExists, uploadImage } from '../supabase/api';
import { getProfile, updateProfile } from '../supabase/profileApi';
import { getActiveTheme, updateTheme } from '../supabase/settingsApi';
import { getCvProfileForAdmin, getCvVariants, saveCvProfile } from '../supabase/cvApi';
import { aiRecord, cvTextState, experienceRequest, generateAllCvText, generateCvText, getCandidateContext, profileSummaryRequest, projectRequest, toBulletList } from '../cv/cvAi';
import { MAX_CV_TITLE_LENGTH } from '../cv/cvModel';
import { CvPreviewPanel, CvVariantsPanel } from './CvTools';
import { useAppTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { parseTags, splitCategories } from '../utils/projectUtils';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

// Dev: the Express server on :5000. Production: same origin (/api via Nginx or Vercel).
const API_BASE_URL = (process.env.REACT_APP_API_BASE_URL || (process.env.NODE_ENV === 'development' ? 'http://localhost:5000' : '')).replace(/\/$/, '');

const TABS = [
  { id: 'projects', label: 'Projects', singular: 'project' },
  { id: 'experiences', label: 'Experiences', singular: 'experience' },
  { id: 'skills', label: 'Skills', singular: 'skill' },
  { id: 'education', label: 'Education', singular: 'education' },
  { id: 'certifications', label: 'Certifications', singular: 'certification' },
  { id: 'profile', label: 'Profile', singular: 'profile' },
  { id: 'cv', label: 'CV', singular: 'CV' },
  { id: 'settings', label: 'Settings', singular: 'settings' },
];
const LIST_TABS = ['projects', 'experiences', 'skills', 'education', 'certifications'];

const THEME_OPTIONS = [
  { id: 'default', name: 'Classic', description: 'Monochrome editorial layout with orange accents.', swatches: ['#020202', '#ffffff', '#ff9a3c'] },
  { id: 'spotify_ui', name: 'Spotify', description: 'Dark music-app style with sidebar navigation.', swatches: ['#121212', '#242424', '#1db954'] },
  { id: 'material_ui', name: 'Material 3', description: 'Soft neumorphic surfaces in teal, light & dark.', swatches: ['#f6f9ff', '#0d9488', '#6366f1'] },
  { id: 'apple_ui', name: 'Apple', description: 'Calm, spacious layout with big type and one blue accent, light & dark.', swatches: ['#fbfbfd', '#1d1d1f', '#0071e3'] },
];

const defaultProjectForm = { title: '', category: 'web-design', description: '', image_url: '', image_file: null, project_url: '', code: '', tags: '', show_in_cv: true, cv_title: '', role: '', role_notes: '', cv_summary: '', cv_bullets: '', cv_ai: null };
const defaultProfileForm = { name: '', bio: '', avatar_url: '', avatar_file: null };
const defaultExperienceForm = { title: '', company: '', category: '', start_date: '', end_date: '', description: '', current: false, show_in_cv: true, cv_bullets: '', cv_ai: null };
const defaultSkillForm = { name: '', level: 80, category: 'frontend', icon: '*', order: 0, show_in_cv: true };
const defaultEducationForm = { institution: '', degree: '', field: '', start_date: '', end_date: '', current: false, gpa: '', description: '', show_in_cv: true };
const defaultCertificationForm = { name: '', issuer: '', issue_date: '', credential_url: '', show_in_cv: true };
const defaultCvForm = { full_name: '', headline: '', target_role: '', summary: '', email: '', phone: '', location: '', linkedin: '', github: '', website: '', languages: [], cv_language: 'en', education_first: true, hide_phone_public: false };

/** Textarea (one bullet per line) -> JSON array for the cv_bullets column. */
const linesToBullets = (text) =>
  String(text || '')
    .split('\n')
    .map((line) => line.replace(/^\s*[-*•]\s+/, '').trim())
    .filter(Boolean);

/** AI-written CV text for one project / experience, editable before saving. */
const CvTextFields = ({ withSummary, summary, bullets, onChange, onGenerate, generating, canGenerate, state }) => (
  <div className="space-y-2 rounded-lg border border-slate-700 p-3">
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
        <FiFileText className="h-3.5 w-3.5" aria-hidden="true" /> CV text
      </span>
      <button type="button" onClick={onGenerate} disabled={generating || !canGenerate} className="btn-outline px-3 py-1 text-xs disabled:opacity-50">
        <FiCpu className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} /> {generating ? 'Writing...' : 'Write with AI'}
      </button>
    </div>
    {withSummary && (
      <input type="text" value={summary} onChange={(event) => onChange({ cv_summary: event.target.value })} placeholder="One-line summary of what the project does" className="input-base" aria-label="CV summary" />
    )}
    <textarea rows="4" value={bullets} onChange={(event) => onChange({ cv_bullets: event.target.value })} placeholder="CV bullet points, one per line. Empty = the CV uses the description above." className="input-base resize-y text-sm" aria-label="CV bullet points" />
    {state === 'edited' && <p className="text-[11px] text-slate-500">Edited by hand: &quot;Write CV text with AI&quot; in the CV tab will not overwrite it. The button above still can.</p>}
  </div>
);

/** Turns null into '' so controlled inputs never switch to uncontrolled. */
const emptyToBlank = (row) => Object.fromEntries(Object.entries(row || {}).map(([key, value]) => [key, value === null ? '' : value]));

/** Turns '' into null so optional date / text columns are stored as empty. */
const emptyToNull = (values) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value === '' ? null : value]));

const formatPeriod = (row) => `${row.start_date || '?'} – ${row.current || !row.end_date ? 'Present' : row.end_date}`;

const isGithubRepoUrl = (value) => /^https?:\/\/(www\.)?github\.com\/[\w.-]+\/[\w.-]+/i.test(String(value || '').trim());

const validateImage = (file) => {
  if (!file) return null;
  if (!file.type.startsWith('image/')) return 'Please choose an image file.';
  if (file.size > MAX_IMAGE_BYTES) return 'Image is larger than 5 MB.';
  return null;
};

const CategoryInput = ({ value, onChange, options = [], placeholder = 'Type a new category and press Enter' }) => {
  const [inputValue, setInputValue] = useState('');
  const [mode, setMode] = useState('select');
  const categories = splitCategories(value);
  const availableOptions = options.filter((opt) => !categories.includes(opt));

  const addCategory = (rawCat) => {
    const newCat = rawCat.trim();
    if (newCat && !categories.includes(newCat)) onChange([...categories, newCat].join(', '));
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addCategory(inputValue);
      setInputValue('');
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <span key={cat} className="flex items-center gap-1 rounded-full border border-slate-700 bg-slate-800 py-1 pl-3 pr-1 text-xs text-white">
              {cat}
              <button type="button" onClick={() => onChange(categories.filter((item) => item !== cat).join(', '))} className="rounded-full p-1 text-slate-400 hover:text-red-400" aria-label={`Remove ${cat}`}>
                <FiX className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        {mode === 'select' ? (
          <select
            value=""
            onChange={(event) => {
              if (event.target.value) addCategory(event.target.value);
            }}
            className="input-base flex-1"
            aria-label="Category"
          >
            <option value="" disabled>
              {availableOptions.length ? 'Select existing category...' : 'No existing categories yet'}
            </option>
            {availableOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            autoFocus
            value={inputValue}
            onChange={(event) => setInputValue(event.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={() => {
              addCategory(inputValue);
              setInputValue('');
            }}
            placeholder={placeholder}
            className="input-base flex-1"
            aria-label="New category"
          />
        )}
        <button
          type="button"
          onClick={() => {
            setMode((current) => (current === 'select' ? 'new' : 'select'));
            setInputValue('');
          }}
          className="btn-outline whitespace-nowrap px-3 text-xs"
        >
          {mode === 'select' ? '+ New' : 'Existing'}
        </button>
      </div>
    </div>
  );
};

const ImagePicker = ({ label, icon: Icon, file, currentUrl, onChange, round = false }) => {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const shown = preview || currentUrl;

  return (
    <div className="space-y-2">
      <span className="text-xs text-slate-400">{label}</span>
      <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-700 bg-slate-900/50 p-3 text-sm text-slate-400 transition-colors hover:border-slate-500 hover:bg-slate-900">
        {shown ? (
          <img src={shown} alt="" className={`h-12 w-12 shrink-0 border border-slate-700 object-cover ${round ? 'rounded-full' : 'rounded-md'}`} />
        ) : (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-slate-700">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <span className="min-w-0 flex-1 truncate">{file ? file.name : shown ? 'Click to replace image' : 'Click to upload image (max 5 MB)'}</span>
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            const picked = event.target.files?.[0] || null;
            event.target.value = '';
            if (!picked) return;
            const error = validateImage(picked);
            if (error) {
              toast.error(error);
              return;
            }
            onChange(picked);
          }}
        />
      </label>
      {file && (
        <button type="button" onClick={() => onChange(null)} className="text-xs text-slate-400 underline-offset-2 hover:text-white hover:underline">
          Remove selected file
        </button>
      )}
    </div>
  );
};

const FormActions = ({ editing, loading, onCancel, saveLabel }) => (
  <div className="flex gap-2 pt-2">
    {editing && (
      <button type="button" onClick={onCancel} className="btn-outline flex-1">
        <FiX className="h-4 w-4" /> Cancel
      </button>
    )}
    <button type="submit" disabled={loading} className="btn-primary flex-1 disabled:opacity-60">
      <FiSave className="h-4 w-4" /> {loading ? 'Saving...' : saveLabel || (editing ? 'Update' : 'Save')}
    </button>
  </div>
);

const RowActions = ({ onEdit, onDelete, label }) => (
  <div className="flex gap-2">
    <button type="button" onClick={onEdit} className="rounded-md border border-slate-700 p-2 text-slate-300 transition-colors hover:bg-slate-800 active:scale-95" aria-label={`Edit ${label}`}>
      <FiEdit className="h-4 w-4" />
    </button>
    <button type="button" onClick={onDelete} className="rounded-md border border-red-900/60 p-2 text-red-400 transition-colors hover:bg-red-950/40 active:scale-95" aria-label={`Delete ${label}`}>
      <FiTrash2 className="h-4 w-4" />
    </button>
  </div>
);

const ShowInCvCheckbox = ({ checked, onChange }) => (
  <label className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300">
    <input type="checkbox" checked={checked !== false} onChange={(event) => onChange(event.target.checked)} />
    <FiFileText className="h-4 w-4 text-slate-400" aria-hidden="true" />
    Show in CV
  </label>
);

/** One-click "in CV" switch in the list tables. */
const CvToggle = ({ checked, onToggle, label }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-pressed={checked}
    aria-label={`${checked ? 'Remove' : 'Add'} "${label}" ${checked ? 'from' : 'to'} the CV`}
    className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors active:scale-95 ${
      checked ? 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25' : 'border border-slate-700 text-slate-500 hover:text-slate-300'
    }`}
  >
    {checked ? 'In CV' : 'Hidden'}
  </button>
);

const LanguagesEditor = ({ value, onChange }) => {
  const rows = Array.isArray(value) ? value : [];
  const update = (index, patch) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  return (
    <div className="space-y-2">
      <span className="text-xs text-slate-400">Languages</span>
      {rows.map((row, index) => (
        <div key={index} className="flex gap-2">
          <input type="text" value={row.name || ''} onChange={(event) => update(index, { name: event.target.value })} placeholder="Language (e.g. English)" className="input-base flex-1" aria-label={`Language ${index + 1}`} />
          <input type="text" value={row.level || ''} onChange={(event) => update(index, { level: event.target.value })} placeholder="Level (e.g. Professional)" className="input-base flex-1" aria-label={`Language ${index + 1} level`} />
          <button type="button" onClick={() => onChange(rows.filter((_, i) => i !== index))} className="rounded-md border border-red-900/60 px-3 text-red-400 hover:bg-red-950/40" aria-label={`Remove language ${index + 1}`}>
            <FiX className="h-4 w-4" />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...rows, { name: '', level: '' }])} className="btn-outline w-full text-xs">
        <FiPlus className="h-4 w-4" /> Add language
      </button>
    </div>
  );
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { activeTheme, setActiveTheme } = useAppTheme();
  const { user, session, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState('projects');
  const [projects, setProjects] = useState([]);
  const [experiences, setExperiences] = useState([]);
  const [skills, setSkills] = useState([]);
  const [education, setEducation] = useState([]);
  const [certifications, setCertifications] = useState([]);
  const [educationForm, setEducationForm] = useState(defaultEducationForm);
  const [certificationForm, setCertificationForm] = useState(defaultCertificationForm);
  const [cvForm, setCvForm] = useState(defaultCvForm);
  const [cvAiBusy, setCvAiBusy] = useState(null); // 'project' | 'experience' | 'summary' | 'all'
  const [bulkProgress, setBulkProgress] = useState(null);
  const [forceRewrite, setForceRewrite] = useState(false);
  const [cvVariants, setCvVariants] = useState([]);
  const [bulkVariantSlug, setBulkVariantSlug] = useState('');
  const [listLoading, setListLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [projectForm, setProjectForm] = useState(defaultProjectForm);
  const [experienceForm, setExperienceForm] = useState(defaultExperienceForm);
  const [skillForm, setSkillForm] = useState(defaultSkillForm);
  const [profileForm, setProfileForm] = useState(defaultProfileForm);
  const [generating, setGenerating] = useState(false);
  const [dbTheme, setDbTheme] = useState(activeTheme || 'default');
  const [previewTheme, setPreviewTheme] = useState(activeTheme || 'default');
  const savedThemeRef = useRef(activeTheme || 'default');
  const formRef = useRef(null);

  const projectCategoryOptions = useMemo(() => [...new Set(projects.flatMap((item) => splitCategories(item.category)))].sort(), [projects]);
  const experienceCategoryOptions = useMemo(() => [...new Set(experiences.flatMap((item) => splitCategories(item.category)))].sort(), [experiences]);

  // Leaving the dashboard with an unsaved theme preview restores the saved theme.
  useEffect(() => () => setActiveTheme(savedThemeRef.current), [setActiveTheme]);

  const fetchData = useCallback(async (tab) => {
    setListLoading(true);
    try {
      if (tab === 'projects') {
        const { data, error } = await supabase.from('projects').select('*').order('created_at', { ascending: false });
        if (error) throw error;
        setProjects(data || []);
      } else if (tab === 'experiences') {
        const { data, error } = await supabase.from('experiences').select('*').order('start_date', { ascending: false });
        if (error) throw error;
        setExperiences(data || []);
      } else if (tab === 'skills') {
        const { data, error } = await supabase.from('skills').select('*').order('order', { ascending: true });
        if (error) throw error;
        setSkills(data || []);
      } else if (tab === 'education') {
        const { data, error } = await supabase.from('education').select('*').order('start_date', { ascending: false, nullsFirst: false });
        if (error) throw error;
        setEducation(data || []);
      } else if (tab === 'certifications') {
        const { data, error } = await supabase.from('certifications').select('*').order('issue_date', { ascending: false, nullsFirst: false });
        if (error) throw error;
        setCertifications(data || []);
      } else if (tab === 'cv') {
        const [data, variants] = await Promise.all([getCvProfileForAdmin(), getCvVariants().catch(() => [])]);
        setCvForm({ ...defaultCvForm, ...emptyToBlank(data), education_first: data?.education_first !== false, hide_phone_public: Boolean(data?.hide_phone_public), languages: Array.isArray(data?.languages) ? data.languages : [] });
        setCvVariants(variants);
      } else if (tab === 'settings') {
        const theme = await getActiveTheme();
        savedThemeRef.current = theme;
        setDbTheme(theme);
        setPreviewTheme(theme);
      }
    } catch (error) {
      toast.error(error.message || 'Error fetching data');
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData(activeTab);
  }, [activeTab, fetchData]);

  useEffect(() => {
    if (!user) return;
    ensureProfileExists(user)
      .then(() => getProfile(user.id))
      .then((profile) => {
        if (profile) setProfileForm({ ...defaultProfileForm, ...profile, avatar_file: null });
      })
      .catch(() => {});
  }, [user]);

  const switchTab = (tab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    setEditingItem(null);
  };

  const startEditing = (id, apply) => {
    apply();
    setEditingItem(id);
    // On mobile the form is above the list: bring it into view.
    window.requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const handleGenerateDescription = async () => {
    if (!isGithubRepoUrl(projectForm.code)) {
      toast.error('Enter a GitHub repository URL first (https://github.com/owner/repo).');
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/generate-description`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ github_url: projectForm.code.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.description) throw new Error(data.error || `Request failed (${res.status})`);

      setProjectForm((prev) => ({ ...prev, description: data.description }));
      toast.success('AI description generated');
    } catch (error) {
      toast.error(error.message === 'Failed to fetch' ? 'Cannot reach the AI server' : error.message);
    } finally {
      setGenerating(false);
    }
  };

  /* ---------- CV text with AI ---------- */

  const runCvAi = async (kind, buildRequest, apply) => {
    if (cvAiBusy) return;
    setCvAiBusy(kind);
    try {
      const context = await getCandidateContext();
      const request = await buildRequest(context);
      const result = await generateCvText(request, session?.access_token);
      apply(result, request);
      toast.success('CV text written. Review it, then save.');
    } catch (error) {
      toast.error(error.message || 'AI request failed');
    } finally {
      setCvAiBusy(null);
    }
  };

  const generateProjectCvText = () =>
    runCvAi(
      'project',
      (context) => projectRequest({ ...projectForm, tags: parseTags(projectForm.tags) }, context),
      (result, request) => setProjectForm((prev) => ({ ...prev, cv_summary: result.summary, cv_bullets: result.bullets.join('\n'), cv_ai: aiRecord(request, result) }))
    );

  const generateExperienceCvText = () =>
    runCvAi(
      'experience',
      (context) => experienceRequest(experienceForm, context),
      (result, request) => setExperienceForm((prev) => ({ ...prev, cv_bullets: result.bullets.join('\n'), cv_ai: aiRecord(request, result) }))
    );

  // Uses what is typed in the CV tab right now, even before it is saved.
  const generateProfileSummary = () =>
    runCvAi(
      'summary',
      (context) =>
        profileSummaryRequest(context, {
          cv_language: cvForm.cv_language,
          candidate: { headline: cvForm.headline, target_role: cvForm.target_role, summary: cvForm.summary, location: cvForm.location },
        }),
      (result) => setCvForm((prev) => ({ ...prev, summary: result.summary }))
    );

  const handleGenerateAll = async () => {
    if (cvAiBusy) return;
    setCvAiBusy('all');
    setBulkProgress({ done: 0, total: 0, current: null });
    try {
      const variant = cvVariants.find((item) => item.slug === bulkVariantSlug) || null;
      const { total, failed, skipped } = await generateAllCvText({ accessToken: session?.access_token, variant, force: forceRewrite, onProgress: setBulkProgress });
      const notes = [
        skipped.edited.length && `${skipped.edited.length} edited by hand (kept)`,
        skipped.unchanged && `${skipped.unchanged} unchanged`,
        skipped.legacy && `${skipped.legacy} with older CV text (tick "Rewrite" to redo)`,
      ]
        .filter(Boolean)
        .join(', ');
      if (total === 0) toast.success(`Nothing to write.${notes ? ` Skipped: ${notes}.` : ''}`, { duration: 7000 });
      else if (failed.length === 0) toast.success(`CV text written for ${total} item${total === 1 ? '' : 's'}.${notes ? ` Skipped: ${notes}.` : ''}`, { duration: 7000 });
      else toast.error(`${total - failed.length} of ${total} done. Failed: ${failed.map((item) => item.label).join(', ')} (${failed[0].message})`, { duration: 8000 });
    } catch (error) {
      toast.error(error.message || 'Failed to generate CV text');
    } finally {
      setCvAiBusy(null);
      setBulkProgress(null);
    }
  };

  const handleProjectSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      let finalImageUrl = projectForm.image_url;
      if (projectForm.image_file) {
        toast.loading('Uploading project image...', { id: 'upload' });
        finalImageUrl = await uploadImage(projectForm.image_file, 'projects');
        toast.success('Image uploaded', { id: 'upload' });
      }

      const projectData = {
        title: projectForm.title.trim(),
        category: projectForm.category,
        description: projectForm.description.trim(),
        image_url: finalImageUrl || null,
        project_url: projectForm.project_url?.trim() || null,
        code: projectForm.code?.trim() || null,
        tags: JSON.stringify(parseTags(projectForm.tags)),
        show_in_cv: projectForm.show_in_cv !== false,
        cv_title: projectForm.cv_title?.trim() || null,
        role: projectForm.role?.trim() || null,
        role_notes: projectForm.role_notes?.trim() || null,
        cv_summary: projectForm.cv_summary?.trim() || null,
        cv_bullets: linesToBullets(projectForm.cv_bullets),
        cv_ai: projectForm.cv_ai || null,
      };

      if (editingItem) {
        const { error } = await supabase.from('projects').update(projectData).eq('id', editingItem);
        if (error) throw error;
        toast.success('Project updated');
      } else {
        const { error } = await supabase.from('projects').insert([{ ...projectData, created_at: new Date().toISOString() }]);
        if (error) throw error;
        toast.success('Project added');
      }

      setProjectForm(defaultProjectForm);
      setEditingItem(null);
      fetchData('projects');
    } catch (error) {
      toast.error(error.message || 'Failed to save project', { id: 'upload' });
    } finally {
      setSaving(false);
    }
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    if (saving || !user) return;
    setSaving(true);
    try {
      let finalAvatarUrl = profileForm.avatar_url;
      if (profileForm.avatar_file) {
        toast.loading('Uploading avatar...', { id: 'upload' });
        finalAvatarUrl = await uploadImage(profileForm.avatar_file, 'avatars');
        toast.success('Avatar uploaded', { id: 'upload' });
      }
      await updateProfile(user.id, { name: profileForm.name.trim(), bio: profileForm.bio, avatar_url: finalAvatarUrl });
      setProfileForm((prev) => ({ ...prev, avatar_url: finalAvatarUrl, avatar_file: null }));
      toast.success('Profile updated');
    } catch (error) {
      toast.error(error.message || 'Failed to update profile', { id: 'upload' });
    } finally {
      setSaving(false);
    }
  };

  const handleExperienceSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!experienceForm.current && experienceForm.end_date && experienceForm.end_date < experienceForm.start_date) {
      toast.error('End date cannot be before the start date.');
      return;
    }
    setSaving(true);
    try {
      const { id, created_at: createdAt, ...rest } = experienceForm;
      const payload = { ...rest, end_date: experienceForm.current ? null : experienceForm.end_date || null, cv_bullets: linesToBullets(experienceForm.cv_bullets) };

      const { error } = editingItem ? await supabase.from('experiences').update(payload).eq('id', editingItem) : await supabase.from('experiences').insert([payload]);
      if (error) throw error;
      toast.success(editingItem ? 'Experience updated' : 'Experience added');
      setExperienceForm(defaultExperienceForm);
      setEditingItem(null);
      fetchData('experiences');
    } catch (error) {
      toast.error(error.message || 'Failed to save experience');
    } finally {
      setSaving(false);
    }
  };

  const handleSkillSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const { id, created_at: createdAt, ...payload } = skillForm;
      const { error } = editingItem ? await supabase.from('skills').update(payload).eq('id', editingItem) : await supabase.from('skills').insert([payload]);
      if (error) throw error;
      toast.success(editingItem ? 'Skill updated' : 'Skill added');
      setSkillForm(defaultSkillForm);
      setEditingItem(null);
      fetchData('skills');
    } catch (error) {
      toast.error(error.message || 'Failed to save skill');
    } finally {
      setSaving(false);
    }
  };

  const handleEducationSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!educationForm.current && educationForm.start_date && educationForm.end_date && educationForm.end_date < educationForm.start_date) {
      toast.error('End date cannot be before the start date.');
      return;
    }
    setSaving(true);
    try {
      const { id, created_at: createdAt, ...rest } = educationForm;
      const payload = emptyToNull({ ...rest, end_date: educationForm.current ? '' : educationForm.end_date });
      const { error } = editingItem ? await supabase.from('education').update(payload).eq('id', editingItem) : await supabase.from('education').insert([payload]);
      if (error) throw error;
      toast.success(editingItem ? 'Education updated' : 'Education added');
      setEducationForm(defaultEducationForm);
      setEditingItem(null);
      fetchData('education');
    } catch (error) {
      toast.error(error.message || 'Failed to save education');
    } finally {
      setSaving(false);
    }
  };

  const handleCertificationSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const { id, created_at: createdAt, ...rest } = certificationForm;
      const payload = emptyToNull(rest);
      const { error } = editingItem ? await supabase.from('certifications').update(payload).eq('id', editingItem) : await supabase.from('certifications').insert([payload]);
      if (error) throw error;
      toast.success(editingItem ? 'Certification updated' : 'Certification added');
      setCertificationForm(defaultCertificationForm);
      setEditingItem(null);
      fetchData('certifications');
    } catch (error) {
      toast.error(error.message || 'Failed to save certification');
    } finally {
      setSaving(false);
    }
  };

  const handleCvSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const { id, updated_at: updatedAt, languages, ...rest } = cvForm;
      const cleanLanguages = (languages || []).map((row) => ({ name: (row.name || '').trim(), level: (row.level || '').trim() })).filter((row) => row.name);
      const trimmed = Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]));
      await saveCvProfile({ ...emptyToNull(trimmed), cv_language: cvForm.cv_language || 'en', languages: cleanLanguages });
      setCvForm((prev) => ({ ...prev, languages: cleanLanguages }));
      toast.success('CV details saved');
    } catch (error) {
      toast.error(error.message || 'Failed to save CV details');
    } finally {
      setSaving(false);
    }
  };

  const LIST_SETTERS = { projects: setProjects, experiences: setExperiences, skills: setSkills, education: setEducation, certifications: setCertifications };

  /** Optimistic "show in CV" toggle straight from the list. */
  const toggleShowInCv = async (table, row) => {
    const next = row.show_in_cv === false;
    const setRows = LIST_SETTERS[table];
    setRows((rows) => rows.map((item) => (item.id === row.id ? { ...item, show_in_cv: next } : item)));
    const { error } = await supabase.from(table).update({ show_in_cv: next }).eq('id', row.id);
    if (error) {
      setRows((rows) => rows.map((item) => (item.id === row.id ? { ...item, show_in_cv: !next } : item)));
      toast.error(error.message || 'Could not update the CV setting');
    }
  };

  const handleThemeSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await updateTheme(previewTheme);
      const newTheme = await getActiveTheme();
      savedThemeRef.current = newTheme;
      setActiveTheme(newTheme);
      setDbTheme(newTheme);
      setPreviewTheme(newTheme);
      toast.success('Theme updated');
    } catch (error) {
      toast.error(error.message || 'Failed to update theme');
    } finally {
      setSaving(false);
    }
  };

  const previewThemeChoice = (theme) => {
    setPreviewTheme(theme);
    setActiveTheme(theme);
  };

  const handleDelete = async (table, id, label) => {
    if (!window.confirm(`Delete "${label}"? This cannot be undone.`)) return;
    try {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      toast.success('Item deleted');
      if (editingItem === id) setEditingItem(null);
      fetchData(table);
    } catch (error) {
      toast.error(error.message || 'Delete failed');
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  const resetCurrentForm = () => {
    setEditingItem(null);
    if (activeTab === 'projects') setProjectForm(defaultProjectForm);
    if (activeTab === 'experiences') setExperienceForm(defaultExperienceForm);
    if (activeTab === 'skills') setSkillForm(defaultSkillForm);
    if (activeTab === 'education') setEducationForm(defaultEducationForm);
    if (activeTab === 'certifications') setCertificationForm(defaultCertificationForm);
  };

  const tabMeta = TABS.find((tab) => tab.id === activeTab);
  const isListTab = LIST_TABS.includes(activeTab);
  const count = { projects: projects.length, experiences: experiences.length, skills: skills.length, education: education.length, certifications: certifications.length }[activeTab] || 0;
  const formTitle = isListTab ? `${editingItem ? 'Edit' : 'Add'} ${tabMeta.singular}` : tabMeta.label;

  return (
    <div className={`min-h-screen pb-10 pt-6 md:pt-10${activeTheme === 'material_ui' ? ' material-admin' : ''}`}>
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link to="/" className="link-muted mb-2 inline-flex items-center gap-1.5 text-sm">
              <FiArrowLeft className="h-4 w-4" /> View site
            </Link>
            <h1 className="text-3xl font-semibold text-white">Admin Dashboard</h1>
            <p className="text-sm text-slate-400">Manage portfolio content{user?.email ? ` · ${user.email}` : ''}</p>
          </div>
          <button type="button" onClick={handleLogout} className="btn-outline text-red-400 hover:border-red-400 hover:text-red-300">
            <FiLogOut className="h-4 w-4" /> Logout
          </button>
        </div>

        <div className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Sections">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => switchTab(tab.id)}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors active:scale-[0.97] ${
                activeTab === tab.id ? 'bg-white text-slate-950' : 'border border-slate-700 text-slate-300 hover:bg-slate-900'
              }`}
            >
              {tab.id === 'profile' && <FiUser className="h-4 w-4" />}
              {tab.id === 'cv' && <FiFileText className="h-4 w-4" />}
              {tab.label}
            </button>
          ))}
        </div>

        <div className={`grid gap-6 ${isListTab ? 'lg:grid-cols-3' : ''}`}>
          <section ref={formRef} className={`surface scroll-mt-6 p-5 md:p-6 ${isListTab ? 'lg:col-span-1' : 'mx-auto w-full max-w-2xl'}`}>
            <h2 className="mb-4 text-lg font-semibold capitalize text-white">{formTitle}</h2>

            {activeTab === 'projects' && (
              <form onSubmit={handleProjectSubmit} className="space-y-3">
                <input type="text" required value={projectForm.title} onChange={(event) => setProjectForm({ ...projectForm, title: event.target.value })} placeholder="Title" className="input-base" aria-label="Title" />
                <CategoryInput value={projectForm.category} onChange={(val) => setProjectForm((prev) => ({ ...prev, category: val }))} options={projectCategoryOptions} placeholder="e.g. web-design, press Enter" />
                <textarea required rows="4" value={projectForm.description} onChange={(event) => setProjectForm({ ...projectForm, description: event.target.value })} placeholder="Description" className="input-base resize-y" aria-label="Description" />
                <ImagePicker label="Project thumbnail" icon={FiImage} file={projectForm.image_file} currentUrl={projectForm.image_url} onChange={(file) => setProjectForm((prev) => ({ ...prev, image_file: file }))} />
                <input type="url" value={projectForm.project_url || ''} onChange={(event) => setProjectForm({ ...projectForm, project_url: event.target.value })} placeholder="Live project URL (https://...)" className="input-base" aria-label="Project URL" />
                <input type="url" value={projectForm.code || ''} onChange={(event) => setProjectForm({ ...projectForm, code: event.target.value })} placeholder="Repository URL (https://github.com/...)" className="input-base" aria-label="Repository URL" />
                <button type="button" onClick={handleGenerateDescription} disabled={generating || !isGithubRepoUrl(projectForm.code)} className="btn-outline w-full disabled:opacity-50" title={isGithubRepoUrl(projectForm.code) ? '' : 'Add a GitHub repository URL first'}>
                  <FiCpu className={`h-4 w-4 ${generating ? 'animate-spin' : ''}`} /> {generating ? 'Generating...' : 'Generate description with AI'}
                </button>
                <input type="text" value={projectForm.tags} onChange={(event) => setProjectForm({ ...projectForm, tags: event.target.value })} placeholder="Tags (comma separated)" className="input-base" aria-label="Tags" />
                <ShowInCvCheckbox checked={projectForm.show_in_cv} onChange={(value) => setProjectForm((prev) => ({ ...prev, show_in_cv: value }))} />
                {projectForm.show_in_cv !== false && (
                  <>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <label className="block text-xs text-slate-400">
                        Short CV title{' '}
                        <span className={(projectForm.cv_title || projectForm.title).trim().length > MAX_CV_TITLE_LENGTH ? 'text-amber-300' : ''}>
                          ({(projectForm.cv_title || projectForm.title).trim().length}/{MAX_CV_TITLE_LENGTH})
                        </span>
                        <input type="text" value={projectForm.cv_title || ''} onChange={(event) => setProjectForm({ ...projectForm, cv_title: event.target.value })} placeholder="Empty = project title" className="input-base mt-1" />
                      </label>
                      <label className="block text-xs text-slate-400">
                        Your role in the project
                        <input type="text" value={projectForm.role || ''} onChange={(event) => setProjectForm({ ...projectForm, role: event.target.value })} placeholder="e.g. Frontend Developer" className="input-base mt-1" />
                      </label>
                    </div>
                    {(projectForm.cv_title || projectForm.title).trim().length > MAX_CV_TITLE_LENGTH && <p className="text-[11px] text-amber-300">The title is long for a CV. Add a short CV title (max ~{MAX_CV_TITLE_LENGTH} characters).</p>}
                    <label className="block text-xs text-slate-400">
                      What did you do in this project? (helps the AI write accurate CV text)
                      <textarea rows="3" value={projectForm.role_notes || ''} onChange={(event) => setProjectForm({ ...projectForm, role_notes: event.target.value })} placeholder="e.g. Built the REST API and database schema, designed the dashboard UI" className="input-base mt-1 resize-y" />
                    </label>
                    <CvTextFields
                      withSummary
                      summary={projectForm.cv_summary || ''}
                      bullets={projectForm.cv_bullets || ''}
                      onChange={(patch) => setProjectForm((prev) => ({ ...prev, ...patch }))}
                      onGenerate={generateProjectCvText}
                      generating={cvAiBusy === 'project'}
                      state={cvTextState({ cv_bullets: linesToBullets(projectForm.cv_bullets), cv_summary: projectForm.cv_summary, cv_ai: projectForm.cv_ai })}
                      canGenerate={Boolean(projectForm.title.trim() || projectForm.description.trim())}
                    />
                  </>
                )}
                <FormActions editing={Boolean(editingItem)} loading={saving} onCancel={resetCurrentForm} />
              </form>
            )}

            {activeTab === 'experiences' && (
              <form onSubmit={handleExperienceSubmit} className="space-y-3">
                <input type="text" required value={experienceForm.title} onChange={(event) => setExperienceForm({ ...experienceForm, title: event.target.value })} placeholder="Title" className="input-base" aria-label="Title" />
                <input type="text" required value={experienceForm.company} onChange={(event) => setExperienceForm({ ...experienceForm, company: event.target.value })} placeholder="Company" className="input-base" aria-label="Company" />
                <CategoryInput value={experienceForm.category || ''} onChange={(val) => setExperienceForm((prev) => ({ ...prev, category: val }))} options={experienceCategoryOptions} placeholder="e.g. Frontend, press Enter" />
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-slate-400">
                    Start
                    <input type="date" required value={experienceForm.start_date || ''} onChange={(event) => setExperienceForm({ ...experienceForm, start_date: event.target.value })} className="input-base mt-1" />
                  </label>
                  <label className="text-xs text-slate-400">
                    End
                    <input type="date" value={experienceForm.end_date || ''} min={experienceForm.start_date || undefined} onChange={(event) => setExperienceForm({ ...experienceForm, end_date: event.target.value })} disabled={experienceForm.current} className="input-base mt-1 disabled:opacity-60" />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <input type="checkbox" checked={Boolean(experienceForm.current)} onChange={(event) => setExperienceForm({ ...experienceForm, current: event.target.checked, end_date: event.target.checked ? '' : experienceForm.end_date })} />
                  I currently work here
                </label>
                <textarea required rows="4" value={experienceForm.description} onChange={(event) => setExperienceForm({ ...experienceForm, description: event.target.value })} placeholder={'Description — one achievement per line becomes a bullet point in the CV'} className="input-base resize-y" aria-label="Description" />
                <ShowInCvCheckbox checked={experienceForm.show_in_cv} onChange={(value) => setExperienceForm((prev) => ({ ...prev, show_in_cv: value }))} />
                {experienceForm.show_in_cv !== false && (
                  <CvTextFields
                    bullets={experienceForm.cv_bullets || ''}
                    onChange={(patch) => setExperienceForm((prev) => ({ ...prev, ...patch }))}
                    onGenerate={generateExperienceCvText}
                    generating={cvAiBusy === 'experience'}
                    state={cvTextState({ cv_bullets: linesToBullets(experienceForm.cv_bullets), cv_ai: experienceForm.cv_ai })}
                    canGenerate={Boolean(experienceForm.title.trim() || experienceForm.description.trim())}
                  />
                )}
                <FormActions editing={Boolean(editingItem)} loading={saving} onCancel={resetCurrentForm} />
              </form>
            )}

            {activeTab === 'skills' && (
              <form onSubmit={handleSkillSubmit} className="space-y-3">
                <input type="text" required value={skillForm.name} onChange={(event) => setSkillForm({ ...skillForm, name: event.target.value })} placeholder="Skill name" className="input-base" aria-label="Skill name" />
                <label className="block text-xs text-slate-400">
                  Level: <span className="text-white">{skillForm.level}%</span>
                  <input type="range" min="0" max="100" value={skillForm.level} onChange={(event) => setSkillForm({ ...skillForm, level: Number(event.target.value) })} className="mt-2 w-full" />
                </label>
                <select value={skillForm.category} onChange={(event) => setSkillForm({ ...skillForm, category: event.target.value })} className="input-base" aria-label="Category">
                  <option value="frontend">Frontend</option>
                  <option value="backend">Backend</option>
                  <option value="design">Design</option>
                  <option value="tools">Tools</option>
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input type="text" value={skillForm.icon || ''} onChange={(event) => setSkillForm({ ...skillForm, icon: event.target.value })} placeholder="Icon" className="input-base" maxLength="2" aria-label="Icon" />
                  <input type="number" value={skillForm.order} onChange={(event) => setSkillForm({ ...skillForm, order: Number(event.target.value) })} placeholder="Display order" className="input-base" aria-label="Display order" />
                </div>
                <ShowInCvCheckbox checked={skillForm.show_in_cv} onChange={(value) => setSkillForm((prev) => ({ ...prev, show_in_cv: value }))} />
                <FormActions editing={Boolean(editingItem)} loading={saving} onCancel={resetCurrentForm} />
              </form>
            )}

            {activeTab === 'education' && (
              <form onSubmit={handleEducationSubmit} className="space-y-3">
                <input type="text" required value={educationForm.institution} onChange={(event) => setEducationForm({ ...educationForm, institution: event.target.value })} placeholder="School / university" className="input-base" aria-label="Institution" />
                <input type="text" value={educationForm.degree} onChange={(event) => setEducationForm({ ...educationForm, degree: event.target.value })} placeholder="Degree (e.g. Bachelor of Engineering, SMK)" className="input-base" aria-label="Degree" />
                <input type="text" value={educationForm.field} onChange={(event) => setEducationForm({ ...educationForm, field: event.target.value })} placeholder="Field of study (e.g. Informatics)" className="input-base" aria-label="Field of study" />
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-xs text-slate-400">
                    Start
                    <input type="date" value={educationForm.start_date || ''} onChange={(event) => setEducationForm({ ...educationForm, start_date: event.target.value })} className="input-base mt-1" />
                  </label>
                  <label className="text-xs text-slate-400">
                    End
                    <input type="date" value={educationForm.end_date || ''} min={educationForm.start_date || undefined} onChange={(event) => setEducationForm({ ...educationForm, end_date: event.target.value })} disabled={educationForm.current} className="input-base mt-1 disabled:opacity-60" />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <input type="checkbox" checked={Boolean(educationForm.current)} onChange={(event) => setEducationForm({ ...educationForm, current: event.target.checked, end_date: event.target.checked ? '' : educationForm.end_date })} />
                  I currently study here
                </label>
                <input type="text" value={educationForm.gpa} onChange={(event) => setEducationForm({ ...educationForm, gpa: event.target.value })} placeholder="GPA (optional, e.g. 3.75/4.00)" className="input-base" aria-label="GPA" />
                <textarea rows="3" value={educationForm.description} onChange={(event) => setEducationForm({ ...educationForm, description: event.target.value })} placeholder="Notes (optional) — achievements, thesis, organisations; one per line" className="input-base resize-y" aria-label="Notes" />
                <ShowInCvCheckbox checked={educationForm.show_in_cv} onChange={(value) => setEducationForm((prev) => ({ ...prev, show_in_cv: value }))} />
                <FormActions editing={Boolean(editingItem)} loading={saving} onCancel={resetCurrentForm} />
              </form>
            )}

            {activeTab === 'certifications' && (
              <form onSubmit={handleCertificationSubmit} className="space-y-3">
                <input type="text" required value={certificationForm.name} onChange={(event) => setCertificationForm({ ...certificationForm, name: event.target.value })} placeholder="Certificate name" className="input-base" aria-label="Certificate name" />
                <input type="text" value={certificationForm.issuer} onChange={(event) => setCertificationForm({ ...certificationForm, issuer: event.target.value })} placeholder="Issuer (e.g. Dicoding, Google)" className="input-base" aria-label="Issuer" />
                <label className="block text-xs text-slate-400">
                  Issue date
                  <input type="date" value={certificationForm.issue_date || ''} onChange={(event) => setCertificationForm({ ...certificationForm, issue_date: event.target.value })} className="input-base mt-1" />
                </label>
                <input type="url" value={certificationForm.credential_url} onChange={(event) => setCertificationForm({ ...certificationForm, credential_url: event.target.value })} placeholder="Credential URL (optional)" className="input-base" aria-label="Credential URL" />
                <ShowInCvCheckbox checked={certificationForm.show_in_cv} onChange={(value) => setCertificationForm((prev) => ({ ...prev, show_in_cv: value }))} />
                <FormActions editing={Boolean(editingItem)} loading={saving} onCancel={resetCurrentForm} />
              </form>
            )}

            {activeTab === 'cv' && (
              <>
                <form onSubmit={handleCvSubmit} className="space-y-4">
                  <p className="text-xs text-slate-400">
                    The CV is built automatically from your projects, experiences, skills, education and certifications. Use <span className="text-slate-200">Show in CV</span> on each item to choose what appears. Fill in the details below that only the CV needs.
                  </p>
                  <a href="/cv" target="_blank" rel="noreferrer" className="btn-outline w-full">
                    <FiExternalLink className="h-4 w-4" /> Preview &amp; download CV
                  </a>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input type="text" value={cvForm.full_name} onChange={(event) => setCvForm({ ...cvForm, full_name: event.target.value })} placeholder="Full name (defaults to profile name)" className="input-base sm:col-span-2" aria-label="Full name" />
                    <input type="text" value={cvForm.headline} onChange={(event) => setCvForm({ ...cvForm, headline: event.target.value })} placeholder="Headline (e.g. Frontend Developer)" className="input-base" aria-label="Headline" />
                    <input type="text" value={cvForm.target_role} onChange={(event) => setCvForm({ ...cvForm, target_role: event.target.value })} placeholder="Target role (job you are applying for)" className="input-base" aria-label="Target role" title="The AI focuses the CV text on this role" />
                    <input type="email" value={cvForm.email} onChange={(event) => setCvForm({ ...cvForm, email: event.target.value })} placeholder="Email" className="input-base" aria-label="Email" />
                    <input type="tel" value={cvForm.phone} onChange={(event) => setCvForm({ ...cvForm, phone: event.target.value })} placeholder="Phone (e.g. +62 812...)" className="input-base" aria-label="Phone" />
                    <input type="text" value={cvForm.location} onChange={(event) => setCvForm({ ...cvForm, location: event.target.value })} placeholder="City, Country" className="input-base" aria-label="Location" />
                    <input type="text" value={cvForm.website} onChange={(event) => setCvForm({ ...cvForm, website: event.target.value })} placeholder="Website / portfolio URL" className="input-base" aria-label="Website" />
                    <input type="text" value={cvForm.linkedin} onChange={(event) => setCvForm({ ...cvForm, linkedin: event.target.value })} placeholder="LinkedIn URL" className="input-base" aria-label="LinkedIn" />
                    <input type="text" value={cvForm.github} onChange={(event) => setCvForm({ ...cvForm, github: event.target.value })} placeholder="GitHub URL" className="input-base" aria-label="GitHub" />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-end justify-between gap-2">
                      <label htmlFor="cv-summary" className="text-xs text-slate-400">
                        Professional summary — 2–3 sentences. Empty = your profile bio.
                      </label>
                      <button type="button" onClick={generateProfileSummary} disabled={Boolean(cvAiBusy)} className="btn-outline shrink-0 px-3 py-1 text-xs disabled:opacity-50">
                        <FiCpu className={`h-3.5 w-3.5 ${cvAiBusy === 'summary' ? 'animate-spin' : ''}`} /> {cvAiBusy === 'summary' ? 'Writing...' : cvForm.summary.trim() ? 'Improve with AI' : 'Write with AI'}
                      </button>
                    </div>
                    <textarea id="cv-summary" rows="5" value={cvForm.summary} onChange={(event) => setCvForm({ ...cvForm, summary: event.target.value })} className="input-base resize-y" />
                  </div>
                  <LanguagesEditor value={cvForm.languages} onChange={(languages) => setCvForm((prev) => ({ ...prev, languages }))} />
                  <label className="block text-xs text-slate-400">
                    Section headings language
                    <select value={cvForm.cv_language} onChange={(event) => setCvForm({ ...cvForm, cv_language: event.target.value })} className="input-base mt-1">
                      <option value="en">English (Work Experience, Education...)</option>
                      <option value="id">Bahasa Indonesia (Pengalaman Kerja, Pendidikan...)</option>
                    </select>
                  </label>
                  <label className="flex items-start gap-2 text-sm text-slate-300">
                    <input type="checkbox" className="mt-1" checked={cvForm.education_first !== false} onChange={(event) => setCvForm({ ...cvForm, education_first: event.target.checked })} />
                    <span>
                      Education right after the summary
                      <span className="block text-xs text-slate-500">For students and fresh graduates: Summary → Education → Experience → Projects → Skills.</span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2 text-sm text-slate-300">
                    <input type="checkbox" className="mt-1" checked={Boolean(cvForm.hide_phone_public)} onChange={(event) => setCvForm({ ...cvForm, hide_phone_public: event.target.checked })} />
                    <span>
                      Hide my phone number on the public CV
                      <span className="block text-xs text-slate-500">The number is then stored only in an admin-only table. The preview below still includes it, so you can download a CV with your number.</span>
                    </span>
                  </label>
                  <FormActions editing={false} loading={saving} saveLabel="Save CV details" />

                  <div className="space-y-3 border-t border-slate-800 pt-4">
                    <div>
                      <h3 className="text-sm font-medium text-white">Write CV text for projects &amp; experiences</h3>
                      <p className="mt-1 text-xs text-slate-400">
                        The AI turns each project and experience shown in the CV into a short summary and bullet points, focused on the target role. Save the CV details above first so the AI uses them. You can edit every result in the Projects and Experiences tabs.
                      </p>
                    </div>
                    {cvVariants.length > 0 && (
                      <label className="block text-xs text-slate-400">
                        Write for
                        <select value={bulkVariantSlug} onChange={(event) => setBulkVariantSlug(event.target.value)} className="input-base mt-1" disabled={cvAiBusy === 'all'}>
                          <option value="">All items marked &quot;Show in CV&quot;</option>
                          {cvVariants.map((variant) => (
                            <option key={variant.id} value={variant.slug}>
                              Variant: {variant.name}
                              {variant.target_role ? ` (${variant.target_role})` : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className="flex items-start gap-2 text-sm text-slate-300">
                      <input type="checkbox" className="mt-1" checked={forceRewrite} onChange={(event) => setForceRewrite(event.target.checked)} disabled={cvAiBusy === 'all'} />
                      <span>
                        Rewrite items even if nothing changed
                        <span className="block text-xs text-slate-500">Items are skipped when their data has not changed since the last AI run. Text you edited by hand is never overwritten.</span>
                      </span>
                    </label>
                    <button type="button" onClick={handleGenerateAll} disabled={Boolean(cvAiBusy)} className="btn-primary w-full disabled:opacity-60">
                      <FiCpu className={`h-4 w-4 ${cvAiBusy === 'all' ? 'animate-spin' : ''}`} />
                      {cvAiBusy === 'all' && bulkProgress?.total ? `Writing ${Math.min(bulkProgress.done + 1, bulkProgress.total)} of ${bulkProgress.total}...` : cvAiBusy === 'all' ? 'Preparing...' : 'Write CV text with AI'}
                    </button>
                    {cvAiBusy === 'all' && bulkProgress?.current && <p className="truncate text-xs text-slate-400" aria-live="polite">Now: {bulkProgress.current}</p>}
                  </div>
                </form>
                <div className="mt-6 space-y-6">
                  <CvVariantsPanel accessToken={session?.access_token} variants={cvVariants} onChanged={() => getCvVariants().then(setCvVariants).catch(() => {})} />
                  <CvPreviewPanel variants={cvVariants} />
                </div>
              </>
            )}

            {activeTab === 'profile' && (
              <form onSubmit={handleProfileSubmit} className="space-y-3">
                <input type="text" required value={profileForm.name || ''} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} placeholder="Your name" className="input-base" aria-label="Name" />
                <label className="block text-xs text-slate-400">
                  Bio — the first line is shown as your role/headline, the rest as the description.
                  <textarea required rows="6" value={profileForm.bio || ''} onChange={(event) => setProfileForm({ ...profileForm, bio: event.target.value })} placeholder={'Creative Developer\nI design and build clean digital products...'} className="input-base mt-2 resize-y" />
                </label>
                <ImagePicker label="Profile picture" icon={FiUser} round file={profileForm.avatar_file} currentUrl={profileForm.avatar_url} onChange={(file) => setProfileForm((prev) => ({ ...prev, avatar_file: file }))} />
                <FormActions editing={false} loading={saving} saveLabel="Save profile" />
              </form>
            )}

            {activeTab === 'settings' && (
              <form onSubmit={handleThemeSubmit} className="space-y-4">
                <fieldset>
                  <legend className="mb-1 text-sm font-medium text-slate-300">Active UI theme</legend>
                  <p className="mb-4 text-xs text-slate-400">Selecting a theme previews it right away. Save to publish it for all visitors.</p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {THEME_OPTIONS.map((option) => {
                      const selected = previewTheme === option.id;
                      return (
                        <label
                          key={option.id}
                          className={`relative flex cursor-pointer flex-col gap-3 rounded-xl border p-4 transition-all hover:-translate-y-0.5 ${selected ? 'border-white bg-white/10' : 'border-slate-700 hover:border-slate-500'}`}
                        >
                          <input type="radio" name="theme" value={option.id} checked={selected} onChange={() => previewThemeChoice(option.id)} className="sr-only" />
                          <span className="flex gap-1.5" aria-hidden="true">
                            {option.swatches.map((color) => (
                              <span key={color} className="h-6 w-6 rounded-full border border-white/20" style={{ background: color }} />
                            ))}
                          </span>
                          <span>
                            <span className="flex items-center gap-2 font-medium text-white">
                              {option.name}
                              {dbTheme === option.id && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] uppercase tracking-wide text-emerald-400">Live</span>}
                            </span>
                            <span className="mt-1 block text-xs text-slate-400">{option.description}</span>
                          </span>
                          {selected && <FiCheck className="absolute right-3 top-3 h-4 w-4 text-white" />}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <div className="flex gap-2 pt-2">
                  {previewTheme !== dbTheme && (
                    <button type="button" onClick={() => previewThemeChoice(dbTheme)} className="btn-outline flex-1">
                      <FiX className="h-4 w-4" /> Discard
                    </button>
                  )}
                  <button type="submit" disabled={saving || previewTheme === dbTheme} className="btn-primary flex-1 disabled:opacity-60">
                    <FiSave className="h-4 w-4" /> {saving ? 'Saving...' : 'Save theme'}
                  </button>
                </div>
              </form>
            )}
          </section>

          {isListTab && (
            <section className="surface min-w-0 p-5 md:p-6 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">All {tabMeta.label.toLowerCase()}</h2>
                <p className="text-sm text-slate-400">{listLoading ? 'Loading...' : `${count} items`}</p>
              </div>

              {listLoading ? (
                <div className="space-y-2">
                  {[0, 1, 2, 3].map((index) => (
                    <div key={index} className="h-10 animate-pulse rounded-lg bg-slate-800" />
                  ))}
                </div>
              ) : count === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-700 p-6 text-center text-sm text-slate-400">Nothing here yet. Use the form to add the first {tabMeta.singular}.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        {activeTab === 'projects' && (
                          <>
                            <th className="px-2 py-3 font-medium">Title</th>
                            <th className="px-2 py-3 font-medium">Category</th>
                            <th className="px-2 py-3 font-medium">Date</th>
                          </>
                        )}
                        {activeTab === 'experiences' && (
                          <>
                            <th className="px-2 py-3 font-medium">Title</th>
                            <th className="px-2 py-3 font-medium">Company</th>
                            <th className="px-2 py-3 font-medium">Period</th>
                          </>
                        )}
                        {activeTab === 'skills' && (
                          <>
                            <th className="px-2 py-3 font-medium">Skill</th>
                            <th className="px-2 py-3 font-medium">Level</th>
                            <th className="px-2 py-3 font-medium">Category</th>
                          </>
                        )}
                        {activeTab === 'education' && (
                          <>
                            <th className="px-2 py-3 font-medium">Institution</th>
                            <th className="px-2 py-3 font-medium">Degree</th>
                            <th className="px-2 py-3 font-medium">Period</th>
                          </>
                        )}
                        {activeTab === 'certifications' && (
                          <>
                            <th className="px-2 py-3 font-medium">Certificate</th>
                            <th className="px-2 py-3 font-medium">Issuer</th>
                            <th className="px-2 py-3 font-medium">Date</th>
                          </>
                        )}
                        <th className="px-2 py-3 font-medium">CV</th>
                        <th className="px-2 py-3 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeTab === 'projects' &&
                        projects.map((project) => (
                          <tr key={project.id} className={`border-b border-slate-800/70 ${editingItem === project.id ? 'bg-white/5' : ''}`}>
                            <td className="px-2 py-3 text-white">{project.title}</td>
                            <td className="px-2 py-3 text-slate-300">{project.category}</td>
                            <td className="whitespace-nowrap px-2 py-3 text-slate-400">{project.created_at ? new Date(project.created_at).toLocaleDateString() : '-'}</td>
                            <td className="px-2 py-3">
                              <CvToggle checked={project.show_in_cv !== false} label={project.title} onToggle={() => toggleShowInCv('projects', project)} />
                            </td>
                            <td className="px-2 py-3">
                              <RowActions
                                label={project.title}
                                onEdit={() =>
                                  startEditing(project.id, () =>
                                    setProjectForm({
                                      ...defaultProjectForm,
                                      ...project,
                                      project_url: project.project_url || '',
                                      code: project.code || '',
                                      image_url: project.image_url || '',
                                      image_file: null,
                                      tags: parseTags(project.tags).join(', '),
                                      cv_title: project.cv_title || '',
                                      role: project.role || '',
                                      role_notes: project.role_notes || '',
                                      cv_summary: project.cv_summary || '',
                                      cv_bullets: toBulletList(project.cv_bullets).join('\n'),
                                    })
                                  )
                                }
                                onDelete={() => handleDelete('projects', project.id, project.title)}
                              />
                            </td>
                          </tr>
                        ))}

                      {activeTab === 'experiences' &&
                        experiences.map((exp) => (
                          <tr key={exp.id} className={`border-b border-slate-800/70 ${editingItem === exp.id ? 'bg-white/5' : ''}`}>
                            <td className="px-2 py-3 text-white">{exp.title}</td>
                            <td className="px-2 py-3 text-slate-300">{exp.company}</td>
                            <td className="whitespace-nowrap px-2 py-3 text-slate-400">
                              {formatPeriod(exp)}
                            </td>
                            <td className="px-2 py-3">
                              <CvToggle checked={exp.show_in_cv !== false} label={exp.title} onToggle={() => toggleShowInCv('experiences', exp)} />
                            </td>
                            <td className="px-2 py-3">
                              <RowActions
                                label={exp.title}
                                onEdit={() => startEditing(exp.id, () => setExperienceForm({ ...defaultExperienceForm, ...exp, end_date: exp.end_date || '', category: exp.category || '', cv_bullets: toBulletList(exp.cv_bullets).join('\n') }))}
                                onDelete={() => handleDelete('experiences', exp.id, exp.title)}
                              />
                            </td>
                          </tr>
                        ))}

                      {activeTab === 'skills' &&
                        skills.map((skill) => (
                          <tr key={skill.id} className={`border-b border-slate-800/70 ${editingItem === skill.id ? 'bg-white/5' : ''}`}>
                            <td className="px-2 py-3 text-white">
                              <span className="mr-2">{skill.icon}</span>
                              {skill.name}
                            </td>
                            <td className="px-2 py-3 text-slate-300">{skill.level}%</td>
                            <td className="px-2 py-3 capitalize text-slate-400">{skill.category}</td>
                            <td className="px-2 py-3">
                              <CvToggle checked={skill.show_in_cv !== false} label={skill.name} onToggle={() => toggleShowInCv('skills', skill)} />
                            </td>
                            <td className="px-2 py-3">
                              <RowActions label={skill.name} onEdit={() => startEditing(skill.id, () => setSkillForm({ ...defaultSkillForm, ...skill }))} onDelete={() => handleDelete('skills', skill.id, skill.name)} />
                            </td>
                          </tr>
                        ))}

                      {activeTab === 'education' &&
                        education.map((edu) => (
                          <tr key={edu.id} className={`border-b border-slate-800/70 ${editingItem === edu.id ? 'bg-white/5' : ''}`}>
                            <td className="px-2 py-3 text-white">{edu.institution}</td>
                            <td className="px-2 py-3 text-slate-300">{[edu.degree, edu.field].filter(Boolean).join(', ') || '-'}</td>
                            <td className="whitespace-nowrap px-2 py-3 text-slate-400">{formatPeriod(edu)}</td>
                            <td className="px-2 py-3">
                              <CvToggle checked={edu.show_in_cv !== false} label={edu.institution} onToggle={() => toggleShowInCv('education', edu)} />
                            </td>
                            <td className="px-2 py-3">
                              <RowActions
                                label={edu.institution}
                                onEdit={() => startEditing(edu.id, () => setEducationForm({ ...defaultEducationForm, ...emptyToBlank(edu) }))}
                                onDelete={() => handleDelete('education', edu.id, edu.institution)}
                              />
                            </td>
                          </tr>
                        ))}

                      {activeTab === 'certifications' &&
                        certifications.map((cert) => (
                          <tr key={cert.id} className={`border-b border-slate-800/70 ${editingItem === cert.id ? 'bg-white/5' : ''}`}>
                            <td className="px-2 py-3 text-white">{cert.name}</td>
                            <td className="px-2 py-3 text-slate-300">{cert.issuer || '-'}</td>
                            <td className="whitespace-nowrap px-2 py-3 text-slate-400">{cert.issue_date || '-'}</td>
                            <td className="px-2 py-3">
                              <CvToggle checked={cert.show_in_cv !== false} label={cert.name} onToggle={() => toggleShowInCv('certifications', cert)} />
                            </td>
                            <td className="px-2 py-3">
                              <RowActions
                                label={cert.name}
                                onEdit={() => startEditing(cert.id, () => setCertificationForm({ ...defaultCertificationForm, ...emptyToBlank(cert) }))}
                                onDelete={() => handleDelete('certifications', cert.id, cert.name)}
                              />
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
