/**
 * ScanBackground — Aceternity UI "BackgroundBeams" 风格
 * 纯 CSS 实现：三层斜向光束 + 网格线背景，固定定位在页面底层
 * 不使用 canvas 或 JS 动画，保证零性能开销
 */
export function ScanBackground() {
  return (
    <div className="scan-bg" aria-hidden="true">
      {/* 网格层 */}
      <div className="scan-bg__grid" />
      {/* 光束层 */}
      <div className="scan-bg__beam scan-bg__beam--1" />
      <div className="scan-bg__beam scan-bg__beam--2" />
      <div className="scan-bg__beam scan-bg__beam--3" />
      {/* 顶部晕染 */}
      <div className="scan-bg__vignette" />
    </div>
  );
}
