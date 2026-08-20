import React from 'react';
import { Search, CheckSquare, Clock, Menu } from 'lucide-react';
import { clsx } from 'clsx';
import { Button } from './Button';

export type PageType = 'query' | 'inspection' | 'history';

interface SidebarProps {
  activePage: PageType;
  onChangePage: (page: PageType) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({ activePage, onChangePage, isCollapsed, onToggleCollapse }: SidebarProps) {
  const navItems = [
    { id: 'query' as PageType, label: 'Truy vấn', icon: Search },
    { id: 'inspection' as PageType, label: 'Kiểm tra', icon: CheckSquare },
    { id: 'history' as PageType, label: 'Lịch sử', icon: Clock },
  ];

  return (
    <aside
      className={clsx(
        "bg-white border-r border-slate-200 flex flex-col transition-all duration-300",
        isCollapsed ? "w-16" : "w-64"
      )}
    >
      <div className="h-14 border-b border-slate-200 flex items-center px-4">
        <Button
          variant="ghost"
          size="sm"
          className="p-2 w-full justify-start text-slate-500 hover:text-slate-900"
          onClick={onToggleCollapse}
          title={isCollapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}
        >
          <Menu className="w-5 h-5 shrink-0" />
          {!isCollapsed && <span className="ml-3 font-medium">Menu</span>}
        </Button>
      </div>

      <nav className="flex-1 py-4 space-y-1 px-2">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => onChangePage(item.id)}
            className={clsx(
              "w-full flex items-center px-3 py-2 rounded-md transition-colors",
              "focus:outline-none focus:ring-2 focus:ring-blue-500",
              activePage === item.id
                ? "bg-blue-50 text-blue-700 font-medium"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            )}
            title={isCollapsed ? item.label : undefined}
          >
            <item.icon className={clsx("w-5 h-5 shrink-0", activePage === item.id ? "text-blue-600" : "text-slate-400")} />
            {!isCollapsed && <span className="ml-3 truncate">{item.label}</span>}
          </button>
        ))}
      </nav>
    </aside>
  );
}
