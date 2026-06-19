import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabase'
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer 
} from 'recharts'

export default function Dashboard() {
  const [subjects, setSubjects] = useState([])
  const [marks, setMarks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true)
        // Fetch subjects
        const { data: subjectsData, error: subjectsError } = await supabase
          .from('subjects')
          .select('*')
        if (subjectsError) throw subjectsError

        // Fetch marks
        const { data: marksData, error: marksError } = await supabase
          .from('marks')
          .select('*')
          .order('created_at', { ascending: false })
        if (marksError) throw marksError

        setSubjects(subjectsData)
        setMarks(marksData)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  if (loading) {
    return <div className="text-gray-400 text-lg">Loading your academic overview...</div>
  }

  if (error) {
    return <div className="text-red-400 text-lg">Error loading dashboard: {error}</div>
  }

  // Calculate statistics
  const totalSubjects = subjects.length
  
  // Overall Average %
  const totalObtained = marks.reduce((sum, m) => sum + parseFloat(m.marks_obtained), 0)
  const totalPossible = marks.reduce((sum, m) => sum + parseFloat(m.total_marks), 0)
  const overallAverage = totalPossible > 0 ? Math.round((totalObtained / totalPossible) * 100) : 0

  // Strongest and weakest subjects
  const subjectStats = subjects.map(sub => {
    const subMarks = marks.filter(m => m.subject_id === sub.id)
    if (subMarks.length === 0) return { name: sub.name, code: sub.code, pct: null }
    
    const obt = subMarks.reduce((sum, m) => sum + parseFloat(m.marks_obtained), 0)
    const tot = subMarks.reduce((sum, m) => sum + parseFloat(m.total_marks), 0)
    return {
      name: sub.name,
      code: sub.code,
      pct: tot > 0 ? Math.round((obt / tot) * 100) : 0
    }
  }).filter(s => s.pct !== null)

  const sortedStats = [...subjectStats].sort((a, b) => b.pct - a.pct)
  const strongestSubject = sortedStats.length > 0 ? sortedStats[0] : null
  const weakestSubject = sortedStats.length > 0 ? sortedStats[sortedStats.length - 1] : null

  // Chart data (percentage per subject)
  const chartData = subjects.map(sub => {
    const stats = subjectStats.find(s => s.code === sub.code)
    return {
      name: sub.name.length > 15 ? sub.name.substring(0, 15) + '...' : sub.name,
      percentage: stats ? stats.pct : 0
    }
  })

  // Recent 3 marks entries
  const recentMarks = marks.slice(0, 3).map(mark => {
    const sub = subjects.find(s => s.id === mark.subject_id)
    const name = sub ? sub.name : 'Unknown Subject'
    const pct = mark.total_marks > 0 ? Math.round((mark.marks_obtained / mark.total_marks) * 100) : 0
    return { ...mark, subjectName: name, pct }
  })

  // Date and greeting
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })

  return (
    <div className="space-y-8 text-white">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gradient-to-r from-blue-900/40 to-indigo-900/20 border border-blue-800/40 p-6 rounded-2xl">
        <div>
          <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-300">Welcome to AcadOS</h1>
          <p className="text-gray-400 text-sm mt-1">Your unified academic workspace. Here is your overview for today.</p>
        </div>
        <div className="text-right">
          <p className="text-blue-400 text-sm font-semibold">{today}</p>
          <span className="text-xs text-gray-500">System Live</span>
        </div>
      </div>

      {/* Stats Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Subjects */}
        <div className="bg-gray-900 p-5 rounded-xl border border-gray-800 hover:border-gray-700 transition-colors">
          <div className="flex justify-between items-center text-gray-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Subjects</span>
            <span className="text-lg">📚</span>
          </div>
          <div className="text-2xl font-bold">{totalSubjects}</div>
          <p className="text-gray-500 text-xs mt-1">Registered courses</p>
        </div>

        {/* Card 2: Average */}
        <div className="bg-gray-900 p-5 rounded-xl border border-gray-800 hover:border-gray-700 transition-colors">
          <div className="flex justify-between items-center text-gray-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Overall Average</span>
            <span className="text-lg">📈</span>
          </div>
          <div className="text-2xl font-bold">{overallAverage}%</div>
          <div className="w-full bg-gray-800 h-1.5 rounded-full mt-2 overflow-hidden">
            <div 
              className="bg-blue-500 h-full rounded-full transition-all duration-500" 
              style={{ width: `${overallAverage}%` }}
            />
          </div>
        </div>

        {/* Card 3: Strongest Subject */}
        <div className="bg-gray-900 p-5 rounded-xl border border-gray-800 hover:border-gray-700 transition-colors">
          <div className="flex justify-between items-center text-gray-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Strongest Area</span>
            <span className="text-lg">🔥</span>
          </div>
          <div className="text-lg font-bold truncate">
            {strongestSubject ? strongestSubject.name : 'No marks yet'}
          </div>
          <p className="text-gray-500 text-xs mt-1">
            {strongestSubject ? `${strongestSubject.pct}% average performance` : 'Add marks to calculate'}
          </p>
        </div>

        {/* Card 4: Weakest Subject */}
        <div className="bg-gray-900 p-5 rounded-xl border border-gray-800 hover:border-gray-700 transition-colors">
          <div className="flex justify-between items-center text-gray-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Needs Attention</span>
            <span className="text-lg">⚠️</span>
          </div>
          <div className="text-lg font-bold truncate">
            {weakestSubject ? weakestSubject.name : 'No marks yet'}
          </div>
          <p className="text-gray-500 text-xs mt-1">
            {weakestSubject ? `${weakestSubject.pct}% average performance` : 'Add marks to calculate'}
          </p>
        </div>
      </div>

      {/* Main Grid: Chart and Recent activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart Card */}
        <div className="lg:col-span-2 bg-gray-900 p-6 rounded-xl border border-gray-800">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Performance Distribution</h2>
            <Link to="/performance" className="text-blue-400 hover:text-blue-300 text-xs font-medium">
              View Detailed Dashboard →
            </Link>
          </div>
          <div className="h-[280px]">
            {totalSubjects === 0 ? (
              <div className="h-full flex items-center justify-center text-gray-500">
                No subjects registered.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="name" stroke="#6b7280" tick={{ fill: '#9ca3af', fontSize: 10 }} />
                  <YAxis stroke="#6b7280" domain={[0, 100]} tick={{ fill: '#9ca3af', fontSize: 10 }} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#111827', borderColor: '#374151', color: '#fff' }}
                    cursor={false}
                  />
                  <Bar dataKey="percentage" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Right side widgets: Recent activity & Quick links */}
        <div className="space-y-6 lg:col-span-1">
          {/* Quick Actions */}
          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-4">Quick Navigation</h2>
            <div className="grid grid-cols-2 gap-3">
              <Link 
                to="/performance" 
                className="bg-gray-800 hover:bg-gray-700/80 p-3 rounded-lg border border-gray-700/50 flex flex-col items-center justify-center text-center transition-colors group"
              >
                <span className="text-xl group-hover:scale-110 transition-transform">📊</span>
                <span className="text-xs font-medium mt-1">Add Grade</span>
              </Link>
              <Link 
                to="/ai" 
                className="bg-gray-800 hover:bg-gray-700/80 p-3 rounded-lg border border-gray-700/50 flex flex-col items-center justify-center text-center transition-colors group"
              >
                <span className="text-xl group-hover:scale-110 transition-transform">🤖</span>
                <span className="text-xs font-medium mt-1">Ask Copilot</span>
              </Link>
              <Link 
                to="/notes" 
                className="bg-gray-800 hover:bg-gray-700/80 p-3 rounded-lg border border-gray-700/50 flex flex-col items-center justify-center text-center transition-colors group"
              >
                <span className="text-xl group-hover:scale-110 transition-transform">📝</span>
                <span className="text-xs font-medium mt-1">Study Notes</span>
              </Link>
              <Link 
                to="/subjects" 
                className="bg-gray-800 hover:bg-gray-700/80 p-3 rounded-lg border border-gray-700/50 flex flex-col items-center justify-center text-center transition-colors group"
              >
                <span className="text-xl group-hover:scale-110 transition-transform">📚</span>
                <span className="text-xs font-medium mt-1">Subjects</span>
              </Link>
            </div>
          </div>

          {/* Recent Marks List */}
          <div className="bg-gray-900 p-6 rounded-xl border border-gray-800">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-400 mb-4">Recent Updates</h2>
            {recentMarks.length === 0 ? (
              <div className="text-gray-500 text-xs">No grades added yet.</div>
            ) : (
              <div className="space-y-4">
                {recentMarks.map(mark => (
                  <div key={mark.id} className="flex justify-between items-center border-b border-gray-800 pb-3 last:border-0 last:pb-0">
                    <div className="max-w-[70%]">
                      <p className="text-sm font-medium truncate">{mark.subjectName}</p>
                      <span className="text-gray-500 text-xs">{mark.exam_type}</span>
                    </div>
                    <div className="text-right">
                      <span className={`text-sm font-bold ${
                        mark.pct >= 75 ? 'text-green-400' : mark.pct >= 50 ? 'text-yellow-400' : 'text-red-400'
                      }`}>
                        {mark.marks_obtained}/{mark.total_marks} ({mark.pct}%)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}