// src/pages/CameraCapture.tsx
import { useState } from 'react';
import { captureReceipt } from '../services/camera';
import './CameraCapture.css';

export default function CameraCapture() {
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleCapture() {
    setLoading(true);
    try {
      const imgPath = await captureReceipt();
      setImage(imgPath);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="camera-page">
      <button className="btn-capture" onClick={handleCapture} disabled={loading}>
        {loading ? '拍摄中...' : '拍照上传小票'}
      </button>
      {image && <img src={image} alt="receipt preview" className="receipt-preview" />}
    </div>
  );
}
