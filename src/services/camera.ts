// src/services/camera.ts
// Dynamically import Capacitor Camera if available
// Falls back gracefully for web preview

let Camera: any = null;
let CameraResultType: any = null;
let initialized = false;

async function ensureInitialized() {
  if (initialized) return;
  
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const module = await (eval('import("@capacitor/camera")') as Promise<any>);
    Camera = module.Camera;
    CameraResultType = module.CameraResultType;
  } catch (_err) {
    // Capacitor Camera not available (e.g., in web preview)
    console.warn('Capacitor Camera not available - camera capture will not work');
  }
  
  initialized = true;
}

export async function captureReceipt(): Promise<string> {
  await ensureInitialized();
  
  if (!Camera) {
    throw new Error('Camera not available. Please run on a mobile device or use file upload instead.');
  }
  
  const image = await Camera.getPhoto({
    resultType: CameraResultType.Uri,
    quality: 90,
    width: 1920,
    allowEditing: true
  });
  return image.webPath || '';
}
