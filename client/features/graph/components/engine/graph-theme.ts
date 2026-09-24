import type { Theme } from 'reagraph';

export const crimeGraphTheme: Theme = {
  canvas: {
    background: '#090D16',
    fog: '#090D16',
  },
  node: {
    fill: '#3B82F6',
    activeFill: '#60A5FA',
    opacity: 0.95,
    selectedOpacity: 1,
    inactiveOpacity: 0.18,
    label: {
      color: '#E2E8F0',
      stroke: '#090D16',
      activeColor: '#38BDF8',
      backgroundColor: '#1E293B',
      backgroundOpacity: 0.85,
      padding: 3,
      radius: 4,
    },
    subLabel: {
      color: '#94A3B8',
      activeColor: '#CBD5E1',
    },
  },
  ring: {
    fill: '#38BDF8',
    activeFill: '#F43F5E',
  },
  edge: {
    fill: '#334155',
    activeFill: '#38BDF8',
    opacity: 0.65,
    selectedOpacity: 1,
    inactiveOpacity: 0.12,
    label: {
      color: '#94A3B8',
      stroke: '#090D16',
      activeColor: '#F8FAFC',
      fontSize: 8,
    },
  },
  arrow: {
    fill: '#475569',
    activeFill: '#38BDF8',
  },
  lasso: {
    background: 'rgba(56, 189, 248, 0.12)',
    border: '1px solid #38BDF8',
  },
};
