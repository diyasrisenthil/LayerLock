import React from 'react';
import {
  LayoutDashboard,
  FolderPlus,
  Layers,
  Camera,
  ShieldCheck,
  ClipboardCheck,
  History,
  Scale,
  X,
} from 'lucide-react';
import type { NavPage, UserRole } from '../types/layerlock';
import { ROLE_LABELS } from '../types/layerlock';

interface SidebarProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  role: UserRole;
  pendingApprovalCount: number;
  alertCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavPage;
  label: string;
  icon: React.FC<{ className?: string }>;
  badgeKey?: 'approvals' | 'alerts';
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'registration', label: 'Project Registration', icon: FolderPlus },
  { id: 'sections', label: 'Construction Sections', icon: Layers },
  { id: 'submission', label: 'Evidence Submission', icon: Camera },
  { id: 'verification', label: 'Verification Centre', icon: ShieldCheck, badgeKey: 'alerts' },
  { id: 'approvals', label: 'Engineer Approvals', icon: ClipboardCheck, badgeKey: 'approvals' },
  { id: 'history', label: 'Inspection History', icon: History },
  { id: 'audit', label: 'Authority Audit', icon: Scale },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  role,
  pendingApprovalCount,
  alertCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const handleClick = (id: NavPage) => {
    onNavigate(id);
    onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#1C2224]/45 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0D3B3E] text-[#F2EFE7] flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand header */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => handleClick('overview')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="28" height="28" rx="6" fill="#F2B705" />
              <path d="M7 10.5L14 7L21 10.5L14 14L7 10.5Z" fill="#0D3B3E" />
              <path d="M7 14.5L14 18L21 14.5" stroke="#0D3B3E" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M7 18.5L14 22L21 18.5" stroke="#0D3B3E" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="leading-none">
              <div className="font-display text-[17px] font-bold tracking-tight text-white">
                LayerLock
              </div>
              <div className="text-[11px] text-[#B7CECE] mt-0.5 whitespace-nowrap">
                Verify Before You Bury
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-[#B7CECE] hover:text-white cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            const count =
              item.badgeKey === 'approvals'
                ? pendingApprovalCount
                : item.badgeKey === 'alerts'
                  ? alertCount
                  : 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleClick(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-[13.5px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#175559] text-white'
                    : 'text-[#C8DADA] hover:bg-white/8 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F2B705]' : 'text-[#9BBABA]'}`} />
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                </span>
                {count > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums shrink-0 ${
                      item.badgeKey === 'alerts'
                        ? 'text-[#F5B4AD]'
                        : 'text-[#F2B705]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quiet active role summary */}
        <div className="px-5 py-4 border-t border-white/10 text-xs shrink-0">
          <div className="text-[#9BBABA]">Active perspective</div>
          <div className="text-white font-medium mt-0.5">{ROLE_LABELS[role]}</div>
          <div className="text-[#9BBABA] mt-2 text-[11px] leading-relaxed">
            Prototype simulation mode · Local state persistence
          </div>
        </div>
      </aside>
    </>
  );
};
