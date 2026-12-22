'use client';

import React from 'react';

interface ModuleContainerProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Standardized High-Order Layout Wrapper for all 12 modules.
 * Side and top padding come from <main>. Up to 1280px wide, so a wide screen
 * (or a collapsed sidebar) gets used instead of leaving big empty margins.
 */
export function ModuleContainer({ children, className = '' }: ModuleContainerProps) {
  return (
    <div className={`w-full max-w-7xl mx-auto px-0 sm:px-2 pt-0 space-y-3 sm:space-y-4 pb-24 sm:pb-28 lg:pb-12 animate-fadeIn transition-all ${className}`}>
      {children}
    </div>
  );
}

/**
 * Higher Order Component (HOC) version for wrapping module components.
 */
export function withModuleLayout<P extends object>(Component: React.ComponentType<P>) {
  return function WrappedWithModuleLayout(props: P) {
    return (
      <ModuleContainer>
        <Component {...props} />
      </ModuleContainer>
    );
  };
}
