'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export type NavItem = { href: string; label: string; icon: ReactNode; badge?: number } | { group: string };

export function Sidebar({ items, footer }: { items: NavItem[]; footer?: ReactNode }) {
  const path = usePathname();
  const match = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'));
  // En uzun eşleşen bağlantı aktif sayılır (/egitimler/matris açıkken /egitimler yanmasın)
  const best = items.reduce<string>((b, it) => ('href' in it && match(it.href) && it.href.length > b.length ? it.href : b), '');
  const isActive = (href: string) => href === best;
  return (
    <nav className="sidebar" id="sidebar">
      {items.map((it, i) =>
        'group' in it ? (
          <div key={i} className="nav-group">{it.group}</div>
        ) : (
          <Link key={it.href} href={it.href} className={isActive(it.href) ? 'active' : ''}>
            {it.icon}
            <span>{it.label}</span>
            {!!it.badge && <span className="nav-badge">{it.badge}</span>}
          </Link>
        ),
      )}
      <div className="sidebar-foot">{footer}</div>
    </nav>
  );
}
