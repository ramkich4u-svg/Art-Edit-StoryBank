import React from 'react';
import { 
  LayoutDashboard, 
  UploadCloud, 
  Library, 
  UserSquare2, 
  User, 
  ShieldAlert, 
  LogOut,
  X
} from 'lucide-react';
import { UserProfile } from '../types';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  user: UserProfile | null;
  onLogout: () => void;
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
  isSandbox?: boolean;
}

export function Sidebar({ 
  activeTab, 
  setActiveTab, 
  user, 
  onLogout, 
  isMobileOpen, 
  setIsMobileOpen,
  isSandbox
}: SidebarProps) {
  
  const isAdmin = user?.role === 'Admin';
  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: LayoutDashboard },
    ...(!isAdmin ? [
      { id: 'upload', name: 'Upload Story', icon: UploadCloud },
    ] : []),
    { id: 'library', name: 'Story Library', icon: Library },
    ...(!isAdmin ? [
      { id: 'my-stories', name: user?.role === 'Editor' ? 'Staff Stories' : 'My Stories', icon: UserSquare2 },
    ] : []),
    { id: 'profile', name: 'Profile', icon: User },
  ];

  // Insert Admin Panel if user is an Admin
  if (isAdmin) {
    menuItems.push({ id: 'admin', name: 'Admin Panel', icon: ShieldAlert });
  }

  const handleNavClick = (tabId: string) => {
    setActiveTab(tabId);
    setIsMobileOpen(false);
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0F4C81] text-white">
      {/* Brand Header */}
      <div className="p-6 border-b border-white/10 flex items-center gap-3">
        <div className="w-8 h-8 bg-white rounded-md flex items-center justify-center shrink-0">
          <div className="w-4 h-5 border-2 border-[#0F4C81] flex flex-col gap-0.5 p-0.5">
            <div className="bg-[#0F4C81] h-[1px] w-full"></div>
            <div className="bg-[#0F4C81] h-[1px] w-full"></div>
          </div>
        </div>
        <div>
          <h1 className="font-bold text-sm tracking-tight leading-none text-white">STORY BANK</h1>
          <span className="text-[10px] text-white/60 font-medium tracking-wide uppercase">Editorial Portal</span>
        </div>
      </div>

      {/* User Quick Info */}
      {user && (
        <div className="p-5 border-b border-white/10 flex items-center gap-3 bg-white/5">
          <div className="h-10 w-10 rounded-full bg-white/10 border border-white/20 flex items-center justify-center overflow-hidden">
            {user.profilePhoto ? (
              <img src={user.profilePhoto} alt={user.name} className="h-full w-full object-cover" />
            ) : (
              <div className="font-bold text-white text-sm">
                {user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <h4 className="font-bold text-sm truncate text-white leading-none">{user.name}</h4>
            <p className="text-xs text-white/60 truncate mt-1">{user.department}</p>
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              <span className="inline-block px-2 py-0.5 text-[10px] font-bold rounded bg-white/15 text-white uppercase tracking-wider">
                {user.role}
              </span>
              {isSandbox && (
                <span className="inline-block px-2 py-0.5 text-[10px] font-bold rounded bg-amber-500 text-slate-900 uppercase tracking-wider animate-pulse">
                  Sandbox
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Navigation List */}
      <nav className="flex-grow p-4 space-y-1.5 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                isActive 
                  ? 'bg-white/10 text-white font-semibold shadow-sm' 
                  : 'text-white/70 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon className={`h-5 w-5 ${isActive ? 'text-white' : 'text-white/60'}`} />
              {item.name}
            </button>
          );
        })}
      </nav>

      {/* Footer / Logout */}
      <div className="p-4 border-t border-white/10">
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-4 py-3 bg-red-500/20 text-red-100 hover:bg-red-500/30 rounded-xl text-sm font-medium transition-all"
        >
          <LogOut className="h-5 w-5" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar (Left-positioned, permanent) */}
      <aside className="hidden lg:block w-64 h-screen fixed inset-y-0 left-0 z-20 border-r border-white/10 shadow-xl">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Mobile Drawer (Sliding menu) */}
      <aside 
        className={`fixed inset-y-0 left-0 w-64 bg-[#0F4C81] z-40 transform transition-transform duration-300 ease-in-out lg:hidden shadow-2xl ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <button 
          onClick={() => setIsMobileOpen(false)}
          className="absolute top-4 right-4 text-slate-400 hover:text-white"
        >
          <X className="h-6 w-6" />
        </button>
        <SidebarContent />
      </aside>
    </>
  );
}
