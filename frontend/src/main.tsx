import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
// Bootstrap first so the app's own theme always wins over it.
import 'bootstrap/dist/css/bootstrap.min.css';
import './styles/globals.css';
import './styles/components.css';
import './styles/theme.css';
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
