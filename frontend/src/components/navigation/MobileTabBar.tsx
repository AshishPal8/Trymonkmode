'use client';

import React, { useState } from 'react';
import Image from 'next/image';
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
  const apps: { id: ActiveModuleId; label: string }[] = [
    { id: 'calendar', label: 'Calendar' },
    { id: 'matrix', label: 'Matrix' },
    { id: 'goals', label: 'Goals' },
    { id: 'pomodoro', label: 'Focus' },
    { id: 'habits', label: 'Habits' },
    { id: 'notes', label: 'Notes' },
    { id: 'bookmarks', label: 'Resources' },
    { id: 'finance', label: 'Finance' },
    { id: 'analytics', label: 'Analytics' },
    { id: 'leaderboard', label: 'Leaderboard' },
    { id: 'challenges', label: 'Challenges' },
    { id: 'groups', label: 'Groups' },
  ];

  return (
    <>
      {/* Floating Bottom Nav (iOS Dock Look with Solid Liquid Glass Backdrop) */}
      <div className="lg:hidden fixed bottom-3 inset-x-3 z-40">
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
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex flex-col justify-end animate-fadeIn">
          <div className="ios-card rounded-t-3xl p-5 max-h-[80vh] overflow-y-auto border-t border-border shadow-2xl space-y-4">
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
              {apps.map((app) => {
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
                      className={`w-16 h-16 rounded-[20px] flex items-center justify-center transition active:scale-90 ${
                        isActive ? 'bg-primary/15 ring-2 ring-primary/50' : 'bg-muted/50 group-hover:bg-muted'
                      }`}
                    >
                      <Image src={`/app-icons/${app.id}.webp`} alt="" width={48} height={48} className="w-12 h-12 object-contain drop-shadow-sm" />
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
