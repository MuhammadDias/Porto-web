import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../i18n';

const messageKeys = {
  404: { title: 'status.notFoundTitle', message: 'status.notFoundMessage' },
  405: { title: 'status.methodTitle', message: 'status.methodMessage' },
  500: { title: 'status.serverTitle', message: 'status.serverMessage' },
};

export default function ErrorPage({ code = '404' }) {
  const { t } = useLanguage();
  const pupilRef = useRef(null);
  const eyeRef = useRef(null);
  const pointer = useRef(null);
  const position = useRef({ x: 0, y: 0 });
  const [blink, setBlink] = useState(false);
  const digits = String(code).padStart(3, '0').split('');
  const keys = messageKeys[code] || messageKeys[404];

  // Eye follows the pointer (or wanders on touch screens). Cleaned up on unmount.
  useEffect(() => {
    let frame;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const handleMove = (event) => {
      pointer.current = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener('pointermove', handleMove, { passive: true });

    const animate = (time) => {
      if (eyeRef.current && pupilRef.current) {
        const rect = eyeRef.current.getBoundingClientRect();
        let targetX = 0;
        let targetY = 0;
        const maxDistance = rect.width * 0.14;

        if (pointer.current) {
          const angle = Math.atan2(pointer.current.y - (rect.top + rect.height / 2), pointer.current.x - (rect.left + rect.width / 2));
          targetX = Math.cos(angle) * maxDistance;
          targetY = Math.sin(angle) * maxDistance;
        } else if (!reduceMotion) {
          targetX = Math.cos(time / 1400) * maxDistance * 0.8;
          targetY = Math.sin(time / 1900) * maxDistance * 0.5;
        }

        position.current.x += (targetX - position.current.x) * 0.08;
        position.current.y += (targetY - position.current.y) * 0.08;
        pupilRef.current.style.transform = `translate(${position.current.x}px, ${position.current.y}px)`;
      }
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', handleMove);
    };
  }, []);

  useEffect(() => {
    const timers = new Set();
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };
    const blinkLoop = () => {
      setBlink(true);
      schedule(() => setBlink(false), 160);
      schedule(blinkLoop, 3500 + Math.random() * 2000);
    };
    schedule(blinkLoop, 1200);
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, []);

  return (
    <div className="error-page flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center overflow-hidden px-4 py-16 text-white" style={{ letterSpacing: '-0.04em' }}>
      <div className="flex select-none items-center justify-center leading-[0.8]" aria-hidden="true">
        <span className="text-[96px] font-black italic tracking-tighter sm:text-[140px] md:text-[240px]">{digits[0]}</span>

        <div className="relative mx-3 sm:mx-6">
          <div
            ref={eyeRef}
            className="error-eye-ring relative flex h-[110px] w-[80px] items-center justify-center rounded-full border-[14px] sm:h-[150px] sm:w-[110px] sm:border-[18px] md:h-[230px] md:w-[170px] md:border-[26px]"
          >
            <div
              className={`error-eye-white relative flex h-[30px] w-[52px] items-center justify-center overflow-hidden rounded-full transition-transform duration-150 sm:h-[40px] sm:w-[70px] md:h-[62px] md:w-[106px] ${
                blink ? 'scale-y-0' : 'scale-y-100'
              }`}
              style={{ boxShadow: 'inset 0 6px 12px rgba(0,0,0,0.25), inset 0 -6px 12px rgba(0,0,0,0.2)' }}
            >
              <div ref={pupilRef} className="relative h-4 w-4 rounded-full bg-black sm:h-6 sm:w-6 md:h-10 md:w-10">
                <div className="absolute left-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-white opacity-80 sm:h-2 sm:w-2 md:left-1 md:top-1 md:h-3 md:w-3" />
              </div>
            </div>
          </div>
        </div>

        <span className="text-[96px] font-black italic tracking-tighter sm:text-[140px] md:text-[240px]">{digits[2]}</span>
      </div>

      <div className="mt-8 max-w-md text-center">
        <h1 className="text-xl font-medium uppercase tracking-wide md:text-2xl">
          <span className="sr-only">{code} — </span>
          {t(keys.title)}
        </h1>
        <p className="mt-2 text-sm text-slate-400" style={{ letterSpacing: 0 }}>
          {t(keys.message)}
        </p>
      </div>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row" style={{ letterSpacing: 0 }}>
        <Link to="/" className="btn-primary">
          {t('common.backHome')}
        </Link>
        {code !== '404' && (
          <button type="button" onClick={() => window.location.reload()} className="btn-outline">
            {t('status.retry')}
          </button>
        )}
      </div>
    </div>
  );
}
