import { Component, lazy as reactLazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react'

// After an update the old page may ask for a screen file that no longer exists.
// Instead of a blank screen, reload once to pick up the new version.
function lazy<T extends ComponentType<object>>(load: () => Promise<{ default: T }>) {
  return reactLazy(() => load().then((m) => { sessionStorage.removeItem('litera-reloaded'); return m }).catch((e) => {
    if (!sessionStorage.getItem('litera-reloaded')) { sessionStorage.setItem('litera-reloaded', '1'); location.reload(); return new Promise<{ default: T }>(() => {}) }
    throw e
  }))
}

class ScreenError extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="card mx-auto mt-10 max-w-md p-6 text-center">
        <div className="text-4xl">😕</div>
        <h2 className="mt-2 text-lg font-bold">המסך לא נטען</h2>
        <p className="mt-1 text-sm text-muted">כנראה יצאה גרסה חדשה של האפליקציה. רענון יפתור את זה.</p>
        <button className="btn-primary mt-4" onClick={() => { sessionStorage.removeItem('litera-reloaded'); location.reload() }}>רענן</button>
        <p className="mt-3 text-[11px] text-slate-400" dir="ltr">{this.state.error.message}</p>
      </div>
    )
  }
}
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom'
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

function RouteScreen({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  return <ScreenError key={pathname}>{children}</ScreenError>
}

export default function App() {
  useEffect(() => {
    void requestPersistentStorage()
    // resume any processing that was interrupted (app closed mid-OCR)
    void db.files.where('status').equals('processing').modify({ status: 'queued' }).then(() => runQueue())
  }, [])
  return (
    <HashRouter>
      <Layout>
        <RouteScreen>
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
        </RouteScreen>
      </Layout>
    </HashRouter>
  )
}
