import React, { useState } from 'react';
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, useReactFlow } from '@xyflow/react';
import { Trash2 } from 'lucide-react';

export const DeletableEdge = ({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, style, markerEnd, data }: any) => {
  const { setEdges } = useReactFlow();
  const [edgePath, labelX, labelY] = getSmoothStepPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition });
  const [isHovered, setIsHovered] = useState(false);

  return (
    <g onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)} className="cursor-pointer transition-all">
      <path d={edgePath} fill="none" stroke="transparent" strokeWidth={24} className="react-flow__edge-interaction" />
      <BaseEdge path={edgePath} markerEnd={markerEnd} style={{ ...style, stroke: isHovered ? '#ef4444' : style?.stroke || '#94a3b8', strokeWidth: isHovered ? 2.5 : style?.strokeWidth || 1.5 }} />
      
      {data?.canDelete && isHovered && (
        <EdgeLabelRenderer>
          <div style={{ position: 'absolute', transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`, pointerEvents: 'all' }} className="nodrag nopan animate-in fade-in zoom-in duration-200 z-50">
            <button
              className="w-7 h-7 bg-white hover:bg-red-500 text-red-500 hover:text-white rounded-full flex items-center justify-center shadow-lg ring-1 ring-slate-200 hover:ring-red-400 transition-all cursor-pointer hover:scale-110"
              onClick={(event) => {
                event.stopPropagation();
                setIsHovered(false);
                if (data.onDeleteRequest) {
                  data.onDeleteRequest(id);
                } else {
                  setEdges((edges) => edges.filter((e) => e.id !== id));
                  if (data.onDelete) data.onDelete();
                }
              }} title="Remover conexão">
               <Trash2 size={14} />
            </button>
          </div>
        </EdgeLabelRenderer>
      )}
    </g>
  );
};
