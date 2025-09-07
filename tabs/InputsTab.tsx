import React, { useState } from 'react';
import FileUpload from '../components/FileUpload';
import Button from '../components/Button';
import type { DesignCuesJSON } from '../types';

interface InputsTabProps {
  onParse: (files: { [key: string]: File | null }) => void;
  designCues: string;
  setDesignCues: (cues: string) => void;
  objectsJson: any[] | null;
  layoutMetaJson: object | null;
  onNormalizeDesignCues: () => void;
  onFixDesignCuesJson: () => void;
  designCuesJson: DesignCuesJSON | null;
  rawDesignCuesJsonText: string | null;
  loading: boolean;
}

const JsonErrorBox: React.FC<{ onFix: () => void, rawText: string, loading: boolean }> = ({onFix, rawText, loading}) => (
    <div className="mt-4 p-4 bg-amber-50 border border-amber-300 rounded-lg">
        <h4 className="font-semibold text-amber-800">JSON Parsing Failed</h4>
        <p className="text-sm text-amber-700">The AI model returned text that could not be parsed as JSON. You can try asking the AI to fix it.</p>
        <pre className="text-xs bg-white p-2 rounded-md mt-2 max-h-40 overflow-auto">{rawText}</pre>
        <Button onClick={onFix} loading={loading} className="mt-2" variant="secondary">Fix JSON</Button>
    </div>
);

const InputsTab: React.FC<InputsTabProps> = ({ 
    onParse, 
    designCues, 
    setDesignCues, 
    objectsJson, 
    layoutMetaJson,
    onNormalizeDesignCues,
    onFixDesignCuesJson,
    designCuesJson,
    rawDesignCuesJsonText,
    loading
}) => {
  const [files, setFiles] = useState<{ [key: string]: File | null }>({
    inp_narrative: null,
    inp_objects_csv: null,
    inp_floorplan: null,
    inp_layout_meta: null,
  });

  const handleFileChange = (id: string, file: File | null) => {
    setFiles(prev => ({ ...prev, [id]: file }));
  };
  
  const Preview: React.FC<{title: string; data: any}> = ({title, data}) => (
    <div className="mt-4">
        <h4 className="font-semibold text-slate-700">{title}</h4>
        <pre className="text-xs bg-slate-100 p-2 rounded-md mt-1 max-h-40 overflow-auto">
            {JSON.stringify(data, null, 2)}
        </pre>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <FileUpload id="inp_narrative" label="Narrative" accept=".md,.txt,.docx" onChange={(f) => handleFileChange('inp_narrative', f)} />
        <FileUpload id="inp_objects_csv" label="Objects CSV" accept=".csv" onChange={(f) => handleFileChange('inp_objects_csv', f)} />
        <FileUpload id="inp_floorplan" label="Floorplan Image" accept=".png,.jpg,.jpeg" onChange={(f) => handleFileChange('inp_floorplan', f)} />
        <FileUpload id="inp_layout_meta" label="Layout Meta (optional)" accept=".json" onChange={(f) => handleFileChange('inp_layout_meta', f)} />
      </div>
      
      <div className="pt-4 border-t border-slate-200">
        <Button onClick={() => onParse(files)}>1. Parse Inputs</Button>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
            {objectsJson && <Preview title="Objects Preview (first 3)" data={objectsJson.slice(0,3)} />}
            {layoutMetaJson && Object.keys(layoutMetaJson).length > 0 && <Preview title="Layout Meta Preview" data={layoutMetaJson} />}
        </div>
      </div>
      
      <div className="pt-4 border-t border-slate-200">
        <label htmlFor="inp_design_cues" className="block text-sm font-medium text-slate-700">Design Cues (Natural Language or JSON)</label>
        <textarea
          id="inp_design_cues"
          rows={10}
          className="mt-1 block w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm font-mono"
          value={designCues}
          onChange={(e) => setDesignCues(e.target.value)}
        />
        <Button onClick={onNormalizeDesignCues} loading={loading} className="mt-2">2. Normalize Design Cues</Button>
        {rawDesignCuesJsonText && <JsonErrorBox onFix={onFixDesignCuesJson} rawText={rawDesignCuesJsonText} loading={loading} />}
        {designCuesJson && !rawDesignCuesJsonText && <Preview title="Normalized Design Cues" data={designCuesJson} />}
      </div>
    </div>
  );
};

export default InputsTab;