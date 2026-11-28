import React from 'react';
import { Link } from 'react-router-dom';
import { FiGithub, FiInstagram, FiLinkedin, FiMail } from 'react-icons/fi';
import { useLanguage } from '../i18n';

const socials = [
  { icon: FiGithub, href: 'https://github.com/MuhammadDias', label: 'GitHub', external: true },
  { icon: FiLinkedin, href: 'https://www.linkedin.com/in/m-dias-9a3364278', label: 'LinkedIn', external: true },
  { icon: FiInstagram, href: 'https://www.instagram.com/userswallow_/', label: 'Instagram', external: true },
  { icon: FiMail, href: 'mailto:diasizzat222@gmail.com', label: 'Email', external: false },
];

const Footer = () => {
  const { t } = useLanguage();
  const links = [
    { name: t('nav.home'), path: '/' },
    { name: t('nav.about'), path: '/about' },
    { name: t('nav.projects'), path: '/projects' },
    { name: t('nav.contact'), path: '/contact' },
  ];

  return (
    <footer className="border-t border-white/20 bg-black">
      <div className="container mx-auto px-4 py-10 md:px-8">
        <div className="mb-6 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
          <p className="text-sm text-zinc-400">Muhammad Dias Al Izzat</p>
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2" aria-label="Footer">
            {links.map((item) => (
              <Link key={item.path} to={item.path} className="text-sm text-zinc-400 transition-colors hover:text-white">
                {item.name}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mb-6 flex items-center gap-3">
          {socials.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.label}
                href={item.href}
                {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                className="icon-button text-zinc-300 hover:text-white"
                aria-label={item.label}
              >
                <Icon className="h-4 w-4" />
              </a>
            );
          })}
        </div>

        <p className="text-xs text-zinc-500">
          © {new Date().getFullYear()} Muhammad Dias Al Izzat. {t('common.copyright')}
        </p>
      </div>
    </footer>
  );
};

export default Footer;
