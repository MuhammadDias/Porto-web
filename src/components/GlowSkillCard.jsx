import React from 'react';
import { useGlow } from '../hooks/useGlow';

const clampLevel = (level) => Math.min(100, Math.max(0, Number(level) || 0));

export const GlowSkillCard = ({ skill }) => {
  const glowRef = useGlow();
  const level = clampLevel(skill.level);

  return (
    <div ref={glowRef} className="glow-card group overflow-hidden rounded-xl border border-white/15 bg-black/50 p-5 hover:-translate-y-1">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="truncate font-medium text-white">{skill.name}</h3>
        <span className="shrink-0 text-sm tabular-nums text-slate-400">{level}%</span>
      </div>
      <div className="skill-track h-2 overflow-hidden rounded-full" role="progressbar" aria-valuenow={level} aria-valuemin={0} aria-valuemax={100} aria-label={skill.name}>
        <div className="skill-fill h-full rounded-full" style={{ width: `${level}%` }} />
      </div>
    </div>
  );
};
