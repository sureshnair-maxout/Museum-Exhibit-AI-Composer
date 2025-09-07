import React, { useState, useCallback } from 'react';
import { GoogleGenAI } from '@google/genai';
import { useSessionState } from './hooks/useSessionState';
import { fileToBase64 } from './utils/fileUtils';
import { parseCsv } from './utils/csvParser';
import InputsTab from './tabs/InputsTab';
import ScriptTab from './tabs/ScriptTab';
import PlanTab from './tabs/PlanTab';
import VisualsTab from './tabs/VisualsTab';
import ExportTab from './tabs/ExportTab';
import { geminiService } from './services/geminiService';
import type { RoomJSON, PlacementJSON, DesignCuesJSON } from './types';

const TABS = ['Inputs', 'Script (ICOM)', 'Plan', 'Visuals', 'Export'];

interface EditedImage {
  prompt: string;
  image: string;
}

// This component is defined outside App to prevent re-creation on re-renders
const TestDataPanel: React.FC = () => (
  <div className="bg-slate-200 p-4 rounded-lg mt-6 text-sm text-slate-700">
    <h3 className="font-semibold mb-2">Sample Data Guide</h3>
    <p>For testing, you can use files with these names:</p>
    <ul className="list-disc list-inside mt-1 space-y-1">
      <li><strong>Narrative:</strong> `narrative_coastal_heritage.md`</li>
      <li><strong>Objects CSV:</strong> `objects_coastal_heritage.csv`</li>
      <li><strong>Floorplan Image:</strong> `layout_floorplan.png`</li>
      <li><strong>Layout Meta (optional):</strong> `layout_meta.json`</li>
    </ul>
  </div>
);

