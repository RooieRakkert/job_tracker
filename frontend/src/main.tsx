import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import './index.css'
import Layout from './shared/Layout.tsx'
import Calendar from './features/tracker/Calendar.tsx'
import Documents from './features/documents/Documents.tsx'
import JobPage from './features/jobs/JobPage.tsx'
import Tracker from './features/tracker/Tracker.tsx'

// Study pulls in Markdown, KaTeX and highlighting: load it only when opened.
const Study = lazy(() => import('./features/study/Study.tsx'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Tracker />} />
          <Route path="jobs/:jobId" element={<JobPage />} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="documents" element={<Documents />} />
          <Route path="study/*" element={<Suspense><Study /></Suspense>} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
