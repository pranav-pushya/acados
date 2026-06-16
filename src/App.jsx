import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import Subjects from './pages/Subjects'
import AIAssistant from './pages/AIAssistant'
import Notes from './pages/Notes'
import Performance from './pages/Performance'

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-gray-950">
        <Sidebar />
        <main className="flex-1 p-6">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/subjects" element={<Subjects />} />
            <Route path="/ai" element={<AIAssistant />} />
            <Route path="/notes" element={<Notes />} />
            <Route path="/performance" element={<Performance />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}