export default function App() {
  const [activeTab, setActiveTab] = useState(TABS[0]);

  // State managed with session storage persistence
  const [narrativeText, setNarrativeText] = useSessionState<string | null>('narrativeText', null);
  const [objectsJson, setObjectsJson] = useSessionState<any[] | null>('objectsJson', null);
  const [floorplanFile, setFloorplanFile] = useSessionState<File | null>('floorplanFile', null);
  const [floorplanUrl, setFloorplanUrl] = useSessionState<string | null>('floorplanUrl', null);
  const [layoutMetaJson, setLayoutMetaJson] = useSessionState<object | null>('layoutMetaJson', null);
  const [designCues, setDesignCues] = useSessionState<string>(
    'designCues',
    JSON.stringify(
      {
        "style": "Modern white cube",
        "color_palette": ["#1F2937", "#334155", "#E5E7EB"],
        "min_clearance_m": 1.2,
        "interactive_pref": ["Projection mapping", "Touchscreen"]
      },
      null, 2
    )
  );
  const [designCuesJson, setDesignCuesJson] = useSessionState<DesignCuesJSON | null>('designCuesJson', null);
  const [rawDesignCuesJsonText, setRawDesignCuesJsonText] = useSessionState<string | null>('rawDesignCuesJsonText', null);


  const [scriptMd, setScriptMd] = useSessionState<string | null>('scriptMd', null);
  const [roomJson, setRoomJson] = useSessionState<RoomJSON | null>('roomJson', null);
  const [rawRoomJsonText, setRawRoomJsonText] = useSessionState<string | null>('rawRoomJsonText', null);
  const [placementJson, setPlacementJson] = useSessionState<PlacementJSON | null>('placementJson', null);
  const [rawPlacementJsonText, setRawPlacementJsonText] = useSessionState<string | null>('rawPlacementJsonText', null);

  const [baseImage, setBaseImage] = useSessionState<string | null>('baseImage', null);
  const [editedImages, setEditedImages] = useSessionState<EditedImage[]>('editedImages', []);
  const [editSequence, setEditSequence] = useSessionState<string>('editSequence', '');
  const [currentEditStep, setCurrentEditStep] = useSessionState<number>('currentEditStep', 0);


  const [apiCounters, setApiCounters] = useSessionState<{ text: number; image: number }>('apiCounters', { text: 0, image: 0 });
  const [loading, setLoading] = useState({ script: false, room: false, placement: false, baseImage: false, editImage: false, designCues: false, editSequence: false });
  const [error, setError] = useState<string | null>(null);

  const incrementTextCounter = () => setApiCounters(prev => ({ ...prev, text: prev.text + 1 }));
  const incrementImageCounter = () => setApiCounters(prev => ({ ...prev, image: prev.image + 1 }));
  
  // Initialize Gemini Service
  const [ai, setAi] = useState<GoogleGenAI | null>(null);
  React.useEffect(() => {
    // The API key is expected to be available as an environment variable.
    setAi(new GoogleGenAI({ apiKey: process.env.API_KEY! }));
  }, []);

  const handleParseInputs = useCallback(async (files: { [key: string]: File | null }) => {
    setError(null);
    try {
      if (files.inp_narrative) {
        const text = await files.inp_narrative.text();
        setNarrativeText(text);
      }
      if (files.inp_objects_csv) {
        const csvText = await files.inp_objects_csv.text();
        setObjectsJson(parseCsv(csvText));
      }
      if (files.inp_floorplan) {
        setFloorplanFile(files.inp_floorplan);
        const url = URL.createObjectURL(files.inp_floorplan);
        setFloorplanUrl(url);
      }
      if (files.inp_layout_meta) {
        const jsonText = await files.inp_layout_meta.text();
        setLayoutMetaJson(JSON.parse(jsonText));
      } else {
        setLayoutMetaJson({});
      }
    } catch (e: any) {
      setError(`Error parsing inputs: ${e.message}`);
    }
  }, [setNarrativeText, setObjectsJson, setFloorplanFile, setFloorplanUrl, setLayoutMetaJson]);

   const handleNormalizeDesignCues = useCallback(async () => {
    if (!ai || !designCues) {
        setError("Design cues text is missing.");
        return;
    }
    setLoading(prev => ({ ...prev, designCues: true }));
    setError(null);
    setRawDesignCuesJsonText(null);
    setDesignCuesJson(null);
    try {
        const objectIds = objectsJson?.map(obj => obj.object_id).filter(Boolean) || [];
        const result = await geminiService.normalizeDesignCues(ai, designCues, objectIds);
        incrementTextCounter();
        try {
            const parsedJson = JSON.parse(result);
            setDesignCuesJson(parsedJson);
        } catch (e) {
            setRawDesignCuesJsonText(result);
            setError("AI returned invalid JSON for design cues. You can try to fix it.");
        }
    } catch (e: any) {
        setError(`Design Cues Normalization Failed: ${e.message}`);
    } finally {
        setLoading(prev => ({ ...prev, designCues: false }));
    }
  }, [ai, designCues, objectsJson, setDesignCuesJson, setRawDesignCuesJsonText]);

  const handleFixDesignCuesJson = useCallback(async () => {
    if (!ai || !rawDesignCuesJsonText) return;
     setLoading(prev => ({ ...prev, designCues: true }));
     setError(null);
     try {
       const result = await geminiService.fixJson(ai, rawDesignCuesJsonText);
       incrementTextCounter();
       try {
         const parsedJson = JSON.parse(result);
         setDesignCuesJson(parsedJson);
         setRawDesignCuesJsonText(null); // Clear raw text on success
       } catch(e) {
         setRawDesignCuesJsonText(result); // Update with new potentially broken json
         setError("AI failed to fix JSON. Please review the structure.");
       }
     } catch(e: any) {
       setError(`Fixing Design Cues JSON failed: ${e.message}`);
     } finally {
        setLoading(prev => ({ ...prev, designCues: false }));
     }
  }, [ai, rawDesignCuesJsonText, setDesignCuesJson, setRawDesignCuesJsonText]);

  const handleGenerateScript = useCallback(async (regenerate = false) => {
    if (scriptMd && !regenerate) return;
    if (!ai || !narrativeText || !objectsJson || !designCuesJson) {
      setError("Missing inputs for script generation (Narrative, Objects, and Normalized Design Cues required).");
      return;
    }
    setLoading(prev => ({ ...prev, script: true }));
    setError(null);
    try {
      const result = await geminiService.generateScript(ai, narrativeText, objectsJson, designCuesJson);
      setScriptMd(result);
      incrementTextCounter();
    } catch (e: any) {
      setError(`Script Generation Failed: ${e.message}`);
    } finally {
      setLoading(prev => ({ ...prev, script: false }));
    }
  }, [ai, narrativeText, objectsJson, designCuesJson, scriptMd, setScriptMd]);

  const handleExtractRoomJson = useCallback(async () => {
    if (!ai || !floorplanFile) {
      setError("Missing floorplan image.");
      return;
    }
    setLoading(prev => ({ ...prev, room: true }));
    setError(null);
    setRawRoomJsonText(null);
    setRoomJson(null);
    try {
      const base64Image = await fileToBase64(floorplanFile);
      const result = await geminiService.extractRoomJson(ai, { mimeType: floorplanFile.type, data: base64Image }, layoutMetaJson || {});
      incrementTextCounter();
      try {
        const parsedJson = JSON.parse(result);
        setRoomJson(parsedJson);
      } catch (e) {
        setRawRoomJsonText(result);
        setError("AI returned invalid JSON for room plan. You can try to fix it manually or ask the AI to fix it.");
      }
    } catch (e: any) {
      setError(`Room JSON Extraction Failed: ${e.message}`);
    } finally {
      setLoading(prev => ({ ...prev, room: false }));
    }
  }, [ai, floorplanFile, layoutMetaJson, setRoomJson, setRawRoomJsonText]);

  const handleFixRoomJson = useCallback(async () => {
    if (!ai || !rawRoomJsonText) return;
     setLoading(prev => ({ ...prev, room: true }));
     setError(null);
     try {
       const result = await geminiService.fixJson(ai, rawRoomJsonText);
       incrementTextCounter();
       try {
         const parsedJson = JSON.parse(result);
         setRoomJson(parsedJson);
         setRawRoomJsonText(null); // Clear raw text on success
       } catch(e) {
         setRawRoomJsonText(result); // Update with new potentially broken json
         setError("AI failed to fix JSON. Please review the structure.");
       }
     } catch(e: any) {
       setError(`Fixing Room JSON failed: ${e.message}`);
     } finally {
        setLoading(prev => ({ ...prev, room: false }));
     }
  }, [ai, rawRoomJsonText, setRoomJson, setRawRoomJsonText]);


  const handleGeneratePlacementPlan = useCallback(async () => {
    if (!ai || !roomJson || !objectsJson || !designCuesJson) {
      setError("Missing inputs for placement plan generation (Room JSON, Objects, and Normalized Design Cues required).");
      return;
    }
    setLoading(prev => ({ ...prev, placement: true }));
    setError(null);
    setRawPlacementJsonText(null);
    setPlacementJson(null);

    try {
        const result = await geminiService.generatePlacementPlan(ai, roomJson, objectsJson, designCuesJson);
        incrementTextCounter();
        try {
            const parsedJson = JSON.parse(result);
            setPlacementJson(parsedJson);
        } catch (e) {
            setRawPlacementJsonText(result);
            setError("AI returned invalid JSON for placement plan. You can try to fix it.");
        }
    } catch (e: any) {
        setError(`Placement Plan Generation Failed: ${e.message}`);
    } finally {
        setLoading(prev => ({ ...prev, placement: false }));
    }
  }, [ai, roomJson, objectsJson, designCuesJson, setPlacementJson, setRawPlacementJsonText]);
    
  const handleFixPlacementJson = useCallback(async () => {
    if (!ai || !rawPlacementJsonText) return;
     setLoading(prev => ({ ...prev, placement: true }));
     setError(null);
     try {
       const result = await geminiService.fixJson(ai, rawPlacementJsonText);
       incrementTextCounter();
       try {
         const parsedJson = JSON.parse(result);
         setPlacementJson(parsedJson);
         setRawPlacementJsonText(null); // Clear raw text on success
       } catch(e) {
         setRawPlacementJsonText(result); // Update with new potentially broken json
         setError("AI failed to fix JSON. Please review the structure.");
       }
     } catch(e: any) {
       setError(`Fixing Placement JSON failed: ${e.message}`);
     } finally {
        setLoading(prev => ({ ...prev, placement: false }));
     }
  }, [ai, rawPlacementJsonText, setPlacementJson, setRawPlacementJsonText]);

  const handleGenerateBaseImage = useCallback(async () => {
    if (!ai || !roomJson) {
        setError("Room JSON is required to generate base image.");
        return;
    }
    if (apiCounters.image >= 10) {
        setError("Image generation limit reached for this session.");
        return;
    }
    setLoading(prev => ({ ...prev, baseImage: true }));
    setError(null);
    try {
        const result = await geminiService.generateBaseImage(ai, roomJson);
        setBaseImage(`data:image/png;base64,${result}`);
        incrementImageCounter();
    } catch (e: any) {
        setError(`Base Image Generation Failed: ${e.message}`);
    } finally {
        setLoading(prev => ({ ...prev, baseImage: false }));
    }
  }, [ai, roomJson, apiCounters.image, setBaseImage]);

  const handleGenerateEditSequence = useCallback(async () => {
    if (!ai || !placementJson || !designCuesJson) {
        setError("Placement Plan and Normalized Design Cues are required to generate the edit sequence.");
        return;
    }
    setLoading(prev => ({ ...prev, editSequence: true }));
    setError(null);
    try {
        const result = await geminiService.generateEditSequence(ai, placementJson, designCuesJson);
        setEditSequence(result);
        setCurrentEditStep(0); // Reset step counter when new sequence is generated
        incrementTextCounter();
    } catch (e: any) {
        setError(`Edit Sequence Generation Failed: ${e.message}`);
    } finally {
        setLoading(prev => ({ ...prev, editSequence: false }));
    }
  }, [ai, placementJson, designCuesJson, setEditSequence, setCurrentEditStep]);

  const handleImageEdit = useCallback(async (prompt: string) => {
    const lastImage = editedImages.length > 0 ? editedImages[editedImages.length - 1].image : baseImage;
    if (!ai || !lastImage) {
      setError("Base image or a previous edit is required.");
      return;
    }
    if (apiCounters.image >= 10) {
      setError("Image generation limit reached for this session.");
      return;
    }
    setLoading(prev => ({ ...prev, editImage: true }));
    setError(null);

    try {
      const result = await geminiService.editImage(ai, lastImage, prompt);
      setEditedImages(prev => [...prev, { prompt, image: `data:image/png;base64,${result}` }]);
      incrementImageCounter();
      return true; // Indicate success for sequence handler
    } catch (e: any) {
      setError(`Image Edit Failed: ${e.message}`);
      return false; // Indicate failure
    } finally {
      setLoading(prev => ({ ...prev, editImage: false }));
    }
  }, [ai, baseImage, editedImages, apiCounters.image, setEditedImages]);


  const handleApplyNextEdit = useCallback(async () => {
    const edits = editSequence.split('\n').filter(line => line.trim() !== '');
    if (currentEditStep >= edits.length) {
      setError("End of edit sequence.");
      return;
    }
    const prompt = edits[currentEditStep];
    const success = await handleImageEdit(prompt);
    if (success) {
      setCurrentEditStep(prev => prev + 1);
    }
  }, [editSequence, currentEditStep, handleImageEdit, setCurrentEditStep]);
  
  const handleApplyAllEdits = useCallback(async () => {
    setLoading(prev => ({ ...prev, editImage: true }));
    setError(null);

    const edits = editSequence.split('\n').filter(line => line.trim() !== '');
    const remainingEdits = edits.slice(currentEditStep);

    const lastImage = editedImages.length > 0 ? editedImages[editedImages.length - 1].image : baseImage;
    if (!lastImage) {
        setError("Base image is required to start editing.");
        setLoading(prev => ({ ...prev, editImage: false }));
        return;
    }

    let currentImage = lastImage;
    const newImageObjects: EditedImage[] = [];
    let editsAppliedCount = 0;

    for (const prompt of remainingEdits) {
        if (apiCounters.image + editsAppliedCount >= 10) {
            setError("Image generation limit reached during sequence.");
            break;
        }
        if (!ai) { 
            setError("AI not initialized"); 
            break; 
        }

        try {
            const result = await geminiService.editImage(ai, currentImage, prompt);
            currentImage = `data:image/png;base64,${result}`;
            newImageObjects.push({ prompt, image: currentImage });
            editsAppliedCount++;
        } catch (e: any) {
            setError(`Image Edit Failed during sequence on prompt "${prompt}": ${e.message}`);
            break;
        }
    }

    if (editsAppliedCount > 0) {
        setEditedImages(prev => [...prev, ...newImageObjects]);
        setCurrentEditStep(prev => prev + editsAppliedCount);
        setApiCounters(prev => ({ ...prev, image: prev.image + editsAppliedCount }));
    }

    setLoading(prev => ({ ...prev, editImage: false }));
  }, [ai, baseImage, editedImages, editSequence, currentEditStep, apiCounters.image]);


  const renderTabContent = () => {
    switch (activeTab) {
      case 'Inputs':
        return <InputsTab 
            onParse={handleParseInputs} 
            designCues={designCues} 
            setDesignCues={setDesignCues} 
            objectsJson={objectsJson} 
            layoutMetaJson={layoutMetaJson}
            onNormalizeDesignCues={handleNormalizeDesignCues}
            onFixDesignCuesJson={handleFixDesignCuesJson}
            designCuesJson={designCuesJson}
            rawDesignCuesJsonText={rawDesignCuesJsonText}
            loading={loading.designCues}
        />;
      case 'Script (ICOM)':
        return <ScriptTab onGenerate={handleGenerateScript} scriptMd={scriptMd} loading={loading.script} />;
      case 'Plan':
        return (
          <PlanTab
            onExtractRoom={handleExtractRoomJson}
            onGeneratePlan={handleGeneratePlacementPlan}
            onFixRoomJson={handleFixRoomJson}
            onFixPlacementJson={handleFixPlacementJson}
            floorplanUrl={floorplanUrl}
            roomJson={roomJson}
            rawRoomJsonText={rawRoomJsonText}
            placementJson={placementJson}
            rawPlacementJsonText={rawPlacementJsonText}
            loading={loading}
          />
        );
      case 'Visuals':
        return (
            <VisualsTab
                onGenerateBase={handleGenerateBaseImage}
                onGenerateSequence={handleGenerateEditSequence}
                onApplyNextEdit={handleApplyNextEdit}
                onApplyAllEdits={handleApplyAllEdits}
                onApplyCustomEdit={handleImageEdit}
                baseImage={baseImage}
                editedImages={editedImages}
                editSequence={editSequence}
                setEditSequence={setEditSequence}
                currentEditStep={currentEditStep}
                loading={loading}
                imageCallsUsed={apiCounters.image}
            />
        );
      case 'Export':
        return (
            <ExportTab 
                scriptMd={scriptMd}
                placementJson={placementJson}
                baseImage={baseImage}
                editedImages={editedImages}
            />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 font-sans">
      <div className="container mx-auto p-4 sm:p-6 lg:p-8">
        <header className="mb-6">
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900">Museum Exhibit AI Composer</h1>
          <p className="text-slate-600 mt-1">Streamline your exhibition design process from narrative to visualization.</p>
        </header>

        <div className="flex items-center justify-between bg-white p-4 rounded-lg shadow-md mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center space-y-2 sm:space-y-0 sm:space-x-4 text-sm">
                <div className="flex items-center space-x-2">
                    <span className="font-semibold text-slate-700">Text Calls:</span>
                    <span className="px-2 py-1 bg-sky-100 text-sky-800 rounded-md font-mono">{apiCounters.text}</span>
                </div>
                <div className="flex items-center space-x-2">
                    <span className="font-semibold text-slate-700">Image Calls:</span>
                    <span className={`px-2 py-1 rounded-md font-mono ${apiCounters.image >= 10 ? 'bg-red-200 text-red-800' : 'bg-green-100 text-green-800'}`}>{apiCounters.image} / 10</span>
                </div>
            </div>
        </div>


        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg relative mb-6" role="alert">
            <strong className="font-bold">Error: </strong>
            <span className="block sm:inline">{error}</span>
            <span className="absolute top-0 bottom-0 right-0 px-4 py-3" onClick={() => setError(null)}>
              <svg className="fill-current h-6 w-6 text-red-500" role="button" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><title>Close</title><path d="M14.348 14.849a1.2 1.2 0 0 1-1.697 0L10 11.819l-2.651 3.029a1.2 1.2 0 1 1-1.697-1.697l2.758-3.15-2.759-3.152a1.2 1.2 0 1 1 1.697-1.697L10 8.183l2.651-3.031a1.2 1.2 0 1 1 1.697 1.697l-2.758 3.152 2.758 3.15a1.2 1.2 0 0 1 0 1.698z"/></svg>
            </span>
          </div>
        )}

        <main className="bg-white p-4 sm:p-6 rounded-lg shadow-lg">
          <div className="border-b border-slate-200 mb-6">
            <nav className="-mb-px flex space-x-4 overflow-x-auto" aria-label="Tabs">
              {TABS.map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`${
                    activeTab === tab
                      ? 'border-indigo-500 text-indigo-600'
                      : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                  } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors duration-200 focus:outline-none`}
                >
                  {tab}
                </button>
              ))}
            </nav>
          </div>
          <div>{renderTabContent()}</div>
        </main>
        <TestDataPanel />
      </div>
    </div>
  );
}