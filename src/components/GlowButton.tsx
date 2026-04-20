/**
 * GlowButton — Aceternity UI "HoverBorderGradient" 风格
 * 原理：CSS @property --angle + conic-gradient 旋转动画实现流光边框
 * 使用 ::before 作为旋转渐变层，::after 作为内部遮罩
 */
import type { ReactNode, ButtonHTMLAttributes } from 'react';

interface GlowButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  loading?: boolean;
}

export function GlowButton({ children, loading = false, disabled, className = '', ...props }: GlowButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`glow-btn${loading ? ' glow-btn--loading' : ''} ${className}`}
      aria-busy={loading}
    >
      <span className="glow-btn__inner">
        {loading ? (
          <>
            <span className="glow-btn__spinner" aria-hidden="true" />
            <span>扫描中...</span>
          </>
        ) : (
          children
        )}
      </span>
    </button>
  );
}
