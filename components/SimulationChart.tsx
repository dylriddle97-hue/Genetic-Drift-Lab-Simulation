import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, ReferenceArea } from 'recharts';
import { GenerationData, ALLELE_A, SimulationConfig } from '../types';

interface SimulationChartProps {
  data: GenerationData[];
  config: SimulationConfig;
}

export const SimulationChart: React.FC<SimulationChartProps> = ({ data, config }) => {
  return (
    <div className="w-full h-full min-h-0 bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col">
      <h3 className="text-sm font-semibold text-slate-500 mb-2 uppercase tracking-wider shrink-0">
        Allele Frequency & Population Events
      </h3>
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis 
              dataKey="generation" 
              label={{ value: 'Generation', position: 'insideBottomRight', offset: -5 }} 
              domain={[0, 'auto']}
              allowDecimals={false}
              stroke="#64748b"
              tick={{fontSize: 12}}
            />
            <YAxis 
              domain={[0, 1]} 
              label={{ value: 'Freq', angle: -90, position: 'insideLeft' }} 
              stroke="#64748b"
              tick={{fontSize: 12}}
            />
            <Tooltip 
              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              itemStyle={{ color: '#1e293b', fontWeight: 600 }}
              labelFormatter={(label) => `Gen: ${label}`}
            />
            
            <ReferenceLine y={1} stroke="#94a3b8" strokeDasharray="3 3" />
            <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="3 3" />

            {/* Visualizer for Bottleneck Event */}
            {config.scenario === 'BOTTLENECK' && config.bottleneckGen && (
               <ReferenceArea 
                 x1={config.bottleneckGen} 
                 x2={config.bottleneckGen + 3} 
                 strokeOpacity={0.3}
                 fill="#fee2e2" 
                 fillOpacity={0.6}
                 label={{ value: "Flash Flood", position: 'insideTop', fill: '#dc2626', fontSize: 12, fontWeight: 'bold' }}
               />
            )}

            {/* Visualizer for Founder Event */}
            {config.scenario === 'FOUNDER' && (
               <ReferenceLine x={0} stroke="#d97706" strokeDasharray="3 3" label={{ value: "Arrival", position: 'insideTopLeft', fill: '#d97706', fontSize: 10, fontWeight: 'bold' }} />
            )}

            <Line 
              type="monotone" 
              dataKey="frequencyA" 
              stroke={ALLELE_A.hex} 
              strokeWidth={3} 
              dot={false} 
              animationDuration={300}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};