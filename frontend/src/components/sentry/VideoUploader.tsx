import { useState, useRef, useCallback } from 'react';
import { Upload, X, Film, CheckCircle, AlertCircle } from 'lucide-react';
import { API_BASE_URL } from '@/lib/constants';

interface Props {
  onUploadSuccess?: (missionId: string) => void;
}

export function VideoUploader({ onUploadSuccess }: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); }, []);
  const handleDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files[0];
    if (f?.type.startsWith('video/')) { setFile(f); setUploadStatus('idle'); }
    else { setErrorMessage('MP4, AVI, MOV only'); setUploadStatus('error'); }
  }, []);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) { setFile(f); setUploadStatus('idle'); }
  }, []);

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setUploadStatus('idle');
    setErrorMessage('');
    try {
      const formData = new FormData();
      formData.append('video', file);
      const response = await fetch(`${API_BASE_URL}/api/upload`, {
        method: 'POST',
        body: formData,
      });
      if (!response.ok) throw new Error(`Upload failed: ${response.statusText}`);
      const data = await response.json();
      if (data.mission_id || data.status === 'uploaded') {
        setUploadStatus('success');
        onUploadSuccess?.(data.mission_id || '');
        setTimeout(() => { setFile(null); setUploadStatus('idle'); }, 3000);
      } else {
        throw new Error(data.reason || 'Upload failed');
      }
    } catch (error) {
      setUploadStatus('error');
      setErrorMessage(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const clearFile = () => {
    setFile(null); setUploadStatus('idle'); setErrorMessage('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const formatSize = (b: number) => {
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)}KB`;
    return `${(b / (1024 * 1024)).toFixed(1)}MB`;
  };

  return (
    <div className="glass-panel flex flex-col rounded-md border-white/5 bg-black/40 h-full">
      <div className="flex items-center gap-2 border-b border-white/10 bg-black/60 px-3 py-2 flex-shrink-0">
        <Upload className="h-3.5 w-3.5 text-primary" />
        <div className="flex flex-col">
          <span className="text-[9px] font-black tracking-[0.2em] text-primary">MISSION_UPLOAD</span>
          <span className="text-[8px] text-white/30">DRONE_FOOTAGE_IMPORT</span>
        </div>
      </div>

      <div className="flex-1 min-h-0 p-2 overflow-hidden">
        {!file ? (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`h-full flex flex-col items-center justify-center border border-dashed rounded cursor-pointer transition-all ${
              isDragging ? 'border-primary bg-primary/10' : 'border-white/20 hover:border-white/40 hover:bg-white/5'
            }`}
          >
            <input ref={fileInputRef} type="file" accept="video/mp4,video/avi,video/quicktime" onChange={handleFileSelect} className="hidden" />
            <Film className="h-6 w-6 text-white/20 mb-1" />
            <p className="text-[9px] text-white/40 text-center">Drop video or click to upload</p>
            <p className="text-[8px] text-white/20 mt-0.5">MP4 · AVI · MOV</p>
          </div>
        ) : (
          <div className="h-full flex flex-col gap-1.5">
            <div className="flex items-center gap-2 p-1.5 bg-white/5 rounded border border-white/10">
              <Film className="h-3.5 w-3.5 text-primary flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-[9px] text-white/80 truncate">{file.name}</p>
                <p className="text-[8px] text-white/40">{formatSize(file.size)}</p>
              </div>
              <button onClick={clearFile} disabled={uploading} className="text-white/30 hover:text-destructive p-0.5">
                <X className="h-3 w-3" />
              </button>
            </div>

            {uploadStatus === 'error' && (
              <div className="flex items-center gap-1.5 p-1.5 bg-destructive/10 border border-destructive/30 rounded">
                <AlertCircle className="h-3 w-3 text-destructive flex-shrink-0" />
                <p className="text-[8px] text-destructive truncate">{errorMessage}</p>
              </div>
            )}
            {uploadStatus === 'success' && (
              <div className="flex items-center gap-1.5 p-1.5 bg-green-500/10 border border-green-500/30 rounded">
                <CheckCircle className="h-3 w-3 text-green-500 flex-shrink-0" />
                <p className="text-[8px] text-green-500">Upload successful!</p>
              </div>
            )}

            <div className="flex-1" />

            <button
              onClick={handleUpload}
              disabled={uploading || uploadStatus === 'success'}
              className={`w-full py-1.5 px-3 rounded text-[9px] font-black tracking-wider transition-all ${
                uploading ? 'bg-white/10 text-white/40 cursor-not-allowed'
                : uploadStatus === 'success' ? 'bg-green-500/20 text-green-500'
                : 'bg-primary text-primary-foreground hover:bg-primary/90'
              }`}
            >
              {uploading ? (
                <span className="flex items-center justify-center gap-1.5">
                  <div className="h-2.5 w-2.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  UPLOADING…
                </span>
              ) : uploadStatus === 'success' ? 'UPLOADED' : 'START_UPLOAD'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
