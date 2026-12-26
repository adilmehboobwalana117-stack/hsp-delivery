import React from 'react';
import { Home, Store, Search, ShoppingBag, User } from 'lucide-react';

export type CustomerNavTab = 'home' | 'grocery' | 'search' | 'cart' | 'account';

interface CustomerBottomNavProps {
  activeTab: CustomerNavTab;
  cartCount: number;
  onSelectHome: () => void;
  onSelectGrocery: () => void;
  onSelectSearch: () => void;
  onSelectCart: () => void;
  onSelectAccount: () => void;
}

export function CustomerBottomNav({
  activeTab,
  cartCount,
  onSelectHome,
  onSelectGrocery,
  onSelectSearch,
  onSelectCart,
  onSelectAccount,
}: CustomerBottomNavProps) {
  const items: Array<{
    id: CustomerNavTab;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    onClick: () => void;
    badge?: number;
  }> = [
    { id: 'home', label: 'Home', Icon: Home, onClick: onSelectHome },
    { id: 'grocery', label: 'Grocery', Icon: Store, onClick: onSelectGrocery },
    { id: 'search', label: 'Search', Icon: Search, onClick: onSelectSearch },
    {
      id: 'cart',
      label: 'Cart',
      Icon: ShoppingBag,
      onClick: onSelectCart,
      badge: cartCount > 0 ? cartCount : undefined,
    },
    { id: 'account', label: 'Account', Icon: User, onClick: onSelectAccount },
  ];

  return (
    <div className="fixed bottom-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-full sm:max-w-[500px] z-40 pb-safe no-print pointer-events-none">
      <nav
        aria-label="Customer navigation"
        className="pointer-events-auto grid grid-cols-5 items-center h-[62px] px-2 rounded-full bg-white/95 backdrop-blur-md border border-[#E2E8F0] shadow-[0_12px_36px_rgba(6,18,41,0.16)]"
      >
        {items.map(({ id, label, Icon, onClick, badge }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={onClick}
              aria-current={isActive ? 'page' : undefined}
              aria-label={badge ? `${label}, ${badge} items` : label}
              className="relative flex flex-col items-center justify-center min-h-[48px] min-w-[44px] rounded-full transition-colors cursor-pointer group"
            >
              <span
                className={`flex flex-col items-center justify-center px-3 py-1.5 rounded-full transition-all duration-150 ${
                  isActive
                    ? 'bg-[#061229]/8 text-[#061229]'
                    : 'text-[#64748B] group-hover:text-[#061229]'
                }`}
              >
                <span className="relative flex items-center justify-center">
                  <Icon
                    className={`w-[20px] h-[20px] transition-transform duration-150 ${
                      isActive ? 'stroke-[2.5] scale-105' : 'stroke-[1.9]'
                    }`}
                  />
                  {badge !== undefined && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#061229] text-[#F2CA52] text-[10px] font-extrabold font-mono-tabular flex items-center justify-center border border-white shadow-sm">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[10px] leading-tight mt-0.5 whitespace-nowrap tracking-tight ${
                    isActive ? 'font-extrabold text-[#061229]' : 'font-semibold text-[#475569]'
                  }`}
                >
                  {label}
                </span>
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
