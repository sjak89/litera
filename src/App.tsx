import { lazy, Suspense, useEffect } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { db, requestPersistentStorage } from './db/db'
import { runQueue } from './lib/pipeline'
import Home from './pages/Home'

const Curriculum = lazy(() => import('./pages/Curriculum'))
const Works = lazy(() => import('./pages/Works'))
const WorkPage = lazy(() => import('./pages/WorkPage'))
const Concepts = lazy(() => import('./pages/Concepts'))
const Practice = lazy(() => import('./pages/Practice'))
const Exam = lazy(() => import('./pages/Exam'))
const Videos = lazy(() => import('./pages/Videos'))
const Listen = lazy(() => import('./pages/Listen'))
const Materials = lazy(() => import('./pages/Materials'))
const MaterialDetail = lazy(() => import('./pages/MaterialDetail'))
const Tutor = lazy(() => import('./pages/Tutor'))
const Progress = lazy(() => import('./pages/Progress'))
const Settings = lazy(() => import('./pages/Settings'))
const Search = lazy(() => import('./pages/Search'))
const Oral = lazy(() => import('./pages/Oral'))

export default function App() {
  useEffect(() => {
    void requestPersistentStorage()
    // resume any processing that was interrupted (app closed mid-OCR)
    void db.files.where('status').equals('processing').modify({ status: 'queued' }).then(() => runQueue())
  }, [])
  return (
    <HashRouter>
      <Layout>
        <Suspense fallback={<div className="py-20 text-center text-muted">טוען…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/curriculum" element={<Curriculum />} />
            <Route path="/works" element={<Works />} />
            <Route path="/works/:id" element={<WorkPage />} />
            <Route path="/concepts" element={<Concepts />} />
            <Route path="/practice" element={<Practice />} />
            <Route path="/exam" element={<Exam />} />
            <Route path="/videos" element={<Videos />} />
            <Route path="/listen" element={<Listen />} />
            <Route path="/materials" element={<Materials />} />
            <Route path="/materials/:id" element={<MaterialDetail />} />
            <Route path="/tutor" element={<Tutor />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/search" element={<Search />} />
            <Route path="/oral" element={<Oral />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </Suspense>
      </Layout>
    </HashRouter>
  )
}
