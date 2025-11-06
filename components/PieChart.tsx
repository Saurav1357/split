'use client';

import React from 'react';

type PieChartDatum = {
  label: string;
  value: number;
  color?: string;
};

interface PieChartProps {
  data: PieChartDatum[];
  currencySymbol?: string;
  size?: number;
}

const DEFAULT_COLORS = [
  '#7c3aed',
  '#f97316',
  '#10b981',
  '#ec4899',
  '#0ea5e9',
  '#facc15',
];

export default function PieChart({
  data,
  currencySymbol = '₹',
  size = 180,
}: PieChartProps) {
  const total = data.reduce((sum, datum) => sum + datum.value, 0);

  if (!data.length || total <= 0) {
    return null;
  }

  let cumulativePercentage = 0;
  const gradientSegments = data.map((datum, index) => {
    const percentage = (datum.value / total) * 100;
    const start = cumulativePercentage;
    cumulativePercentage += percentage;
    const end = cumulativePercentage;
    const color = datum.color ?? DEFAULT_COLORS[index % DEFAULT_COLORS.length];
    return `${color} ${start}% ${end}%`;
  });

  const chartStyle: React.CSSProperties = {
    width: size,
    height: size,
    borderRadius: '50%',
    background: `conic-gradient(${gradientSegments.join(', ')})`,
  };

  return (
    <div className="flex flex-col md:flex-row items-center gap-6">
      <div
        className="relative flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <div style={chartStyle} aria-hidden className="shadow-md" />
        <div className="absolute flex flex-col items-center text-center">
          <span className="text-xs text-gray-500">Total owed</span>
          <span className="text-lg font-semibold text-gray-800">
            {currencySymbol}
            {total.toFixed(2)}
          </span>
        </div>
      </div>

      <ul className="space-y-2 text-sm">
        {data.map((datum, index) => {
          const color = datum.color ?? DEFAULT_COLORS[index % DEFAULT_COLORS.length];
          const percentage = ((datum.value / total) * 100).toFixed(2);
          return (
            <li key={`${datum.label}-${index}`} className="flex items-center gap-3">
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: color }}
                aria-hidden
              />
              <div>
                <span className="font-medium text-gray-800">{datum.label}</span>
                <span className="ml-2 text-gray-600">
                  {currencySymbol}
                  {datum.value.toFixed(2)} ({percentage}%)
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

