import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

export default function Subjects() {
    const [subjects, setSubjects] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    useEffect(() => {
        async function fetchSubjects() {
            try {
                const { data, error } = await supabase
                    .from('subjects')
                    .select('*')

                if (error) {
                    throw error
                }

                setSubjects(data)
            } catch (err) {
                setError(err.message)
            } finally {
                setLoading(false)
            }
        }

        fetchSubjects()
    }, [])

    if (loading) {
        return <div className="text-gray-400 text-lg">Loading subjects...</div>
    }

    if (error) {
        return <div className="text-red-400 text-lg">Error: {error}</div>
    }

    return (
        <div>
            <h1 className="text-white text-2xl font-bold mb-6">Subjects</h1>

            {subjects.length === 0 ? (
                <div className="text-gray-400">No subjects found.</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {subjects.map(subject => (
                        <div
                            key={subject.id}
                            className="bg-gray-900 p-5 rounded-xl border border-gray-800"
                        >
                            <div className="flex justify-between items-start mb-3">
                                <h2 className="text-white text-lg font-semibold">{subject.name}</h2>
                                <span className="bg-blue-900/40 text-blue-300 text-xs font-medium px-2.5 py-1 rounded border border-blue-800/50">
                                    {subject.code}
                                </span>
                            </div>

                            <div className="flex gap-4 text-sm text-gray-400">
                                <div>
                                    <span className="text-gray-500 mr-1">Credits:</span>
                                    <span className="text-gray-300">{subject.credits}</span>
                                </div>
                                <div>
                                    <span className="text-gray-500 mr-1">Type:</span>
                                    <span className="text-gray-300">{subject.type}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}