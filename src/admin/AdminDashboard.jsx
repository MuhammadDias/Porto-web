import React, { useEffect, useMemo, useState } from 'react';
import { FiEdit, FiLogOut, FiSave, FiTrash2, FiX, FiUser, FiImage } from 'react-icons/fi';
import { supabase } from '../supabase/client';
import { uploadImage, getProfile, updateProfile, updateTheme } from '../supabase/api';
import { useAppTheme } from '../context/ThemeContext';
import toast from 'react-hot-toast';

const defaultProjectForm = {
  title: '',
  category: 'web-design',
  description: '',
  image_url: '',
  image_file: null, // New field for file upload
  project_url: '',
  code: '',
  tags: '',
};

const defaultProfileForm = {
  name: '',
  bio: '',
  avatar_url: '',
  avatar_file: null,
};

const defaultExperienceForm = {
  title: '',
  company: '',
  category: '',
  start_date: '',
  end_date: '',
  description: '',
  current: false,
};

const defaultSkillForm = {
  name: '',
  level: 80,
  category: 'frontend',
  icon: '*',
  order: 0,
};

const parseTagsToText = (tags) => {
  if (!tags) return '';
  if (Array.isArray(tags)) return tags.join(', ');
  if (typeof tags === 'string') {
    try {
      const parsed = JSON.parse(tags);
      if (Array.isArray(parsed)) return parsed.join(', ');
      return tags;
    } catch (error) {
      return tags;
    }
  }
  return '';
};

