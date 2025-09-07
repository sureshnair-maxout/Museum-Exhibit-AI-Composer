import React from 'react';
import Button from '../components/Button';
import { base64ToBlob } from '../utils/fileUtils';
import type { PlacementJSON } from '../types';

declare const JSZip: any;

interface EditedImage {
    prompt: string;
    image: string;
}

interface ExportTabProps {
    scriptMd: string | null;
    placementJson: PlacementJSON | null;
    baseImage: string | null;
    editedImages: EditedImage[];
}

const ExportTab: React.FC<ExportTabProps> = ({ scriptMd, placementJson, baseImage, editedImages }) => {

    const downloadFile = (content: string, fileName: string, mimeType: string) => {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const downloadMarkdown = () => {
        if (!scriptMd) return;
        downloadFile(scriptMd, 'script.md', 'text/markdown');
    };

    const downloadJson = () => {
        if (!placementJson) return;
        downloadFile(JSON.stringify(placementJson, null, 2), 'plan.json', 'application/json');
    };

    const createAndDownloadZip = (files: { name: string, data: any }[], zipName: string) => {
        const zip = new JSZip();
        files.forEach(file => {
            zip.file(file.name, file.data);
        });
        zip.generateAsync({ type: 'blob' }).then(content => {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(content);
            link.download = zipName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        });
    };

    const slugify = (text: string) => {
      return text
        .toLowerCase()
        .replace(/[^a-z0-9 -]/g, '') 
        .replace(/\s+/g, '-')          
        .substring(0, 40);             
    };

    const downloadImagesZip = () => {
        const imagesToZip: { name: string, data: Blob }[] = [];
        if (baseImage) {
            imagesToZip.push({ name: 'base_render.png', data: base64ToBlob(baseImage, 'image/png') });
        }
        editedImages.forEach((edit, index) => {
            const fileName = `edit-${index + 1}-${slugify(edit.prompt)}.png`;
            imagesToZip.push({ name: fileName, data: base64ToBlob(edit.image, 'image/png') });
        });
        if (imagesToZip.length > 0) {
            createAndDownloadZip(imagesToZip, 'exhibit-images.zip');
        }
    };

    const downloadBundle = () => {
        const filesToZip = [];
        if (scriptMd) {
            filesToZip.push({ name: 'script.md', data: scriptMd });
        }
        if (placementJson) {
            filesToZip.push({ name: 'plan.json', data: JSON.stringify(placementJson, null, 2) });
        }
        if (baseImage) {
            filesToZip.push({ name: 'base_render.png', data: base64ToBlob(baseImage, 'image/png') });
        }
        editedImages.forEach((edit, index) => {
            const fileName = `edit-${index + 1}-${slugify(edit.prompt)}.png`;
            filesToZip.push({ name: fileName, data: base64ToBlob(edit.image, 'image/png') });
        });
        if (filesToZip.length > 0) {
            createAndDownloadZip(filesToZip, 'exhibit-bundle.zip');
        }
    };

    return (
        <div className="space-y-4">
            <p className="text-slate-600">Download your generated assets. Ensure you have generated the content in the previous tabs before exporting.</p>
            <div className="flex flex-wrap gap-4">
                <Button onClick={downloadMarkdown} disabled={!scriptMd} variant="secondary">Download Script.md</Button>
                <Button onClick={downloadJson} disabled={!placementJson} variant="secondary">Download Plan JSON</Button>
                <Button onClick={downloadImagesZip} disabled={!baseImage && editedImages.length === 0} variant="secondary">Download Images (ZIP)</Button>
                <Button onClick={downloadBundle} disabled={!scriptMd && !placementJson && !baseImage}>Download Bundle (ZIP)</Button>
            </div>
        </div>
    );
};

export default ExportTab;