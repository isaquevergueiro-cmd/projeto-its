import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { Globe, FileText } from 'lucide-react';

export const ProcessNode = ({ id, data, selected }: any) => {
  const isExternal = data.isExternal;
  const isIntersetorial = data.intersetorial;
  const setorCor = data.setores?.cor || '#64748b';

  const cardClasses = `group rounded-2xl w-[300px] h-[105px] flex flex-col relative bg-white shadow-[0_5px_15px_-3px_rgba(0,0,0,0.05),0_4px_6px_-2px_rgba(0,0,0,0.025)] border border-slate-200/80 hover:shadow-[0_15px_30px_-5px_rgba(0,0,0,0.08)] transition-shadow duration-300
    ${selected ? 'ring-2 ring-blue-500 shadow-[0_0_0_4px_rgba(59,130,246,0.15)] z-50 border-blue-500' : ''}
    ${isExternal ? 'opacity-60 hover:opacity-100 bg-slate-50 grayscale-[30%]' : ''} 
    ${isIntersetorial && !selected ? 'ring-1 ring-purple-100 shadow-[0_0_20px_-5px_rgba(168,85,247,0.15)] border-purple-200' : ''}`;

  return (
    <div className={cardClasses}>
      <Handle type="target" position={Position.Left} className="w-2.5 h-6 rounded-full bg-white border-2 border-slate-300 shadow-sm -ml-1.5 transition-colors group-hover:border-blue-400 group-hover:bg-blue-50" />
      
      <div className="absolute top-0 inset-x-0 h-1.5 rounded-t-2xl opacity-90 transition-opacity" style={{ backgroundColor: setorCor }} />
      <div className="absolute top-0 inset-x-0 h-8 rounded-t-2xl opacity-10 pointer-events-none" style={{ backgroundImage: `linear-gradient(to bottom, ${setorCor}, transparent)` }} />

      <div className="p-3.5 pt-4 flex-1 flex flex-col justify-between overflow-hidden relative z-10">
        <div>
          <div className="flex items-center justify-between mb-0.5">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 truncate pr-2 group-hover:text-slate-600 transition-colors">
              {data.setores?.nome || 'Outro Setor'}
            </span>
            {isIntersetorial && (
              <div className="bg-purple-600 text-white p-1 rounded-sm shadow-sm" title="Intersetorial">
                <Globe size={10} className="shrink-0" />
              </div>
            )}
          </div>
          <h3 className="text-slate-900 font-extrabold text-[14px] leading-snug line-clamp-2" title={data.nome}>
            {data.nome}
          </h3>
        </div>

        <div className="flex items-center justify-between mt-2">
          {isExternal ? (
            <span className="text-[9px] font-black tracking-widest text-slate-400 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md uppercase">Vizinho</span>
          ) : (
            <div className="flex items-center gap-1.5 text-[10px] font-black text-slate-600 bg-slate-100/80 px-2 py-1 rounded-md border border-slate-200 group-hover:bg-blue-50 group-hover:text-blue-700 group-hover:border-blue-200 transition-all">
              <FileText size={12} strokeWidth={2.5} />
              {data.its?.length || 0} IT{data.its?.length !== 1 ? 's' : ''}
            </div>
          )}

          {data.nivel_criticidade && !isExternal && (
            <div className={`flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
              data.nivel_criticidade === 'alto' ? 'bg-red-50 text-red-600 border-red-100' :
              data.nivel_criticidade === 'medio' ? 'bg-orange-50 text-orange-600 border-orange-100' : 
              'bg-emerald-50 text-emerald-600 border-emerald-100'
            }`} title={`Criticidade: ${data.nivel_criticidade}`}>
              <div className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                data.nivel_criticidade === 'alto' ? 'bg-red-500' :
                data.nivel_criticidade === 'medio' ? 'bg-orange-500' : 'bg-emerald-500'
              }`} />
              {data.nivel_criticidade}
            </div>
          )}
        </div>
      </div>

      <Handle type="source" position={Position.Right} className="w-2.5 h-6 rounded-full bg-white border-2 border-slate-300 shadow-sm -mr-1.5 transition-colors group-hover:border-blue-400 group-hover:bg-blue-50" />
    </div>
  );
};
