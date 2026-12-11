import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { createServices } from './compose';
import './index.css';
import { ServicesContext } from './services';

const root = document.getElementById('root');
if (!root) {
  throw new Error('index.html has no #root element');
}

const services = createServices(localStorage);

createRoot(root).render(
  <StrictMode>
    <ServicesContext.Provider value={services}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ServicesContext.Provider>
  </StrictMode>,
);
