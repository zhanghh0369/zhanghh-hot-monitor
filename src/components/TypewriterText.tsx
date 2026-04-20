/**
 * TypewriterText — Aceternity UI "TypewriterEffectSmooth" 风格
 * 逐字符显示 + 光标闪烁，完成后光标渐隐
 * 无外部依赖，纯 React Hooks 实现
 */
import { useState, useEffect } from 'react';

interface TypewriterTextProps {
  text: string;
  /** 每字符延迟 ms，默认 75 */
  charDelay?: number;
  /** 开始延迟 ms，默认 300 */
  startDelay?: number;
  className?: string;
}

export function TypewriterText({
  text,
  charDelay = 75,
  startDelay = 300,
  className = '',
}: TypewriterTextProps) {
  const [displayed, setDisplayed] = useState('');
  const [cursorVisible, setCursorVisible] = useState(true);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setDisplayed('');
    setDone(false);
    setCursorVisible(true);

    let index = 0;
    const startTimer = setTimeout(() => {
      const interval = setInterval(() => {
        index += 1;
        setDisplayed(text.slice(0, index));
        if (index >= text.length) {
          clearInterval(interval);
          setDone(true);
          // 2s 后光标渐隐
          setTimeout(() => setCursorVisible(false), 2000);
        }
      }, charDelay);
      return () => clearInterval(interval);
    }, startDelay);

    return () => clearTimeout(startTimer);
  }, [text, charDelay, startDelay]);

  return (
    <span className={`typewriter ${className}`} aria-label={text}>
      <span aria-hidden="true">{displayed}</span>
      <span
        className={`typewriter-cursor${done ? ' typewriter-cursor--fade' : ''}`}
        aria-hidden="true"
        style={{ opacity: cursorVisible ? 1 : 0 }}
      >
        |
      </span>
    </span>
  );
}
