import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { Shell } from './components/Layout'
import Dashboard from './pages/Dashboard'
import Sets from './pages/Sets'
import SetDetail from './pages/SetDetail'
import { Cards, SearchPage } from './pages/Browse'
import CardDetail from './pages/CardDetail'
import CardEdit from './pages/CardEdit'
import Studio from './pages/Studio'
import Settings from './pages/Settings'
import { Gallery } from './pages/Gallery'
import { ImportPage, NotFound } from './pages/ImportPage'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="sets" element={<Sets />} />
            <Route path="sets/:id" element={<SetDetail />} />
            <Route path="cards" element={<Cards />} />
            <Route path="cards/new" element={<CardEdit />} />
            <Route path="cards/:id" element={<CardDetail />} />
            <Route path="cards/:id/edit" element={<CardEdit />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="studio" element={<Studio />} />
            <Route path="gallery" element={<Gallery />} />
            <Route path="import" element={<ImportPage />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </HashRouter>
    </MotionConfig>
  )
}
