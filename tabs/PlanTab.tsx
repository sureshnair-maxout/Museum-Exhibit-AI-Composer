
import React from 'react';
import Button from '../components/Button';
import PlanRenderer from '../components/PlanRenderer';
import type { RoomJSON, PlacementJSON } from '../types';

interface PlanTabProps {
  onExtractRoom: () => void;
  onGeneratePlan: () => void;
  onFixRoomJson: () => void;
  onFixPlacementJson: () => void;
  floorplanUrl: string | null;
  roomJson: RoomJSON | null;
  rawRoomJsonText: string | null;
  placementJson: PlacementJSON | null;
  rawPlacementJsonText: string | null;
  loading: { room: boolean; placement: boolean };
}

const JsonErrorBox: React.FC<{ onFix: () => void, rawText: string, loading: boolean }> = ({onFix, rawText, loading}) => (
    <div className="mt-4 p-4 bg-amber-50 border border-amber-300 rounded-lg">
        <h4 className="font-semibold text-amber-800">JSON Parsing Failed</h4>
        <p className="text-sm text-amber-700">The AI model returned text that could not be parsed as JSON. You can try asking the AI to fix it.</p>
        <pre className="text-xs bg-white p-2 rounded-md mt-2 max-h-40 overflow-auto">{rawText}</pre>
        <Button onClick={onFix} loading={loading} className="mt-2" variant="secondary">Fix JSON</Button>
    </div>
);

const PlanTab: React.FC<PlanTabProps> = ({
  onExtractRoom,
  onGeneratePlan,
  onFixRoomJson,
  onFixPlacementJson,
  floorplanUrl,
  roomJson,
  rawRoomJsonText,
  placementJson,
  rawPlacementJsonText,
  loading,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Section 3A */}
      <section>
        <h3 className="text-lg font-semibold text-slate-800 mb-2">3A. Floorplan → Room JSON</h3>
        <Button onClick={onExtractRoom} loading={loading.room} disabled={!floorplanUrl || loading.room}>
          Extract Room JSON
        </Button>
        {floorplanUrl && (
          <div className="mt-4 border rounded-lg p-2 bg-slate-50">
            <img src={floorplanUrl} alt="Floorplan preview" className="max-w-full max-h-64 mx-auto" />
          </div>
        )}
        {rawRoomJsonText && <JsonErrorBox onFix={onFixRoomJson} rawText={rawRoomJsonText} loading={loading.room} />}
        {roomJson && !rawRoomJsonText && (
            <div className="mt-4">
                 <h4 className="font-semibold text-slate-700">Room JSON Output</h4>
                 <pre className="text-xs bg-slate-100 p-2 rounded-md mt-1 max-h-40 overflow-auto">
                    {JSON.stringify(roomJson, null, 2)}
                 </pre>
            </div>
        )}
      </section>

      {/* Section 3B */}
      <section>
        <h3 className="text-lg font-semibold text-slate-800 mb-2">3B. Narrative + Objects + Room → Placement Plan</h3>
        <Button onClick={onGeneratePlan} loading={loading.placement} disabled={!roomJson || loading.placement}>
          Generate Placement Plan
        </Button>
        {rawPlacementJsonText && <JsonErrorBox onFix={onFixPlacementJson} rawText={rawPlacementJsonText} loading={loading.placement} />}
        <div className="mt-4">
            <PlanRenderer roomJson={roomJson} placementJson={placementJson} />
        </div>
      </section>
    </div>
  );
};

export default PlanTab;
