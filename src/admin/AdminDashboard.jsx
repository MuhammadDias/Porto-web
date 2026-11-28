import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiArrowLeft, FiCheck, FiCpu, FiEdit, FiImage, FiLogOut, FiSave, FiTrash2, FiUser, FiX } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { supabase } from '../supabase/client';
import { ensureProfileExists, uploadImage } from '../supabase/api';
import { getProfile, updateProfile } from '../supabase/profileApi';
import { getActiveTheme, updateTheme } from '../supabase/settingsApi';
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
  { id: 'profile', label: 'Profile', singular: 'profile' },
  { id: 'settings', label: 'Settings', singular: 'settings' },
];
const LIST_TABS = ['projects', 'experiences', 'skills'];

const THEME_OPTIONS = [
  { id: 'default', name: 'Classic', description: 'Monochrome editorial layout with orange accents.', swatches: ['#020202', '#ffffff', '#ff9a3c'] },
  { id: 'spotify_ui', name: 'Spotify', description: 'Dark music-app style with sidebar navigation.', swatches: ['#121212', '#242424', '#1db954'] },
  { id: 'material_ui', name: 'Material 3', description: 'Soft neumorphic surfaces in teal, light & dark.', swatches: ['#f6f9ff', '#0d9488', '#6366f1'] },
];

const defaultProjectForm = { title: '', category: 'web-design', description: '', image_url: '', image_file: null, project_url: '', code: '', tags: '' };
const defaultProfileForm = { name: '', bio: '', avatar_url: '', avatar_file: null };
const defaultExperienceForm = { title: '', company: '', category: '', start_date: '', end_date: '', description: '', current: false };
const defaultSkillForm = { name: '', level: 80, category: 'frontend', icon: '*', order: 0 };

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

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { activeTheme, setActiveTheme } = useAppTheme();
  const { user, session, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState('projects');
  const [projects, setProjects] = useState([]);
  const [experiences, setExperiences] = useState([]);
  const [skills, setSkills] = useState([]);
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
      const payload = { ...rest, end_date: experienceForm.current ? null : experienceForm.end_date || null };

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
  };

  const tabMeta = TABS.find((tab) => tab.id === activeTab);
  const isListTab = LIST_TABS.includes(activeTab);
  const count = activeTab === 'projects' ? projects.length : activeTab === 'experiences' ? experiences.length : skills.length;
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
                <textarea required rows="4" value={experienceForm.description} onChange={(event) => setExperienceForm({ ...experienceForm, description: event.target.value })} placeholder="Description" className="input-base resize-y" aria-label="Description" />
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
                <FormActions editing={Boolean(editingItem)} loading={saving} onCancel={resetCurrentForm} />
              </form>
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
                              {exp.start_date} – {exp.current || !exp.end_date ? 'Present' : exp.end_date}
                            </td>
                            <td className="px-2 py-3">
                              <RowActions
                                label={exp.title}
                                onEdit={() => startEditing(exp.id, () => setExperienceForm({ ...defaultExperienceForm, ...exp, end_date: exp.end_date || '', category: exp.category || '' }))}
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
                              <RowActions label={skill.name} onEdit={() => startEditing(skill.id, () => setSkillForm({ ...defaultSkillForm, ...skill }))} onDelete={() => handleDelete('skills', skill.id, skill.name)} />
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
