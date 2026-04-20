/**
 * SpotlightCard — Aceternity UI "Card Spotlight" 风格
 * 原理：监听 mousemove，将鼠标相对位置转为 radial-gradient 光晕叠加
 * 纯 React + 原生 CSS，无外部依赖
 */
import { useRef, useState, type ReactNode } from 'react';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  spotlightColor?: string;
  /** 是否使用流光边框（仅 AI 卡和强调卡使用） */
  glowBorder?: boolean;
}

export function SpotlightCard({
  children,
  className = '',
  spotlightColor = 'rgba(0, 245, 255, 0.06)',
  glowBorder = false,
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [spotlightStyle, setSpotlightStyle] = useState<React.CSSProperties>({});

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setSpotlightStyle({
      background: `radial-gradient(350px circle at ${x}px ${y}px, ${spotlightColor}, transparent 70%)`,
      opacity: 1,
    });
  };

  const handleMouseLeave = () => {
    setSpotlightStyle({ opacity: 0 });
  };

  return (
    <div
      ref={cardRef}
      className={`spotlight-card${glowBorder ? ' glow-border' : ''} ${className}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {/* 追光层 */}
      <div
        className="spotlight-overlay"
        style={{ ...spotlightStyle, transition: 'opacity 300ms ease' }}
        aria-hidden="true"
      />
      {/* 内容 */}
      <div className="spotlight-content">{children}</div>
    </div>
  );
}
