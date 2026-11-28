import React from 'react';
import { Link } from 'react-router-dom';
import { FiWifiOff } from 'react-icons/fi';

export default function StatusPage({ code, title, message, retryLabel, homeLabel }) {
  return (
    <div className="relative overflow-hidden pb-16 pt-12 md:pb-20 md:pt-16">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute left-[-12rem] top-[-8rem] h-[28rem] w-[28rem] rounded-full bg-white/[0.03] blur-3xl" />
        <div className="absolute bottom-[-16rem] right-[-10rem] h-[30rem] w-[30rem] rounded-full bg-[#ff7a00]/[0.05] blur-3xl" />
      </div>

      <div className="container relative mx-auto px-4 md:px-8">
        <div className="surface mx-auto max-w-3xl p-6 md:p-10">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-full border border-white/20 text-white">
            <FiWifiOff className="h-5 w-5" />
          </div>
          <p className="mb-3 text-xs uppercase tracking-[0.38em] text-slate-400">{code}</p>
          <h1 className="mb-3 text-3xl font-semibold text-white md:text-5xl">{title}</h1>
          <p className="mb-8 max-w-2xl text-sm text-slate-300 md:text-base">{message}</p>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={() => window.location.reload()} className="btn-primary">
              {retryLabel}
            </button>
            <Link to="/" className="btn-outline">
              {homeLabel}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
