import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import './index.css'
import Layout from './components/Layout.tsx'
import Calendar from './pages/Calendar.tsx'
import Documents from './pages/Documents.tsx'
import JobPage from './pages/JobPage.tsx'
import Study from './pages/Study.tsx'
import Tracker from './pages/Tracker.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Tracker />} />
          <Route path="jobs/:jobId" element={<JobPage />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="documents" element={<Documents />} />
          <Route path="study/*" element={<Study />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
