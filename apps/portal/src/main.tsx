import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import './estilos.css';

const raiz = document.getElementById('raiz');
if (raiz === null) throw new Error('falta #raiz en index.html');

/** Aparte, para que el menú no baje el panel. */
const Admin = lazy(() => import('./admin/Admin.js').then((m) => ({ default: m.Admin })));
const esAdmin = /^\/admin\/?$/.test(location.pathname);

createRoot(raiz).render(
  <StrictMode>{esAdmin ? <Suspense fallback={null}><Admin /></Suspense> : <App />}</StrictMode>,
);
