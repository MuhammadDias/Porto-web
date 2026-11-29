import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FiAlertCircle, FiAlertTriangle, FiCpu, FiDownload, FiEdit, FiExternalLink, FiInfo, FiPlus, FiRefreshCw, FiTrash2 } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { supabase } from '../supabase/client';
import { deleteCvVariant, getCvData, saveCvVariant } from '../supabase/cvApi';
import { buildCv, MAX_CV_EXPERIENCES, MAX_CV_PROJECTS, MAX_CV_TITLE_LENGTH, projectCvTitle, byRecency } from '../cv/cvModel';
import { checkCv } from '../cv/cvChecks';
import { countPdfPages, renderCvBlob, saveBlob } from '../cv/downloadCv';
import { generateCvText, getCandidateContext, profileSummaryRequest } from '../cv/cvAi';
import { siteCategoryForGroup, skillGroupLabel } from '../cv/cvSkills';

const slugify = (value) =>
  String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

const emptyVariant = { id: null, name: '', slug: '', headline: '', target_role: '', summary: '', project_ids: [], experience_ids: [], is_default: false };

/** Pick up to `max` ids; the click order is the order in the CV. */
const ItemPicker = ({ title, items, selected, max, onChange, renderLabel }) => {
  const toggle = (id) => {
    if (selected.includes(id)) onChange(selected.filter((item) => item !== id));
    else if (selected.length < max) onChange([...selected, id]);
  };
  return (
    <fieldset className="space-y-1.5">
      <legend className="mb-1 text-xs text-slate-400">
        {title} — {selected.length}/{max} selected
      </legend>
      <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-slate-800 p-2">
        {items.length === 0 && <p className="text-xs text-slate-500">Nothing to pick yet.</p>}
        {items.map((item) => {
          const position = selected.indexOf(item.id);
          const checked = position !== -1;
          const disabled = !checked && selected.length >= max;
          return (
            <label key={item.id} className={`flex items-start gap-2 text-sm ${disabled ? 'opacity-40' : 'text-slate-300'}`}>
              <input type="checkbox" className="mt-1" checked={checked} disabled={disabled} onChange={() => toggle(item.id)} />
              <span className="flex-1">
                {checked && <span className="mr-1 text-xs text-slate-500">#{position + 1}</span>}
                {renderLabel(item)}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
};

/* ------------------------------------------------------------------ */
/* Variants                                                            */
/* ------------------------------------------------------------------ */

export function CvVariantsPanel({ accessToken, variants, onChanged }) {
  const [projects, setProjects] = useState([]);
  const [experiences, setExperiences] = useState([]);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [writing, setWriting] = useState(false);

  useEffect(() => {
    Promise.all([supabase.from('projects').select('id, title, cv_title, created_at').order('created_at', { ascending: false }), supabase.from('experiences').select('id, title, company, start_date, end_date, current')]).then(
      ([p, e]) => {
        setProjects(p.data || []);
        setExperiences((e.data || []).sort(byRecency));
      }
    );
  }, []);

  const startNew = () => setDraft({ ...emptyVariant, is_default: variants.length === 0 });
  const edit = (variant) =>
    setDraft({
      ...emptyVariant,
      ...variant,
      headline: variant.headline || '',
      target_role: variant.target_role || '',
      summary: variant.summary || '',
      project_ids: Array.isArray(variant.project_ids) ? variant.project_ids : [],
      experience_ids: Array.isArray(variant.experience_ids) ? variant.experience_ids : [],
    });

  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    const slug = slugify(draft.slug || draft.name);
    if (!draft.name.trim() || !slug) {
      toast.error('Give the variant a name.');
      return;
    }
    if (variants.some((variant) => variant.slug === slug && variant.id !== draft.id)) {
      toast.error(`Another variant already uses the link "${slug}".`);
      return;
    }
    setSaving(true);
    try {
      await saveCvVariant({
        ...draft,
        name: draft.name.trim(),
        slug,
        headline: draft.headline.trim() || null,
        target_role: draft.target_role.trim() || null,
        summary: draft.summary.trim() || null,
        id: draft.id || undefined,
      });
      toast.success('CV variant saved');
      setDraft(null);
      onChanged();
    } catch (error) {
      toast.error(error.message || 'Failed to save the variant');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (variant) => {
    if (!window.confirm(`Delete the CV variant "${variant.name}"? Projects and experiences are not deleted.`)) return;
    try {
      await deleteCvVariant(variant.id);
      toast.success('Variant deleted');
      if (draft?.id === variant.id) setDraft(null);
      onChanged();
    } catch (error) {
      toast.error(error.message || 'Failed to delete');
    }
  };

  const writeSummary = async () => {
    if (writing) return;
    setWriting(true);
    try {
      const context = await getCandidateContext(draft);
      const request = await profileSummaryRequest(context, { candidate: { headline: draft.headline, target_role: draft.target_role, summary: draft.summary } });
      const result = await generateCvText(request, accessToken);
      setDraft((prev) => ({ ...prev, summary: result.summary }));
      toast.success('Summary written. Review it, then save.');
    } catch (error) {
      toast.error(error.message || 'AI request failed');
    } finally {
      setWriting(false);
    }
  };

  return (
    <section className="space-y-3 border-t border-slate-800 pt-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium text-white">CV variants</h3>
          <p className="mt-1 text-xs text-slate-400">
            One CV per kind of job (e.g. &quot;Multimedia / Design&quot; and &quot;Developer&quot;), each with its own headline, target role, summary and at most {MAX_CV_EXPERIENCES} experiences and {MAX_CV_PROJECTS} projects. Without variants the CV shows every item marked &quot;Show in CV&quot;.
          </p>
        </div>
        {!draft && (
          <button type="button" onClick={startNew} className="btn-outline shrink-0 px-3 py-1 text-xs">
            <FiPlus className="h-3.5 w-3.5" /> New variant
          </button>
        )}
      </div>

      {!draft && variants.length > 0 && (
        <ul className="divide-y divide-slate-800 rounded-lg border border-slate-800">
          {variants.map((variant) => (
            <li key={variant.id} className="flex items-center gap-2 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate text-white">
                  {variant.name} {variant.is_default && <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">default</span>}
                </p>
                <p className="truncate text-xs text-slate-500">
                  /cv?v={variant.slug} · {(variant.experience_ids || []).length} exp · {(variant.project_ids || []).length} projects
                </p>
              </div>
              <a href={`/cv?v=${encodeURIComponent(variant.slug)}`} target="_blank" rel="noreferrer" className="rounded p-2 text-slate-400 hover:text-white" aria-label={`Open ${variant.name}`}>
                <FiExternalLink className="h-4 w-4" />
              </a>
              <button type="button" onClick={() => edit(variant)} className="rounded p-2 text-slate-400 hover:text-white" aria-label={`Edit ${variant.name}`}>
                <FiEdit className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => remove(variant)} className="rounded p-2 text-red-400 hover:text-red-300" aria-label={`Delete ${variant.name}`}>
                <FiTrash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <form onSubmit={save} className="space-y-3 rounded-lg border border-slate-700 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <input type="text" required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value, slug: draft.id ? draft.slug : slugify(event.target.value) })} placeholder="Name (e.g. Developer)" className="input-base" aria-label="Variant name" />
            <input type="text" value={draft.slug} onChange={(event) => setDraft({ ...draft, slug: slugify(event.target.value) })} placeholder="Link (e.g. developer)" className="input-base" aria-label="Variant link" title="The CV link becomes /cv?v=this" />
            <input type="text" value={draft.headline} onChange={(event) => setDraft({ ...draft, headline: event.target.value })} placeholder="Headline (e.g. Frontend Developer)" className="input-base" aria-label="Variant headline" />
            <input type="text" value={draft.target_role} onChange={(event) => setDraft({ ...draft, target_role: event.target.value })} placeholder="Target role (job you apply for)" className="input-base" aria-label="Variant target role" />
          </div>
          <div className="space-y-1">
            <div className="flex items-end justify-between gap-2">
              <label htmlFor="variant-summary" className="text-xs text-slate-400">
                Summary for this variant. Empty = the summary from the CV tab.
              </label>
              <button type="button" onClick={writeSummary} disabled={writing} className="btn-outline shrink-0 px-3 py-1 text-xs disabled:opacity-50">
                <FiCpu className={`h-3.5 w-3.5 ${writing ? 'animate-spin' : ''}`} /> {writing ? 'Writing...' : draft.summary.trim() ? 'Improve with AI' : 'Write with AI'}
              </button>
            </div>
            <textarea id="variant-summary" rows="3" value={draft.summary} onChange={(event) => setDraft({ ...draft, summary: event.target.value })} className="input-base resize-y" />
          </div>
          <ItemPicker
            title="Experiences (shown newest first)"
            items={experiences}
            selected={draft.experience_ids}
            max={MAX_CV_EXPERIENCES}
            onChange={(ids) => setDraft({ ...draft, experience_ids: ids })}
            renderLabel={(item) => (
              <>
                {item.title} <span className="text-slate-500">· {item.company}</span>
              </>
            )}
          />
          <ItemPicker
            title="Projects (in the order you tick them)"
            items={projects}
            selected={draft.project_ids}
            max={MAX_CV_PROJECTS}
            onChange={(ids) => setDraft({ ...draft, project_ids: ids })}
            renderLabel={(item) => projectCvTitle(item)}
          />
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={draft.is_default} onChange={(event) => setDraft({ ...draft, is_default: event.target.checked })} />
            Default variant (shown at /cv)
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-primary flex-1 disabled:opacity-60">
              {saving ? 'Saving...' : 'Save variant'}
            </button>
            <button type="button" onClick={() => setDraft(null)} className="btn-outline">
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Preview + checks                                                    */
/* ------------------------------------------------------------------ */

const LEVEL_STYLE = {
  error: { icon: FiAlertCircle, className: 'text-red-300' },
  warn: { icon: FiAlertTriangle, className: 'text-amber-300' },
  info: { icon: FiInfo, className: 'text-slate-400' },
};

export function CvPreviewPanel({ variants }) {
  const [slug, setSlug] = useState('');
  const [state, setState] = useState({ loading: false, url: null, blob: null, cv: null, pages: null, warnings: [], suggestions: [], error: null });
  const urlRef = useRef(null);

  const defaultSlug = useMemo(() => variants.find((variant) => variant.is_default)?.slug || '', [variants]);
  const activeSlug = slug || defaultSlug;

  const render = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await getCvData({ variantSlug: activeSlug || null, admin: true });
      // When a slug is chosen but not found, getCvData falls back to the default variant.
      const cv = buildCv(data, { includePhone: true });
      const blob = await renderCvBlob(cv);
      const pages = await countPdfPages(blob);
      const { warnings, suggestions } = checkCv(cv, { skills: data.skills, pages });
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      setState({ loading: false, url, blob, cv, pages, warnings, suggestions, error: null });
    } catch (error) {
      console.error('CV preview failed:', error);
      setState((prev) => ({ ...prev, loading: false, error: error.message || 'Preview failed' }));
    }
  }, [activeSlug]);

  useEffect(() => {
    render();
  }, [render]);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    []
  );

  const addSkill = async (suggestion) => {
    const { error } = await supabase.from('skills').insert([{ name: suggestion.name, category: siteCategoryForGroup(suggestion.group), level: 80, icon: '*', order: 99, show_in_cv: true }]);
    if (error) {
      toast.error(error.message || 'Could not add the skill');
      return;
    }
    toast.success(`Added "${suggestion.name}" to your skills`);
    render();
  };

  const { loading, url, blob, cv, pages, warnings, suggestions, error } = state;
  const counts = warnings.reduce((acc, item) => ({ ...acc, [item.level]: (acc[item.level] || 0) + 1 }), {});

  return (
    <section className="space-y-3 border-t border-slate-800 pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-sm font-medium text-white">CV preview &amp; checks</h3>
        {variants.length > 0 && (
          <select value={activeSlug} onChange={(event) => setSlug(event.target.value)} className="input-base w-auto py-1.5 text-sm" aria-label="Variant to preview">
            {!defaultSlug && <option value="">All &quot;Show in CV&quot; items</option>}
            {variants.map((variant) => (
              <option key={variant.id} value={variant.slug}>
                {variant.name}
              </option>
            ))}
          </select>
        )}
        <button type="button" onClick={render} disabled={loading} className="btn-outline px-3 py-1.5 text-xs disabled:opacity-50">
          <FiRefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
        <button type="button" onClick={() => blob && cv && saveBlob(blob, cv.fileName)} disabled={!blob} className="btn-outline px-3 py-1.5 text-xs disabled:opacity-50">
          <FiDownload className="h-3.5 w-3.5" /> Download
        </button>
      </div>

      <p className="text-xs text-slate-400">
        Same renderer as the downloaded PDF. The admin preview always includes your phone number; the public CV follows the &quot;hide phone&quot; setting.
        {activeSlug && (
          <>
            {' '}
            Public link:{' '}
            <a className="underline" href={`/cv?v=${encodeURIComponent(activeSlug)}`} target="_blank" rel="noreferrer">
              /cv?v={activeSlug}
            </a>
          </>
        )}
      </p>

      {error && <p className="rounded-lg border border-red-900/60 bg-red-950/30 p-3 text-sm text-red-300">{error}</p>}

      {pages !== null && (
        <div className="flex flex-wrap gap-2 text-xs">
          <span className={`rounded-full px-2.5 py-1 ${pages > 1 ? 'bg-red-500/15 text-red-300' : 'bg-emerald-500/15 text-emerald-300'}`}>
            {pages} page{pages === 1 ? '' : 's'} {pages > 1 ? '(target: 1)' : '✓'}
          </span>
          {counts.error > 0 && <span className="rounded-full bg-red-500/15 px-2.5 py-1 text-red-300">{counts.error} to fix</span>}
          {counts.warn > 0 && <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-amber-300">{counts.warn} warnings</span>}
          {counts.info > 0 && <span className="rounded-full bg-white/10 px-2.5 py-1 text-slate-300">{counts.info} tips</span>}
        </div>
      )}

      {warnings.length > 0 && (
        <ul className="space-y-1.5 rounded-lg border border-slate-800 p-3 text-sm">
          {warnings.map((warning, index) => {
            const { icon: Icon, className } = LEVEL_STYLE[warning.level];
            return (
              <li key={index} className={`flex gap-2 ${className}`}>
                <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{warning.message}</span>
              </li>
            );
          })}
        </ul>
      )}

      {suggestions.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs text-slate-400">Skills found in your CV projects&apos; tags but missing from your skills:</p>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((suggestion) => (
              <button key={suggestion.name} type="button" onClick={() => addSkill(suggestion)} className="rounded-full border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500" title={skillGroupLabel(suggestion.group)}>
                <FiPlus className="mr-1 inline h-3 w-3" />
                {suggestion.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {url ? (
        <iframe title="CV preview" src={url} className="aspect-[1/1.414] w-full rounded-lg border border-slate-800 bg-white" />
      ) : (
        loading && <p className="text-sm text-slate-400">Rendering the CV...</p>
      )}
      <p className="text-[11px] text-slate-500">
        Limits: {MAX_CV_EXPERIENCES} experiences, {MAX_CV_PROJECTS} projects per variant, project titles up to ~{MAX_CV_TITLE_LENGTH} characters.
      </p>
    </section>
  );
}
