import * as echarts from 'echarts';
import { useEffect, useRef } from 'react';
import { useTheme } from '@/context/useTheme';
import { getChartThemeTokens } from '@/lib/chartTheme';

export function EChartBox({
  option,
  height = 320,
  ariaLabel,
}: {
  option: echarts.EChartsOption;
  height?: number;
  ariaLabel: string;
}) {
  const { resolvedTheme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el, undefined, { renderer: 'svg' });
    chartRef.current = chart;

    const ro = new ResizeObserver(() => {
      chart.resize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, [resolvedTheme]);

  useEffect(() => {
    if (!chartRef.current) return;
    const tokens = getChartThemeTokens(resolvedTheme);

    chartRef.current.setOption(
      {
        backgroundColor: 'transparent',
        animation: true,
        animationDuration: 600,
        animationDurationUpdate: 380,
        animationEasing: 'cubicOut',
        animationEasingUpdate: 'cubicInOut',
        textStyle: {
          color: tokens.textSecondary,
          fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
        },
        ...option,
      },
      { notMerge: true },
    );
  }, [option, resolvedTheme]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      style={{ height: `${height}px`, width: '100%' }}
    />
  );
}
