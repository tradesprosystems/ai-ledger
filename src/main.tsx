// src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
// import App from './App';
import ReceiptEditor from './pages/ReceiptEditor';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element not found');

const root = createRoot(rootEl);

root.render(
  <StrictMode>
    {/* <App /> */}
    <ReceiptEditor />
    {/* 如果你想直接打开 ReceiptEditor 替换上面 <App /> 为 <ReceiptEditor /> */}
  </StrictMode>
);
