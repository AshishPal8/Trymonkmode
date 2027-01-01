'use client';

import React, { useState } from 'react';
import appIcons from '@/assets/app-icons.webp';
import { useApp } from '@/lib/store';
import { ActiveModuleId } from '@/lib/types';
import {
  LayoutDashboard,
  CheckSquare,
  Plus,
  BookOpen,
  Grid,
  X
} from 'lucide-react';

export function MobileTabBar() {
  const { activeModule, setActiveModule, openQuickAdd } = useApp();
  const [isMoreDrawerOpen, setIsMoreDrawerOpen] = useState(false);

  // Dashboard, Tasks and Journal live in the tab bar, so the drawer shows the rest.
  const apps: { id: ActiveModuleId; label: string; color: string }[] = [
    { id: 'calendar', label: 'Calendar', color: '#4F6BFF' },
    { id: 'matrix', label: 'Matrix', color: '#F59E0B' },
    { id: 'goals', label: 'Goals', color: '#8B5CF6' },
    { id: 'pomodoro', label: 'Focus', color: '#F43F5E' },
    { id: 'habits', label: 'Habits', color: '#FACC15' },
    { id: 'notes', label: 'Notes', color: '#3B82F6' },
    { id: 'bookmarks', label: 'Resources', color: '#D6A77A' },
    { id: 'finance', label: 'Finance', color: '#22C55E' },
    { id: 'analytics', label: 'Analytics', color: '#06B6D4' },
    { id: 'leaderboard', label: 'Leaderboard', color: '#EAB308' },
    { id: 'challenges', label: 'Challenges', color: '#F97316' },
    { id: 'groups', label: 'Groups', color: '#14B8A6' },
  ];

  // Fetch the icons with the app, so the drawer never opens with empty tiles.
  React.useEffect(() => {
    new window.Image().src = appIcons.src;
  }, []);

  return (
    <>
      {/* Floating Bottom Nav (iOS Dock Look with Solid Liquid Glass Backdrop) */}
      <div className="lg:hidden fixed bottom-3 inset-x-3 z-40 [html[data-keyboard=open]_&]:hidden">
        <nav className="flex items-center justify-around px-2 py-1.5 ios-card rounded-[26px] shadow-2xl border border-border bg-card/95 backdrop-blur-2xl">
          {/* Home */}
          <button
            onClick={() => setActiveModule('dashboard')}
            className={`flex flex-col items-center justify-center p-1.5 rounded-xl transition cursor-pointer ${
              activeModule === 'dashboard'
                ? 'text-primary font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span className="text-[10px] mt-0.5 font-medium">Home</span>
          </button>

          {/* Tasks */}
          <button
            onClick={() => setActiveModule('tasks')}
            className={`flex flex-col items-center justify-center p-1.5 rounded-xl transition cursor-pointer ${
              activeModule === 'tasks'
                ? 'text-primary font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span className="text-[10px] mt-0.5 font-medium">Tasks</span>
          </button>

          {/* Center Plus Button */}
          <button
            onClick={openQuickAdd}
            className="flex items-center justify-center w-10 h-10 rounded-full bg-primary hover:bg-primary-hover text-white shadow-md shadow-blue-500/30 transition transform active:scale-90 cursor-pointer"
            aria-label="Quick Add"
          >
            <Plus className="w-5 h-5 stroke-[2.5]" />
          </button>

          {/* Journal */}
          <button
            onClick={() => setActiveModule('journal')}
            className={`flex flex-col items-center justify-center p-1.5 rounded-xl transition cursor-pointer ${
              activeModule === 'journal'
                ? 'text-primary font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span className="text-[10px] mt-0.5 font-medium">Journal</span>
          </button>

          {/* All Modules Drawer */}
          <button
            onClick={() => setIsMoreDrawerOpen(true)}
            className={`flex flex-col items-center justify-center p-1.5 rounded-xl transition cursor-pointer ${
              isMoreDrawerOpen
                ? 'text-primary font-bold'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Grid className="w-4 h-4" />
            <span className="text-[10px] mt-0.5 font-medium">Apps</span>
          </button>
        </nav>
      </div>

      {/* Full App Grid Drawer */}
      {isMoreDrawerOpen && (
        <div onClick={() => setIsMoreDrawerOpen(false)} className="lg:hidden fixed inset-0 z-50 bg-black/75 flex flex-col justify-end animate-fadeIn">
          <div onClick={(e) => e.stopPropagation()} className="bg-card rounded-t-3xl p-5 max-h-[80vh] overflow-y-auto border-t border-border shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-card-foreground">Apps</h3>
              <button
                onClick={() => setIsMoreDrawerOpen(false)}
                aria-label="Close apps"
                className="p-1.5 rounded-full bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-x-2 gap-y-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              {apps.map((app, index) => {
                const isActive = activeModule === app.id;
                return (
                  <button
                    key={app.id}
                    onClick={() => {
                      setActiveModule(app.id);
                      setIsMoreDrawerOpen(false);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className="group flex flex-col items-center gap-1.5 cursor-pointer"
                  >
                    <span
                      style={{
                        background: `linear-gradient(145deg, ${app.color}59, ${app.color}26)`,
                        borderColor: `${app.color}66`,
                      }}
                      className={`w-16 h-16 rounded-[20px] border flex items-center justify-center transition active:scale-90 ${
                        isActive ? 'ring-2 ring-primary ring-offset-2 ring-offset-card' : ''
                      }`}
                    >
                      {/* All icons are one small image, so they show together */}
                      <span
                        aria-hidden
                        className="w-12 h-12 bg-no-repeat"
                        style={{
                          backgroundImage: `url(${appIcons.src})`,
                          backgroundSize: '400% 300%',
                          backgroundPosition: `${(index % 4) * (100 / 3)}% ${Math.floor(index / 4) * 50}%`,
                        }}
                      />
                    </span>
                    <span className={`text-[11px] truncate w-full text-center ${isActive ? 'font-bold text-primary' : 'font-medium text-card-foreground'}`}>
                      {app.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
