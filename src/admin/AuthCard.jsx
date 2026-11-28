import React, { useState } from 'react';
import { FiEye, FiEyeOff } from 'react-icons/fi';

/** Centered card used by login / forgot / reset password pages. */
export function AuthCard({ title, subtitle, children, top }) {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <div className="surface w-full max-w-md p-6 sm:p-8">
        {top}
        <h1 className="mb-2 text-2xl font-semibold text-white">{title}</h1>
        {subtitle && <p className="mb-6 text-sm text-slate-400">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}

/** Labeled input with a leading icon; password fields get a show/hide toggle. */
export function AuthField({ label, icon: Icon, type = 'text', ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <label className="block">
      <span className="mb-2 block text-sm text-slate-300">{label}</span>
      <span className="relative block">
        {Icon && <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />}
        <input type={isPassword && visible ? 'text' : type} className={`input-base min-h-[44px] ${Icon ? 'pl-10' : ''} ${isPassword ? 'pr-11' : ''}`} {...inputProps} />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((value) => !value)}
            className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:text-white"
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <FiEyeOff className="h-4 w-4" /> : <FiEye className="h-4 w-4" />}
          </button>
        )}
      </span>
    </label>
  );
}
