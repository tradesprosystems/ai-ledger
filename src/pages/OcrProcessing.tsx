import './OcrProcessing.css';

export default function OcrProcessing({ progress = 0 }: { progress?: number }) {
  return (
    <div className="processing-page">
      <div className="spinner"></div>
      <p>正在识别小票...</p>
      <progress value={progress} max={100} />
    </div>
  );
}
