import React from 'react';
import { useLanguage } from '../../i18n';

const clampLevel = (level) => Math.min(100, Math.max(0, Number(level) || 0));

export default function SkillsSection({ skills }) {
  const { t } = useLanguage();

  if (!skills?.length) {
    return (
      <div className="sp-empty" style={{ marginTop: 16 }}>
        {t('about.noSkills')}
      </div>
    );
  }

  return (
    <div className="sp-skills">
      {skills.map((skill, index) => {
        const level = clampLevel(skill.level);
        return (
          <div className="sp-skill" key={skill.id || index}>
            <div className="sp-skill-head">
              <span>{skill.name}</span>
              <span>{level}%</span>
            </div>
            <div className="sp-skill-track" role="progressbar" aria-valuenow={level} aria-valuemin={0} aria-valuemax={100} aria-label={skill.name}>
              <span style={{ width: `${level}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
