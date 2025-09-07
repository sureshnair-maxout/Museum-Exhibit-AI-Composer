
import React from 'react';
import type { RoomJSON, PlacementJSON } from '../types';

interface PlanRendererProps {
  roomJson: RoomJSON | null;
  placementJson: PlacementJSON | null;
}

const PlanRenderer: React.FC<PlanRendererProps> = ({ roomJson, placementJson }) => {
  if (!roomJson) {
    return <div className="text-center text-slate-500 p-8 border-2 border-dashed border-slate-300 rounded-lg">No room data available to render plan.</div>;
  }

  const { dimensions_m, walls } = roomJson;
  const padding = 2; // in meters
  const width = dimensions_m.width + padding * 2;
  const height = dimensions_m.depth + padding * 2;

  const placements = placementJson?.placements || [];
  const flowPath = placementJson?.flow_path || [];

  const typeColorMap: { [key: string]: string } = {
    panel: 'fill-sky-500',
    object: 'fill-amber-500',
    case: 'fill-teal-500',
    screen: 'fill-indigo-500',
    projection: 'fill-purple-500',
  };

  return (
    <div className="w-full aspect-w-4 aspect-h-3 bg-slate-50 border border-slate-200 rounded-lg overflow-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
        <g transform={`translate(${padding}, ${padding})`}>
          {/* Walls */}
          {walls.map(wall => (
            <line
              key={wall.id}
              x1={wall.start[0]}
              y1={wall.start[1]}
              x2={wall.end[0]}
              y2={wall.end[1]}
              className="stroke-slate-800"
              strokeWidth="0.2"
            />
          ))}

          {/* Flow Path */}
          {flowPath.length > 1 && (
            <polyline
              points={flowPath.map(p => `${p[0]},${p[1]}`).join(' ')}
              className="fill-none stroke-indigo-400 stroke-dasharray-2 stroke-dashoffset-0"
              strokeWidth="0.15"
              strokeDasharray="0.3 0.3"
            />
          )}

          {/* Placements */}
          {placements.map((p, index) => {
            if (p.width_m && p.height_m) {
              return (
                <rect
                  key={index}
                  x={p.x_m}
                  y={p.y_m}
                  width={p.width_m}
                  height={p.height_m}
                  className={`${typeColorMap[p.type] || 'fill-slate-400'} opacity-80`}
                />
              );
            }
            return (
              <circle
                key={index}
                cx={p.x_m}
                cy={p.y_m}
                r="0.3"
                className={`${typeColorMap[p.type] || 'fill-slate-400'} opacity-80`}
              />
            );
          })}

          {/* Placement Labels */}
          {placements.map((p, index) => (
            <text
                key={`label-${index}`}
                x={p.x_m + (p.width_m ? p.width_m/2 : 0)}
                y={p.y_m + (p.height_m ? p.height_m/2 : 0.5)}
                fontSize="0.4"
                textAnchor="middle"
                className="fill-white font-sans"
            >
              {p.type.charAt(0).toUpperCase()}{index+1}
            </text>
          ))}
        </g>
      </svg>
    </div>
  );
};

export default PlanRenderer;
