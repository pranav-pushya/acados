import { useEffect, useState, useRef } from 'react'
import { supabase } from '../supabase'

export default function Notes() {
  const [subjects, setSubjects] = useState([])
  const [notes, setNotes] = useState([])
  const [activeNoteId, setActiveNoteId] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingStatus, setSavingStatus] = useState('Saved')

  const saveTimeoutRef = useRef(null)
  const prevActiveNoteRef = useRef(null)

  // Fetch data from Supabase
  useEffect(() => {
    async function initData() {
      try {
        setLoading(true)
        // Fetch subjects
        const { data: subData, error: subError } = await supabase.from('subjects').select('*')
        if (subError) throw subError
        setSubjects(subData || [])

        // Fetch notes
        const { data: notesData, error: notesError } = await supabase
          .from('notes')
          .select('*')
          .order('created_at', { ascending: false })
        if (notesError) throw notesError
        setNotes(notesData || [])
      } catch (err) {
        console.error('Error loading data:', err)
      } finally {
        setLoading(false)
      }
    }
    initData()
  }, [])

  // Get active note
  const activeNote = notes.find(note => note.id === activeNoteId)

  // Flush save when note switches
  useEffect(() => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
      if (prevActiveNoteRef.current) {
        const noteToSave = prevActiveNoteRef.current
        supabase
          .from('notes')
          .update({
            title: noteToSave.title,
            content: noteToSave.content,
            subject_id: noteToSave.subject_id
          })
          .eq('id', noteToSave.id)
          .then(({ error }) => {
            if (error) console.error('Flush save error:', error)
          })
      }
      setSavingStatus('Saved')
    }
    prevActiveNoteRef.current = activeNote
  }, [activeNoteId])

  // Clear timeout on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [])

  // Create new note
  const handleCreateNote = async () => {
    try {
      const newNoteData = {
        title: 'New Note',
        content: '',
        subject_id: null
      }
      const { data, error } = await supabase
        .from('notes')
        .insert([newNoteData])
        .select()

      if (error) throw error

      if (data && data.length > 0) {
        const createdNote = data[0]
        setNotes(prevNotes => [createdNote, ...prevNotes])
        setActiveNoteId(createdNote.id)
      }
    } catch (err) {
      console.error('Error creating note:', err)
    }
  }

  // Update note details
  const handleUpdateNote = (field, value) => {
    const parsedValue = field === 'subject_id' ? (value ? parseInt(value, 10) : null) : value

    // Update local state immediately
    setNotes(prevNotes => 
      prevNotes.map(note => {
        if (note.id === activeNoteId) {
          return {
            ...note,
            [field]: parsedValue
          }
        }
        return note
      })
    )

    setSavingStatus('Saving...')

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }

    saveTimeoutRef.current = setTimeout(async () => {
      try {
        const { error } = await supabase
          .from('notes')
          .update({ [field]: parsedValue })
          .eq('id', activeNoteId)

        if (error) throw error
        setSavingStatus('Saved')
      } catch (err) {
        console.error('Error saving note:', err)
        setSavingStatus('Error')
      }
    }, 800)
  }

  // Delete note
  const handleDeleteNote = async (id) => {
    try {
      const { error } = await supabase
        .from('notes')
        .delete()
        .eq('id', id)

      if (error) throw error

      const remainingNotes = notes.filter(note => note.id !== id)
      setNotes(remainingNotes)
      if (activeNoteId === id) {
        setActiveNoteId(remainingNotes.length > 0 ? remainingNotes[0].id : null)
      }
    } catch (err) {
      console.error('Error deleting note:', err)
    }
  }

  // Filter notes by search query
  const filteredNotes = notes.filter(note => {
    const matchesSearch = 
      note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.content.toLowerCase().includes(searchQuery.toLowerCase())
    
    return matchesSearch
  })

  // Select first note on load if available
  useEffect(() => {
    if (notes.length > 0 && activeNoteId === null) {
      setActiveNoteId(notes[0].id)
    }
  }, [notes, activeNoteId])

  // Calculate word count
  const wordCount = activeNote?.content
    ? activeNote.content.trim().split(/\s+/).filter(Boolean).length
    : 0

  if (loading) {
    return <div className="text-gray-400 text-lg p-6">Loading notes...</div>
  }

  return (
    <div className="flex flex-col h-[calc(100vh-3rem)] text-white">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">Study Notes</h1>
          <p className="text-gray-400 text-sm mt-1">Organize your lecture notes and revision drafts.</p>
        </div>
        <button
          onClick={handleCreateNote}
          className="bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-lg px-4 py-2.5 transition-colors"
        >
          ➕ New Note
        </button>
      </div>

      <div className="flex-1 flex gap-6 min-h-0">
        {/* Left Panel: Sidebar list */}
        <div className="w-80 flex flex-col bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
          {/* Search bar */}
          <div className="p-4 border-b border-gray-800">
            <input
              type="text"
              placeholder="Search notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 text-white placeholder-gray-500 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Notes list */}
          <div className="flex-1 overflow-y-auto divide-y divide-gray-800/60 p-2 space-y-1">
            {filteredNotes.length === 0 ? (
              <div className="text-center text-gray-500 text-sm py-8">
                No notes found. Create a new one!
              </div>
            ) : (
              filteredNotes.map(note => {
                const sub = subjects.find(s => String(s.id) === String(note.subject_id))
                const dateString = note.created_at
                  ? new Date(note.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric'
                    })
                  : ''
                
                return (
                  <div
                    key={note.id}
                    onClick={() => setActiveNoteId(note.id)}
                    className={`p-3 rounded-lg cursor-pointer transition-colors group relative ${
                      note.id === activeNoteId 
                        ? 'bg-blue-600/10 border border-blue-500/30' 
                        : 'hover:bg-gray-800/50 border border-transparent'
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2 mb-1">
                      <h3 className="font-semibold text-sm truncate group-hover:text-blue-400 transition-colors pr-6">
                        {note.title || 'Untitled Note'}
                      </h3>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteNote(note.id)
                        }}
                        className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-400 absolute right-3 top-3.5 text-xs transition-opacity"
                        title="Delete Note"
                      >
                        🗑️
                      </button>
                    </div>

                    <p className="text-xs text-gray-400 truncate mb-2">
                      {note.content || 'Empty note content...'}
                    </p>

                    <div className="flex justify-between items-center text-[10px] text-gray-500">
                      <span>{dateString}</span>
                      {sub && (
                        <span className="bg-gray-800 text-gray-300 px-1.5 py-0.5 rounded border border-gray-700 max-w-[120px] truncate">
                          {sub.code}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Right Panel: Editor */}
        <div className="flex-1 flex flex-col bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
          {activeNote ? (
            <div className="flex-1 flex flex-col p-6 min-h-0">
              {/* Note Meta / Title */}
              <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center border-b border-gray-800 pb-4 mb-4">
                <input
                  type="text"
                  value={activeNote.title}
                  onChange={(e) => handleUpdateNote('title', e.target.value)}
                  placeholder="Note Title"
                  className="bg-transparent text-xl font-bold focus:outline-none border-b border-transparent focus:border-gray-700 w-full md:w-auto md:flex-1"
                />
                
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">Link Subject:</span>
                  <select
                    value={activeNote.subject_id || ''}
                    onChange={(e) => handleUpdateNote('subject_id', e.target.value)}
                    className="bg-gray-850 border border-gray-700 text-gray-300 rounded px-2.5 py-1 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  >
                    <option value="">None</option>
                    {subjects.map(sub => (
                      <option key={sub.id} value={sub.id}>
                        {sub.code} - {sub.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Note Body Area */}
              <textarea
                value={activeNote.content}
                onChange={(e) => handleUpdateNote('content', e.target.value)}
                placeholder="Start typing your notes here..."
                className="flex-1 bg-transparent resize-none focus:outline-none text-sm text-gray-350 leading-relaxed overflow-y-auto"
              />

              {/* Note footer status */}
              <div className="flex justify-between items-center text-xs text-gray-500 border-t border-gray-800 pt-3 mt-4">
                <span className="flex items-center gap-1.5">
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    savingStatus === 'Saving...'
                      ? 'bg-yellow-500 animate-pulse'
                      : savingStatus === 'Error'
                      ? 'bg-red-500'
                      : 'bg-green-500'
                  }`} />
                  {savingStatus}
                </span>
                <span>{wordCount} words</span>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-500 gap-2">
              <span className="text-4xl">📝</span>
              <p className="text-sm">Select a note or create a new one to begin writing.</p>
              <button
                onClick={handleCreateNote}
                className="bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs px-3 py-1.5 rounded border border-gray-700 mt-2 transition-colors"
              >
                Create New Note
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}