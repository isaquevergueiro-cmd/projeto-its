import React from 'react';
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath } from '@xyflow/react';
import { Clock } from 'lucide-react';

export const PendingEdge = ({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, markerEnd, data }: any) => {
  const [edgePath, labelX, labelY] = getSmoothStepPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });
  const isAdd = data.tipo_acao === 'adicionar';
  const color = isAdd ? '#10b981' : '#ef4444'; 

  return (
    <>
      <BaseEdge path={edgePath} markerEnd={markerEnd} style={{ ...style, stroke: color, strokeWidth: 2, strokeDasharray: '6,6' }} className="animate-flow" />
      <EdgeLabelRenderer>
        <div style={{ position: 'absolute', transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`, pointerEvents: 'all' }} className="nodrag nopan">
          <div className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider text-white shadow-md flex items-center gap-1 ${isAdd ? 'bg-emerald-500' : 'bg-red-500'}`}>
            <Clock size={10} className="animate-pulse" /> {isAdd ? 'Aprovação Adição' : 'Aprovação Remoção'}
          </div>
        </div>
      </EdgeLabelRenderer>
    </>
  );
};
