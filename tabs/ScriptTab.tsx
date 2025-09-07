
import React from 'react';
import Button from '../components/Button';
import MarkdownPreview from '../components/MarkdownPreview';

interface ScriptTabProps {
  onGenerate: (regenerate?: boolean) => void;
  scriptMd: string | null;
  loading: boolean;
}

const ScriptTab: React.FC<ScriptTabProps> = ({ onGenerate, scriptMd, loading }) => {
  return (
    <div>
      <div className="flex space-x-4 mb-4">
        <Button onClick={() => onGenerate()} disabled={!!scriptMd || loading} loading={loading}>
          {scriptMd ? 'Script Generated' : 'Generate Script'}
        </Button>
        {scriptMd && (
          <Button onClick={() => onGenerate(true)} disabled={loading} loading={loading} variant="secondary">
            Regenerate
          </Button>
        )}
      </div>
      {scriptMd ? (
        <MarkdownPreview content={scriptMd} />
      ) : (
        <div className="text-center text-slate-500 p-8 border-2 border-dashed border-slate-300 rounded-lg">
          <p>Generate the script to see the ICOM-compliant output here.</p>
        </div>
      )}
    </div>
  );
};

export default ScriptTab;
