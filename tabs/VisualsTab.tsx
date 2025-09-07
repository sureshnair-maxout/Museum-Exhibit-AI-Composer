import React, { useState } from 'react';
import Button from '../components/Button';

interface EditedImage {
  prompt: string;
  image: string;
}

interface VisualsTabProps {
  onGenerateBase: () => void;
  onGenerateSequence: () => void;
  onApplyNextEdit: () => void;
  onApplyAllEdits: () => void;
  onApplyCustomEdit: (prompt: string) => void;
  baseImage: string | null;
  editedImages: EditedImage[];
  editSequence: string;
  setEditSequence: (seq: string) => void;
  currentEditStep: number;
  loading: { baseImage: boolean; editImage: boolean; editSequence: boolean };
  imageCallsUsed: number;
}

const VisualsTab: React.FC<VisualsTabProps> = ({
  onGenerateBase,
  onGenerateSequence,
  onApplyNextEdit,
  onApplyAllEdits,
  onApplyCustomEdit,
  baseImage,
  editedImages,
  editSequence,
  setEditSequence,
  currentEditStep,
  loading,
  imageCallsUsed,
}) => {
  const [customEditPrompt, setCustomEditPrompt] = useState('');
  const lastImage = editedImages.length > 0 ? editedImages[editedImages.length - 1].image : baseImage;
  const editSequenceLines = editSequence.split('\n').filter(line => line.trim() !== '');

  return (
    <div className="space-y-8">
      {/* 4A. Base Render */}
      <section>
        <h3 className="text-lg font-semibold text-slate-800 mb-2">4A. Base Render</h3>
        <Button onClick={onGenerateBase} loading={loading.baseImage} disabled={imageCallsUsed >= 10 || !!baseImage}>
          Generate Base Interior
        </Button>
        <div className="mt-4 p-4 border-2 border-dashed border-slate-300 rounded-lg min-h-[200px] flex items-center justify-center bg-slate-50">
          {baseImage ? (
            <img src={baseImage} alt="Base render" className="max-w-full max-h-96 rounded" />
          ) : (
            <p className="text-slate-500">Base interior render will appear here.</p>
          )}
        </div>
      </section>

      {/* 4B. Guided Edit Sequence */}
      <section>
        <h3 className="text-lg font-semibold text-slate-800 mb-2">4B. Guided Edit Sequence</h3>
        <div className="mb-2">
            <Button onClick={onGenerateSequence} loading={loading.editSequence} disabled={!baseImage || loading.editSequence}>
              Generate Guided Sequence
            </Button>
        </div>
        <textarea
          rows={8}
          className="block w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm font-mono"
          value={editSequence}
          onChange={(e) => setEditSequence(e.target.value)}
          placeholder="Generate or paste a multi-line edit sequence here..."
        />
        <div className="mt-2">
            <p className="text-sm text-slate-600">Next step ({currentEditStep + 1}/{editSequenceLines.length}): <span className="font-mono bg-slate-100 p-1 rounded">{editSequenceLines[currentEditStep] || 'End of sequence'}</span></p>
        </div>
        <div className="flex space-x-2 mt-2">
            <Button onClick={onApplyNextEdit} loading={loading.editImage} disabled={imageCallsUsed >= 10 || !baseImage || currentEditStep >= editSequenceLines.length}>
              Apply Next Edit
            </Button>
            <Button onClick={onApplyAllEdits} loading={loading.editImage} disabled={imageCallsUsed >= 10 || !baseImage || currentEditStep >= editSequenceLines.length} variant="secondary">
              Apply All Edits
            </Button>
        </div>
      </section>
      
       {/* 4C. One-off Edit */}
      <section>
        <h3 className="text-lg font-semibold text-slate-800 mb-2">4C. One-off Edit</h3>
         <input
          type="text"
          value={customEditPrompt}
          onChange={(e) => setCustomEditPrompt(e.target.value)}
          placeholder="Enter a custom edit instruction..."
          className="block w-full rounded-md border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
        />
        <Button onClick={() => onApplyCustomEdit(customEditPrompt)} loading={loading.editImage} disabled={imageCallsUsed >= 10 || !lastImage || !customEditPrompt} className="mt-2">
          Apply Custom Edit
        </Button>
      </section>

      {/* Edits Gallery */}
      <section>
        <h3 className="text-lg font-semibold text-slate-800 mb-2">Edits Gallery</h3>
        {editedImages.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {editedImages.map((edit, index) => (
              <div key={index} className="border rounded-lg overflow-hidden shadow">
                <img src={edit.image} alt={`Edit ${index + 1}: ${edit.prompt}`} className="w-full h-auto object-cover" />
                 <p className="text-xs p-2 bg-slate-50 text-slate-600">Edit {index+1}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-500">Edited images will appear here.</p>
        )}
      </section>
    </div>
  );
};

export default VisualsTab;