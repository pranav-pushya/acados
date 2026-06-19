import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts'

export default function Performance() {
  const [subjects, setSubjects] = useState([])
  const [marks, setMarks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  
  // Form states
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [examType, setExamType] = useState('ST1')
  const [marksObtained, setMarksObtained] = useState('')
  const [totalMarks, setTotalMarks] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState(null)

  const fetchData = async () => {
    try {
      setLoading(true)
      setError(null)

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
      
      if (subjectsData.length > 0) {
        setSelectedSubjectId(subjectsData[0].id)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setFormError(null)

    if (!selectedSubjectId) {
      setFormError('Please select a subject.')
      setSubmitting(false)
      return
    }

    const marksNum = parseFloat(marksObtained)
    const totalNum = parseFloat(totalMarks)

    if (isNaN(marksNum) || isNaN(totalNum)) {
      setFormError('Marks obtained and total marks must be valid numbers.')
      setSubmitting(false)
      return
    }

    if (marksNum < 0 || totalNum <= 0) {
      setFormError('Marks must be positive, and total marks must be greater than 0.')
      setSubmitting(false)
      return
    }

    if (marksNum > totalNum) {
      setFormError('Marks obtained cannot exceed total marks.')
      setSubmitting(false)
      return
    }

    try {
      const { error: insertError } = await supabase
        .from('marks')
        .insert([
          {
            subject_id: parseInt(selectedSubjectId, 10),
            exam_type: examType,
            marks_obtained: marksNum,
            total_marks: totalNum
          }
        ])

      if (insertError) throw insertError

      // Reset form fields except subject
      setMarksObtained('')
      setTotalMarks('')
      
      // Refresh marks list
      const { data: updatedMarks, error: fetchError } = await supabase
        .from('marks')
        .select('*')
        .order('created_at', { ascending: false })

      if (fetchError) throw fetchError
      setMarks(updatedMarks)
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleReset = () => {
    setSelectedSubjectId(subjects.length > 0 ? subjects[0].id : '')
    setExamType('ST1')
    setMarksObtained('')
    setTotalMarks('')
    setFormError(null)
  }

  const handleDelete = async (markId) => {
    try {
      const { error: deleteError } = await supabase
        .from('marks')
        .delete()
        .eq('id', markId)

      if (deleteError) {
        console.error('Error deleting mark:', deleteError)
        return
      }

      setMarks(marks.filter(m => m.id !== markId))
    } catch (err) {
      console.error('Error in handleDelete:', err)
    }
  }

  // Create subject map for easy name lookup
  const subjectMap = subjects.reduce((acc, sub) => {
    acc[sub.id] = sub
    return acc
  }, {})

  // Compute percentage per subject for the chart
  const chartData = subjects.map(sub => {
    const subMarks = marks.filter(m => m.subject_id === sub.id)
    if (subMarks.length === 0) {
      return { name: sub.name, percentage: 0 }
    }
    const totalObtained = subMarks.reduce((sum, m) => sum + parseFloat(m.marks_obtained), 0)
    const totalPossible = subMarks.reduce((sum, m) => sum + parseFloat(m.total_marks), 0)
    const percentage = totalPossible > 0 ? Math.round((totalObtained / totalPossible) * 100) : 0
    return {
      name: sub.name,
      percentage: percentage
    }
  })

  if (loading) {
    return <div className="text-gray-400 text-lg">Loading performance data...</div>
  }

  if (error) {
    return <div className="text-red-400 text-lg">Error: {error}</div>
  }

  return (
    <div className="space-y-8 text-white">
      <h1 className="text-2xl font-bold">Performance Dashboard</h1>

      {/* Grid: Form and Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* 1. Add Marks Form */}
        <div className="lg:col-span-1 bg-gray-900 p-6 rounded-xl border border-gray-800">
          <h2 className="text-lg font-semibold mb-4">Add Marks</h2>
          {formError && (
            <div className="bg-red-950/50 border border-red-800 text-red-300 text-sm p-3 rounded mb-4">
              {formError}
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Subject</label>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value ? parseInt(e.target.value, 10) : '')}
                className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {subjects.length === 0 ? (
                  <option value="">No subjects available</option>
                ) : (
                  subjects.map(sub => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name} ({sub.code})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Exam Type</label>
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="ST1">ST1</option>
                <option value="ST2">ST2</option>
                <option value="ST3">ST3</option>
                <option value="Assignment">Assignment</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Marks Obtained</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={marksObtained}
                  onChange={(e) => setMarksObtained(e.target.value)}
                  placeholder="e.g., 85"
                  className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Total Marks</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(e.target.value)}
                  placeholder="e.g., 100"
                  className="w-full bg-gray-800 border border-gray-700 text-white rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={submitting || subjects.length === 0}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800/50 disabled:cursor-not-allowed text-white font-medium text-sm rounded-lg p-2.5 transition-colors"
              >
                {submitting ? 'Adding...' : 'Add Marks'}
              </button>
            </div>
          </form>
        </div>

        {/* 2. Recharts Bar Chart */}
        <div className="lg:col-span-2 bg-gray-900 p-6 rounded-xl border border-gray-800 flex flex-col">
          <h2 className="text-lg font-semibold mb-4">Subject Performance (%)</h2>
          <div className="flex-1 min-h-[300px]">
            {subjects.length === 0 ? (
              <div className="h-full flex items-center justify-center text-gray-500">
                No subject data available to chart.
              </div>
            ) : (
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                    <XAxis 
                      dataKey="name" 
                      stroke="#9ca3af"
                      tick={{ fill: '#9ca3af', fontSize: 12 }} 
                    />
                    <YAxis 
                      stroke="#9ca3af" 
                      domain={[0, 100]}
                      tick={{ fill: '#9ca3af', fontSize: 12 }} 
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#111827', borderColor: '#374151', color: '#fff' }}
                      cursor={false}
                    />
                    <Legend wrapperStyle={{ paddingTop: 10 }} />
                    <Bar dataKey="percentage" name="Overall %" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* 3. Marks History Table */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
        <div className="p-6 border-b border-gray-800">
          <h2 className="text-lg font-semibold">Marks History</h2>
        </div>
        <div className="overflow-x-auto">
          {marks.length === 0 ? (
            <div className="p-6 text-gray-500 text-center">No marks entered yet.</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-800 text-gray-400 text-sm font-medium bg-gray-900/50">
                  <th className="p-4">Subject</th>
                  <th className="p-4">Exam Type</th>
                  <th className="p-4">Marks Obtained</th>
                  <th className="p-4">Total Marks</th>
                  <th className="p-4">Percentage</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800 text-sm">
                {marks.map(mark => {
                  const sub = subjectMap[mark.subject_id]
                  const name = sub ? `${sub.name} (${sub.code})` : 'Unknown Subject'
                  const pct = mark.total_marks > 0 
                    ? Math.round((mark.marks_obtained / mark.total_marks) * 100) 
                    : 0
                  
                  return (
                    <tr key={mark.id} className="hover:bg-gray-800/40">
                      <td className="p-4 font-medium">{name}</td>
                      <td className="p-4 text-gray-300">{mark.exam_type}</td>
                      <td className="p-4 text-gray-300">{mark.marks_obtained}</td>
                      <td className="p-4 text-gray-300">{mark.total_marks}</td>
                      <td className="p-4">
                        <span className={`font-semibold ${
                          pct >= 75 ? 'text-green-400' : pct >= 50 ? 'text-yellow-400' : 'text-red-400'
                        }`}>
                          {pct}%
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <button
                          onClick={() => handleDelete(mark.id)}
                          className="text-red-400 hover:text-red-300 font-medium text-xs bg-red-950/30 hover:bg-red-950/60 border border-red-900/50 rounded px-2.5 py-1 transition-colors"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}