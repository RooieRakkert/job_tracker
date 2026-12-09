import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import './index.css'
import Layout from './components/Layout.tsx'
import JobPage from './pages/JobPage.tsx'
import Placeholder from './pages/Placeholder.tsx'
import Study from './pages/Study.tsx'
import Tracker from './pages/Tracker.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Tracker />} />
          <Route path="jobs/:jobId" element={<JobPage />} />
          <Route
            path="calendar"
            element={<Placeholder title="Calendar" text="Interviews, tasks and a per-application timeline will live here." />}
          />
          <Route
            path="documents"
            element={<Placeholder title="Resume & cover letters" text="Tailored resume versions and cover letters, exported as PDF." />}
          />
          <Route path="study/*" element={<Study />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
