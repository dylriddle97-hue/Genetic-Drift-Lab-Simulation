import React, { useMemo } from 'react';
import { Bug, Fish, Bird, Info } from 'lucide-react';
import { ALLELE_A, ALLELE_B, ScenarioType } from '../types';
import { generateInitialPopulation } from '../utils/simulationLogic';

interface PopulationGridProps {
  size: number;
  freqA: number;
  isAnimating: boolean;
  scenario: ScenarioType;
}

export const PopulationGrid: React.FC<PopulationGridProps> = ({ size, freqA, isAnimating, scenario }) => {
  // Generate the visual representation of the population
  const individuals = useMemo(() => {
    return generateInitialPopulation(size, freqA);
  }, [size, freqA]);

  // Determine Theme based on Scenario
  const theme = useMemo(() => {
    switch (scenario) {
      case 'BOTTLENECK':
        return {
          Icon: Fish,
          bg: 'bg-sky-50',
          border: 'border-sky-200',
          text: 'text-sky-900',
          label: 'Lake Population (Fish)'
        };
      case 'FOUNDER':
        return {
          Icon: Bird,
          bg: 'bg-amber-50',
          border: 'border-amber-200',
          text: 'text-amber-900',
          label: 'Island Colony (Birds)'
        };
      case 'DRIFT':
      default:
        return {
          Icon: Bug,
          bg: 'bg-emerald-50',
          border: 'border-emerald-200',
          text: 'text-emerald-900',
          label: 'Meadow Population (Beetles)'
        };
    }
  }, [scenario]);

  // Dynamic sizing for dramatic effect:
  // When population is small (e.g., survivors), make them HUGE to emphasize importance.
  const iconSizeClass = size <= 10 ? 'w-10 h-10 sm:w-12 sm:h-12' : size <= 50 ? 'w-6 h-6' : 'w-4 h-4';
  const gridGapClass = size <= 10 ? 'gap-3' : size <= 50 ? 'gap-2' : 'gap-1';

  // Limit visuals if N is extremely large (though logic caps at 100 usually)
  const displayLimit = 200;
  const displayedIndividuals = individuals.slice(0, displayLimit);
  const remaining = Math.max(0, size - displayLimit);

  // Calculate percentages for the bar
  const pctA = (freqA * 100).toFixed(1);
  const pctB = ((1 - freqA) * 100).toFixed(1);

  return (
    <div className={`w-full ${theme.bg} p-4 rounded-2xl shadow-sm border-2 ${theme.border} flex flex-col h-full min-h-0`}>
      
      {/* Header */}
      <div className="flex justify-between items-center mb-2 shrink-0">
        <h3 className={`font-bold ${theme.text} uppercase tracking-wider flex items-center gap-2`}>
          <theme.Icon className="w-5 h-5" /> {theme.label}
        </h3>
        <div className="text-xs font-semibold bg-white/60 px-2 py-1 rounded text-slate-500 border border-slate-100">
          N = {size}
        </div>
      </div>

      {/* The Critter Grid - Scrollable Area */}
      <div className={`flex-1 flex flex-wrap ${gridGapClass} justify-center items-center content-start overflow-y-auto custom-scrollbar p-2 transition-all duration-500`}>
        {displayedIndividuals.map((type, idx) => (
          <div
            key={`${idx}-${type}`} // Key includes type to force re-render animation on change if needed
            className={`
              transition-all duration-300 transform
              ${type === 'A' ? 'text-red-500 drop-shadow-sm' : 'text-blue-500 drop-shadow-sm'}
              ${isAnimating ? 'scale-90 opacity-80 blur-[0.5px]' : 'scale-100 opacity-100'}
            `}
            title={`Individual ${idx + 1}: ${type === 'A' ? ALLELE_A.name : ALLELE_B.name}`}
          >
            <theme.Icon 
              className={`${iconSizeClass} fill-current ${type === 'A' ? 'stroke-red-700' : 'stroke-blue-700'}`} 
              strokeWidth={2.5}
            />
          </div>
        ))}
        {remaining > 0 && (
          <div className="text-xs text-slate-400 font-medium px-2">
            +{remaining} more...
          </div>
        )}
      </div>

      {/* Visual Gene Pool Bar */}
      <div className="mt-2 shrink-0 bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex justify-between text-xs font-bold text-slate-500 mb-1 uppercase">
           <span>Gene Pool Ratio</span>
           <span><Info className="w-3 h-3 inline mr-1"/>Current Generation</span>
        </div>
        
        {/* The Bar */}
        <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden flex border border-slate-300 relative">
          <div 
            style={{ width: `${pctA}%` }} 
            className={`${ALLELE_A.tailwind} h-full transition-all duration-500 flex items-center justify-center`}
          >
            {freqA > 0.1 && <span className="text-[10px] font-bold text-white drop-shadow-md">{pctA}%</span>}
          </div>
          <div 
            style={{ width: `${pctB}%` }} 
            className={`${ALLELE_B.tailwind} h-full transition-all duration-500 flex items-center justify-center`}
          >
            {(1 - freqA) > 0.1 && <span className="text-[10px] font-bold text-white drop-shadow-md">{pctB}%</span>}
          </div>
        </div>

        {/* Legend */}
        <div className="flex justify-between items-center mt-2 text-xs">
          <div className="flex items-center gap-1">
             <div className={`w-2 h-2 rounded-full ${ALLELE_A.tailwind}`}></div>
             <span className="text-slate-700 font-semibold">{ALLELE_A.name}</span>
          </div>
          <div className="flex items-center gap-1">
             <span className="text-slate-700 font-semibold">{ALLELE_B.name}</span>
             <div className={`w-2 h-2 rounded-full ${ALLELE_B.tailwind}`}></div>
          </div>
        </div>
      </div>

    </div>
  );
};