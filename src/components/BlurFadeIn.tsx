/**
 * BlurFadeIn — Aceternity UI "BlurFade" 风格
 * stagger 淡入动效包装器：opacity 0→1 + blur 8px→0 + translateY 12px→0
 */
import type { ReactNode, CSSProperties } from 'react';

interface BlurFadeInProps {
  children: ReactNode;
  /** 动效延迟 ms */
  delay?: number;
  className?: string;
}

export function BlurFadeIn({ children, delay = 0, className = '' }: BlurFadeInProps) {
  const style: CSSProperties = {
    animationDelay: `${delay}ms`,
  };

  return (
    <div className={`blur-fade-in ${className}`} style={style}>
      {children}
    </div>
  );
}