const CategoryInput = ({ value, onChange, options = [], placeholder = "Type a new category and press Enter" }) => {
  const [inputValue, setInputValue] = useState('');
  const [mode, setMode] = useState('select'); // 'select' = pick existing, 'new' = create new
  const categories = value ? value.split(',').map(c => c.trim()).filter(Boolean) : [];
  const availableOptions = options.filter((opt) => !categories.includes(opt));

  const addCategory = (rawCat) => {
    const newCat = rawCat.trim();
    if (newCat && !categories.includes(newCat)) {
      onChange([...categories, newCat].join(', '));
    }
  };

  const handleSelectChange = (e) => {
    if (e.target.value) addCategory(e.target.value);
    e.target.value = '';
  };

  const handleAddNew = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addCategory(inputValue);
      setInputValue('');
    }
  };

  const handleRemove = (catToRemove) => {
    onChange(categories.filter(c => c !== catToRemove).join(', '));
  };

  return (
    <div className="flex flex-col gap-2">
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-1">
          {categories.map((cat, idx) => (
            <span key={idx} className="flex items-center gap-1 rounded-full bg-slate-800 px-3 py-1 text-xs text-white border border-slate-700">
              {cat}
              <button type="button" onClick={() => handleRemove(cat)} className="text-slate-400 hover:text-red-400">
                <FiX className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex gap-2">
        {mode === 'select' ? (
          <select defaultValue="" onChange={handleSelectChange} className="input-base flex-1">
            <option value="" disabled>
              {availableOptions.length ? 'Select existing category...' : 'No existing categories yet'}
            </option>
            {availableOptions.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            autoFocus
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleAddNew}
            placeholder={placeholder}
            className="input-base flex-1"
          />
        )}
        <button
          type="button"
          onClick={() => {
            setMode((m) => (m === 'select' ? 'new' : 'select'));
            setInputValue('');
          }}
          className="btn-outline whitespace-nowrap px-3 text-xs"
        >
          {mode === 'select' ? '+ New category' : 'Choose existing'}
        </button>
      </div>
    </div>
  );
};

const AdminDashboard = () => {
  const { activeTheme, setActiveTheme } = useAppTheme();
  const [activeTab, setActiveTab] = useState('projects');
  const [projects, setProjects] = useState([]);
  const [experiences, setExperiences] = useState([]);
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [projectForm, setProjectForm] = useState(defaultProjectForm);
  const [experienceForm, setExperienceForm] = useState(defaultExperienceForm);
  const [skillForm, setSkillForm] = useState(defaultSkillForm);
  const [profileForm, setProfileForm] = useState(defaultProfileForm);
  const [generating, setGenerating] = useState(false);

  const [dbTheme, setDbTheme] = useState(activeTheme || 'default');
  const [previewTheme, setPreviewTheme] = useState(activeTheme || 'default');

  const extractCategories = (items) => {
    const set = new Set();
    items.forEach((item) => {
      (item.category || '')
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
        .forEach((c) => set.add(c));
    });
    return Array.from(set).sort();
  };

  const projectCategoryOptions = useMemo(() => extractCategories(projects), [projects]);
  const experienceCategoryOptions = useMemo(() => extractCategories(experiences), [experiences]);

  const handleGenerateDescription = async () => {
    if (!projectForm.code) return;

    try {
      setGenerating(true);
      const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
      const apiEndpoint = isLocal ? "http://localhost:5000/generate-description" : "/api/generate-description";

      const res = await fetch(apiEndpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ github_url: projectForm.code }),
      });

      const data = await res.json();

      if (data.description) {
        setProjectForm({
          ...projectForm,
          description: data.description,
        });
        toast.success("AI description generated!");
      } else {
        toast.error("Failed to generate description");
      }
    } catch (error) {
      console.error("AI Gen Error:", error);
      toast.error("Failed to connect to AI server");
    } finally {
      setGenerating(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  // useEffect(() => {
  //   setActiveTheme(previewTheme);
  // }, [previewTheme, setActiveTheme]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'projects') {
        const { data, error } = await supabase.from('projects').select('*').order('created_at', { ascending: false });
        if (error) throw error;
        setProjects(data || []);
      } else if (activeTab === 'experiences') {
        const { data, error } = await supabase.from('experiences').select('*').order('start_date', { ascending: false });
        if (error) throw error;
        setExperiences(data || []);
      } else if (activeTab === 'profile') {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          const profile = await getProfile(user.id);
          if (profile) setProfileForm({ ...profile, avatar_file: null });
        }
      } else if (activeTab === 'settings') {
        const { data, error } = await supabase.from('settings').select('active_theme').limit(1).maybeSingle();
        if (!error && data) {
          setDbTheme(data.active_theme);
          setPreviewTheme(data.active_theme);
        }
      } else {
        const { data, error } = await supabase.from('skills').select('*').order('order', { ascending: true });
        if (error) throw error;
        setSkills(data || []);
      }
    } catch (error) {
      toast.error(error.message || 'Error fetching data');
    } finally {
      setLoading(false);
    }
  };

  const handleProjectSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      let finalImageUrl = projectForm.image_url;

      // Handle file upload if a new file is selected
      if (projectForm.image_file) {
        toast.loading('Uploading project image...', { id: 'upload' });
        finalImageUrl = await uploadImage(projectForm.image_file, 'projects');
        toast.success('Image uploaded', { id: 'upload' });
      }

      const projectData = {
        title: projectForm.title,
        category: projectForm.category,
        description: projectForm.description,
        image_url: finalImageUrl || null,
        project_url: projectForm.project_url || null,
        code: projectForm.code || null,
        tags: JSON.stringify(
          projectForm.tags
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean),
        ),
        created_at: editingItem ? undefined : new Date().toISOString(),
      };

      if (editingItem) {
        const { error } = await supabase.from('projects').update(projectData).eq('id', editingItem).select('id').single();
        if (error) throw error;
        toast.success('Project updated');
      } else {
        const { error } = await supabase.from('projects').insert([projectData]).select('id').single();
        if (error) throw error;
        toast.success('Project added');
      }

      setProjectForm(defaultProjectForm);
      setEditingItem(null);
      fetchData();
    } catch (error) {
      toast.error(error.message || 'Failed to save project', { id: 'upload' });
    } finally {
      setLoading(false);
    }
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      let finalAvatarUrl = profileForm.avatar_url;

      if (profileForm.avatar_file) {
        toast.loading('Uploading avatar...', { id: 'upload' });
        finalAvatarUrl = await uploadImage(profileForm.avatar_file, 'avatars');
        toast.success('Avatar uploaded', { id: 'upload' });
      }

      await updateProfile(user.id, {
        name: profileForm.name,
        bio: profileForm.bio,
        avatar_url: finalAvatarUrl,
      });

      toast.success('Profile updated');
      fetchData();
    } catch (error) {
      toast.error(error.message || 'Failed to update profile', { id: 'upload' });
    } finally {
      setLoading(false);
    }
  };

  const handleExperienceSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const payload = {
        ...experienceForm,
        end_date: experienceForm.current ? null : experienceForm.end_date || null,
      };

      if (editingItem) {
        const { error } = await supabase.from('experiences').update(payload).eq('id', editingItem).select('id').single();
        if (error) throw error;
        toast.success('Experience updated');
      } else {
        const { error } = await supabase.from('experiences').insert([payload]).select('id').single();
        if (error) throw error;
        toast.success('Experience added');
      }

      setExperienceForm(defaultExperienceForm);
      setEditingItem(null);
      fetchData();
    } catch (error) {
      toast.error(error.message || 'Failed to save experience');
    } finally {
      setLoading(false);
    }
  };

  const handleSkillSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      if (editingItem) {
        const { error } = await supabase.from('skills').update(skillForm).eq('id', editingItem).select('id').single();
        if (error) throw error;
        toast.success('Skill updated');
      } else {
        const { error } = await supabase.from('skills').insert([skillForm]).select('id').single();
        if (error) throw error;
        toast.success('Skill added');
      }

      setSkillForm(defaultSkillForm);
      setEditingItem(null);
      fetchData();
    } catch (error) {
      toast.error(error.message || 'Failed to save skill');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (table, id) => {
    if (!window.confirm('Delete this item?')) return;
    try {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      toast.success('Item deleted');
      fetchData();
    } catch (error) {
      toast.error(error.message || 'Delete failed');
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  const resetCurrentForm = () => {
    setEditingItem(null);
    if (activeTab === 'projects') setProjectForm(defaultProjectForm);
    if (activeTab === 'experiences') setExperienceForm(defaultExperienceForm);
    if (activeTab === 'skills') setSkillForm(defaultSkillForm);
  };

  const count = activeTab === 'projects' ? projects.length : activeTab === 'experiences' ? experiences.length : skills.length;

  return (
    <div className="pb-10 pt-10">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold text-white">Admin Dashboard</h1>
            <p className="text-sm text-slate-400">Manage portfolio content</p>
          </div>
          <button onClick={handleLogout} className="btn-outline text-red-400 hover:border-red-400 hover:text-red-300">
            <FiLogOut className="h-4 w-4" /> Logout
          </button>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          {['projects', 'experiences', 'skills', 'profile', 'settings'].map((tab) => (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                setEditingItem(null);
              }}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium ${activeTab === tab ? 'bg-white text-slate-950' : 'border border-slate-700 text-slate-300 hover:bg-slate-900'}`}
            >
              {tab === 'profile' && <FiUser className="h-4 w-4" />}
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="surface p-6 lg:col-span-1">
            <h2 className="mb-4 text-lg font-semibold text-white">{editingItem ? `Edit ${activeTab.slice(0, -1)}` : `Add ${activeTab.slice(0, -1)}`}</h2>

            {activeTab === 'projects' && (
              <form onSubmit={handleProjectSubmit} className="space-y-3">
                <input type="text" required value={projectForm.title} onChange={(event) => setProjectForm({ ...projectForm, title: event.target.value })} placeholder="Title" className="input-base" />
                <CategoryInput
                  value={projectForm.category}
                  onChange={(val) => setProjectForm({ ...projectForm, category: val })}
                  options={projectCategoryOptions}
                  placeholder="e.g. web-design, press Enter to add"
                />
                <textarea required rows="3" value={projectForm.description} onChange={(event) => setProjectForm({ ...projectForm, description: event.target.value })} placeholder="Description" className="input-base resize-none" />

                <div className="space-y-1">
                  <span className="text-xs text-slate-400">Project Thumbnail</span>
                  <div className="flex gap-2">
                    <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-700 bg-slate-900/50 p-3 text-sm text-slate-400 hover:border-slate-500 hover:bg-slate-900 transition-colors">
                      <FiImage className="h-4 w-4" />
                      {projectForm.image_file ? projectForm.image_file.name : 'Click to upload image'}
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => setProjectForm({ ...projectForm, image_file: e.target.files[0] })} />
                    </label>
                  </div>
                  {projectForm.image_url && !projectForm.image_file && <p className="text-[10px] text-slate-500 mt-1 truncate">Current: {projectForm.image_url}</p>}
                </div>

                <input type="url" value={projectForm.project_url || ''} onChange={(event) => setProjectForm({ ...projectForm, project_url: event.target.value })} placeholder="Project URL" className="input-base" />
                <input type="url" value={projectForm.code || ''} onChange={(event) => setProjectForm({ ...projectForm, code: event.target.value })} placeholder="Repository URL" className="input-base" />
                <button
                  type="button"
                  onClick={handleGenerateDescription}
                  disabled={generating || !projectForm.code}
                  className="btn-outline w-full"
                >
                  {generating ? "Generating..." : "Generate Description AI"}
                </button>
                <input type="text" value={projectForm.tags} onChange={(event) => setProjectForm({ ...projectForm, tags: event.target.value })} placeholder="Tags (comma separated)" className="input-base" />
                <div className="flex gap-2 pt-2">
                  {editingItem && (
                    <button type="button" onClick={resetCurrentForm} className="btn-outline flex-1">
                      <FiX className="h-4 w-4" /> Cancel
                    </button>
                  )}
                  <button type="submit" disabled={loading} className="btn-primary flex-1 disabled:opacity-60">
                    <FiSave className="h-4 w-4" /> {editingItem ? 'Update' : 'Save'}
                  </button>
                </div>
              </form>
            )}

            {activeTab === 'experiences' && (
              <form onSubmit={handleExperienceSubmit} className="space-y-3">
                <input type="text" required value={experienceForm.title} onChange={(event) => setExperienceForm({ ...experienceForm, title: event.target.value })} placeholder="Title" className="input-base" />
                <input type="text" required value={experienceForm.company} onChange={(event) => setExperienceForm({ ...experienceForm, company: event.target.value })} placeholder="Company" className="input-base" />
                <CategoryInput
                  value={experienceForm.category || ''}
                  onChange={(val) => setExperienceForm({ ...experienceForm, category: val })}
                  options={experienceCategoryOptions}
                  placeholder="e.g. Frontend, press Enter to add"
                />
                <input type="date" required value={experienceForm.start_date} onChange={(event) => setExperienceForm({ ...experienceForm, start_date: event.target.value })} className="input-base" />
                <input type="date" value={experienceForm.end_date} onChange={(event) => setExperienceForm({ ...experienceForm, end_date: event.target.value })} disabled={experienceForm.current} className="input-base disabled:opacity-60" />
                <label className="flex items-center gap-2 text-sm text-slate-300">
                  <input type="checkbox" checked={experienceForm.current} onChange={(event) => setExperienceForm({ ...experienceForm, current: event.target.checked, end_date: event.target.checked ? '' : experienceForm.end_date })} />I
                  currently work here
                </label>
                <textarea required rows="3" value={experienceForm.description} onChange={(event) => setExperienceForm({ ...experienceForm, description: event.target.value })} placeholder="Description" className="input-base resize-none" />
                <div className="flex gap-2 pt-2">
                  {editingItem && (
                    <button type="button" onClick={resetCurrentForm} className="btn-outline flex-1">
                      <FiX className="h-4 w-4" /> Cancel
                    </button>
                  )}
                  <button type="submit" disabled={loading} className="btn-primary flex-1 disabled:opacity-60">
                    <FiSave className="h-4 w-4" /> {editingItem ? 'Update' : 'Save'}
                  </button>
                </div>
              </form>
            )}

            {activeTab === 'skills' && (
              <form onSubmit={handleSkillSubmit} className="space-y-3">
                <input type="text" required value={skillForm.name} onChange={(event) => setSkillForm({ ...skillForm, name: event.target.value })} placeholder="Skill name" className="input-base" />
                <div>
                  <input type="range" min="0" max="100" value={skillForm.level} onChange={(event) => setSkillForm({ ...skillForm, level: Number(event.target.value) })} className="w-full" />
                  <p className="text-xs text-slate-400">{skillForm.level}%</p>
                </div>
                <select value={skillForm.category} onChange={(event) => setSkillForm({ ...skillForm, category: event.target.value })} className="input-base">
                  <option value="frontend">Frontend</option>
                  <option value="backend">Backend</option>
                  <option value="design">Design</option>
                  <option value="tools">Tools</option>
                </select>
                <input type="text" value={skillForm.icon} onChange={(event) => setSkillForm({ ...skillForm, icon: event.target.value })} placeholder="Icon" className="input-base" maxLength="2" />
                <input type="number" value={skillForm.order} onChange={(event) => setSkillForm({ ...skillForm, order: Number(event.target.value) })} placeholder="Display order" className="input-base" />
                <div className="flex gap-2 pt-2">
                  {editingItem && (
                    <button type="button" onClick={resetCurrentForm} className="btn-outline flex-1">
                      <FiX className="h-4 w-4" /> Cancel
                    </button>
                  )}
                  <button type="submit" disabled={loading} className="btn-primary flex-1 disabled:opacity-60">
                    <FiSave className="h-4 w-4" /> {editingItem ? 'Update' : 'Save'}
                  </button>
                </div>
              </form>
            )}

            {activeTab === 'profile' && (
              <form onSubmit={handleProfileSubmit} className="space-y-3">
                <input type="text" required value={profileForm.name} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} placeholder="Your Name" className="input-base" />
                <textarea required rows="5" value={profileForm.bio} onChange={(event) => setProfileForm({ ...profileForm, bio: event.target.value })} placeholder="Your Bio / Headline" className="input-base resize-none" />

                <div className="space-y-1">
                  <span className="text-xs text-slate-400">Profile Picture / Avatar</span>
                  <div className="flex gap-2">
                    <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-700 bg-slate-900/50 p-3 text-sm text-slate-400 hover:border-slate-500 hover:bg-slate-900 transition-colors">
                      <FiUser className="h-4 w-4" />
                      {profileForm.avatar_file ? profileForm.avatar_file.name : 'Click to upload avatar'}
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => setProfileForm({ ...profileForm, avatar_file: e.target.files[0] })} />
                    </label>
                  </div>
                  {profileForm.avatar_url && !profileForm.avatar_file && (
                    <div className="mt-2 flex items-center gap-3 rounded-lg bg-slate-900/40 p-2">
                      <img src={profileForm.avatar_url} alt="Current" className="h-10 w-10 rounded-full object-cover border border-slate-700" />
                      <p className="text-[10px] text-slate-500 truncate">Current Avatar</p>
                    </div>
                  )}
                </div>

                <div className="pt-2">
                  <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-60">
                    <FiSave className="h-4 w-4" /> Save Profile
                  </button>
                </div>
              </form>
            )}

            {activeTab === 'settings' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setLoading(true);
                  try {
                    await updateTheme(previewTheme);

                    // Force refetch after save to guarantee local sync with DB truth
                    const { getActiveTheme } = await import('../supabase/api');
                    const newTheme = await getActiveTheme();
                    setActiveTheme(newTheme);
                    setDbTheme(newTheme);

                    toast.success('Theme updated!');
                  } catch (error) {
                    toast.error('Failed to update theme');
                  } finally {
                    setLoading(false);
                  }
                }}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-300">Active UI Theme</label>
                  <div className="flex gap-4 items-center">
                    <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                      <input
                        type="radio"
                        name="theme"
                        value="default"
                        checked={previewTheme === 'default'}
                        onChange={(e) => {
                          const theme = e.target.value;
                          setPreviewTheme(theme);
                          setActiveTheme(theme);
                        }}
                      />
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                      <input
                        type="radio"
                        name="theme"
                        value="spotify_ui"
                        checked={previewTheme === 'spotify_ui'}
                        onChange={(e) => {
                          const theme = e.target.value;
                          setPreviewTheme(theme);
                          setActiveTheme(theme);
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div className="flex gap-2 pt-4">
                  {previewTheme !== dbTheme && (
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewTheme(dbTheme);
                        setActiveTheme(dbTheme);
                      }}
                      className="btn-outline flex-1"
                    >
                      <FiX className="h-4 w-4" /> Cancel
                    </button>
                  )}
                  <button type="submit" disabled={loading || previewTheme === dbTheme} className="btn-primary w-full disabled:opacity-60">
                    <FiSave className="h-4 w-4" /> Save Settings
                  </button>
                </div>
              </form>
            )}
          </section>

          <section className="surface p-6 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">All {activeTab}</h2>
              <p className="text-sm text-slate-400">{loading ? 'Loading...' : `${count} items`}</p>
            </div>

            {loading ? (
              <div className="space-y-2">
                {[...Array(4)].map((_, index) => (
                  <div key={index} className="h-10 animate-pulse rounded-lg bg-slate-800" />
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      {activeTab === 'projects' && (
                        <>
                          <th className="px-2 py-3">Title</th>
                          <th className="px-2 py-3">Category</th>
                          <th className="px-2 py-3">Date</th>
                        </>
                      )}
                      {activeTab === 'experiences' && (
                        <>
                          <th className="px-2 py-3">Title</th>
                          <th className="px-2 py-3">Company</th>
                          <th className="px-2 py-3">Period</th>
                        </>
                      )}
                      {activeTab === 'skills' && (
                        <>
                          <th className="px-2 py-3">Skill</th>
                          <th className="px-2 py-3">Level</th>
                          <th className="px-2 py-3">Category</th>
                        </>
                      )}
                      <th className="px-2 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeTab === 'projects' &&
                      projects.map((project) => (
                        <tr key={project.id} className="border-b border-slate-800/70">
                          <td className="px-2 py-3 text-white">{project.title}</td>
                          <td className="px-2 py-3 text-slate-300">{project.category}</td>
                          <td className="px-2 py-3 text-slate-400">{new Date(project.created_at).toLocaleDateString()}</td>
                          <td className="px-2 py-3">
                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  setProjectForm({
                                    ...project,
                                    tags: parseTagsToText(project.tags),
                                  });
                                  setEditingItem(project.id);
                                }}
                                className="rounded-md border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"
                              >
                                <FiEdit className="h-4 w-4" />
                              </button>
                              <button onClick={() => handleDelete('projects', project.id)} className="rounded-md border border-red-900/60 p-2 text-red-400 hover:bg-red-950/40">
                                <FiTrash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                    {activeTab === 'experiences' &&
                      experiences.map((exp) => (
                        <tr key={exp.id} className="border-b border-slate-800/70">
                          <td className="px-2 py-3 text-white">{exp.title}</td>
                          <td className="px-2 py-3 text-slate-300">{exp.company}</td>
                          <td className="px-2 py-3 text-slate-400">
                            {exp.start_date} - {exp.current ? 'Present' : exp.end_date || '-'}
                          </td>
                          <td className="px-2 py-3">
                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  setExperienceForm({
                                    ...defaultExperienceForm,
                                    ...exp,
                                    end_date: exp.end_date || '',
                                  });
                                  setEditingItem(exp.id);
                                }}
                                className="rounded-md border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"
                              >
                                <FiEdit className="h-4 w-4" />
                              </button>
                              <button onClick={() => handleDelete('experiences', exp.id)} className="rounded-md border border-red-900/60 p-2 text-red-400 hover:bg-red-950/40">
                                <FiTrash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                    {activeTab === 'skills' &&
                      skills.map((skill) => (
                        <tr key={skill.id} className="border-b border-slate-800/70">
                          <td className="px-2 py-3 text-white">
                            <span className="mr-2">{skill.icon}</span>
                            {skill.name}
                          </td>
                          <td className="px-2 py-3 text-slate-300">{skill.level}%</td>
                          <td className="px-2 py-3 text-slate-400">{skill.category}</td>
                          <td className="px-2 py-3">
                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  setSkillForm(skill);
                                  setEditingItem(skill.id);
                                }}
                                className="rounded-md border border-slate-700 p-2 text-slate-300 hover:bg-slate-800"
                              >
                                <FiEdit className="h-4 w-4" />
                              </button>
                              <button onClick={() => handleDelete('skills', skill.id)} className="rounded-md border border-red-900/60 p-2 text-red-400 hover:bg-red-950/40">
                                <FiTrash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
