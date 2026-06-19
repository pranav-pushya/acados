import { useEffect, useState, useRef } from 'react'
import { supabase } from '../supabase'

export default function AIAssistant() {
  const [sessions, setSessions] = useState([])
  const [activeSessionId, setActiveSessionId] = useState(null)
  const [searchSessionQuery, setSearchSessionQuery] = useState('')
  const [messages, setMessages] = useState([])
  const [inputText, setInputText] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [loading, setLoading] = useState(true)
  const chatEndRef = useRef(null)

  // Fetch all chat sessions on component mount
  useEffect(() => {
    async function initData() {
      try {
        setLoading(true)
        const { data: sessData, error: sessError } = await supabase
          .from('chat_sessions')
          .select('*')
          .order('created_at', { ascending: false })
        
        if (sessError) throw sessError
        
        if (sessData && sessData.length > 0) {
          setSessions(sessData)
          setActiveSessionId(sessData[0].id)
        } else {
          // If no sessions exist, auto-create a default one
          const { data: newSess, error: newError } = await supabase
            .from('chat_sessions')
            .insert([{ title: 'New Chat' }])
            .select()
          
          if (newError) throw newError
          if (newSess && newSess.length > 0) {
            setSessions([newSess[0]])
            setActiveSessionId(newSess[0].id)
          }
        }
      } catch (err) {
        console.error('Error loading chat session metadata:', err)
      } finally {
        setLoading(false)
      }
    }
    initData()
  }, [])

  // Load messages whenever activeSessionId changes
  useEffect(() => {
    async function loadMessages() {
      if (!activeSessionId) return
      try {
        setIsTyping(false)
        const { data, error } = await supabase
          .from('chat_messages')
          .select('*')
          .eq('session_id', activeSessionId)
          .order('created_at', { ascending: true })
        
        if (error) throw error

        const mapped = (data || []).map(msg => ({
          id: msg.id,
          sender: msg.sender,
          text: msg.content,
          time: new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }))
        setMessages(mapped)
      } catch (err) {
        console.error('Error loading messages:', err)
      }
    }
    loadMessages()
  }, [activeSessionId])

  // Auto scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

  // Create a new session in Supabase and switch to it
  const handleNewSession = async () => {
    try {
      const { data, error } = await supabase
        .from('chat_sessions')
        .insert([{ title: 'New Chat' }])
        .select()
      
      if (error) throw error
      if (data && data.length > 0) {
        const newSess = data[0]
        setSessions(prev => [newSess, ...prev])
        setActiveSessionId(newSess.id)
        setMessages([])
      }
    } catch (err) {
      console.error('Error creating new session:', err)
    }
  }

  // Get AI response from Groq API
  const getAIResponse = async (userText, currentHistory) => {
    setIsTyping(true)
    try {
      // 1. Fetch current marks data from Supabase marks table joined with subjects table
      const { data: marksData, error: marksError } = await supabase
        .from('marks')
        .select(`
          id,
          exam_type,
          marks_obtained,
          total_marks,
          created_at,
          subjects (
            name,
            code,
            credits,
            type
          )
        `)
      
      if (marksError) throw marksError

      // 2. Build system prompt
      const systemPrompt = `You are AcadOS Copilot, a helpful and intelligent AI academic assistant.
Student Context:
- Name: Pranav
- University: Chitkara University Punjab
- Semester: 3 CSE AI/ML
- Subjects: OOP, Java, Frontend Engineering-II, DBMS, Statistics and Data Engineering, Cyber Security

Here is Pranav's current academic grades/marks data from the database:
${JSON.stringify(marksData || [], null, 2)}

Provide clear, constructive, and personalized study tips, schedule planning, and performance analysis. Keep responses friendly, well-formatted, and concise.`

      // 3. Format message history for OpenAI API format
      const formattedHistory = currentHistory.map(msg => ({
        role: msg.sender === 'user' ? 'user' : 'assistant',
        content: msg.text
      }))

      // Include system prompt at the beginning
      const apiMessages = [
        { role: 'system', content: systemPrompt },
        ...formattedHistory
      ]

      // 4. Call Groq completions API
      const apiKey = import.meta.env.VITE_GROQ_API_KEY
      if (!apiKey) {
        throw new Error('Groq API Key (VITE_GROQ_API_KEY) is missing.')
      }

      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          messages: apiMessages,
          temperature: 0.7
        })
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData?.error?.message || `API error: ${response.statusText}`)
      }

      const data = await response.json()
      const aiText = data?.choices?.[0]?.message?.content || "No response received."

      // 5. Insert AI response into Supabase chat_messages
      const { data: insertedMsg, error: insertError } = await supabase
        .from('chat_messages')
        .insert([{
          session_id: activeSessionId,
          sender: 'ai',
          content: aiText
        }])
        .select()

      if (insertError) throw insertError

      const newMsgId = insertedMsg && insertedMsg.length > 0 ? insertedMsg[0].id : Date.now().toString()

      setMessages(prev => [
        ...prev,
        {
          id: newMsgId,
          sender: 'ai',
          text: aiText,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ])
    } catch (err) {
      console.error('AI assistant error:', err)
      setMessages(prev => [
        ...prev,
        {
          id: Date.now().toString(),
          sender: 'ai',
          text: `⚠️ Error: ${err.message || 'Failed to get response from AI. Please try again later.'}`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ])
    } finally {
      setIsTyping(false)
    }
  }

  const handleSendMessage = async (e) => {
    if (e) e.preventDefault()
    if (!inputText.trim() || !activeSessionId) return

    const userText = inputText
    setInputText('')

    try {
      // Check if this is the first message to update the session title
      let isFirstMessage = messages.length === 0
      let currentSessionId = activeSessionId

      if (isFirstMessage) {
        const titleWords = userText.trim().split(/\s+/).slice(0, 5).join(' ')
        const newTitle = titleWords || 'New Chat'
        
        await supabase
          .from('chat_sessions')
          .update({ title: newTitle })
          .eq('id', currentSessionId)
        
        setSessions(prev => prev.map(s => s.id === currentSessionId ? { ...s, title: newTitle } : s))
      }

      // Insert message into Supabase
      const { data: insertedMsg, error } = await supabase
        .from('chat_messages')
        .insert([{
          session_id: currentSessionId,
          sender: 'user',
          content: userText
        }])
        .select()

      if (error) throw error

      const newMsgId = insertedMsg && insertedMsg.length > 0 ? insertedMsg[0].id : Date.now().toString()

      const userMessage = {
        id: newMsgId,
        sender: 'user',
        text: userText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }

      const updatedHistory = [...messages, userMessage]
      setMessages(updatedHistory)
      
      // Get AI response
      getAIResponse(userText, updatedHistory)
    } catch (err) {
      console.error('Error sending message:', err)
    }
  }

  const handleQuickPrompt = async (promptText) => {
    if (!activeSessionId || isTyping) return

    try {
      let isFirstMessage = messages.length === 0
      let currentSessionId = activeSessionId

      if (isFirstMessage) {
        const titleWords = promptText.trim().split(/\s+/).slice(0, 5).join(' ')
        const newTitle = titleWords || 'New Chat'
        
        await supabase
          .from('chat_sessions')
          .update({ title: newTitle })
          .eq('id', currentSessionId)
        
        setSessions(prev => prev.map(s => s.id === currentSessionId ? { ...s, title: newTitle } : s))
      }

      // Insert message into Supabase
      const { data: insertedMsg, error } = await supabase
        .from('chat_messages')
        .insert([{
          session_id: currentSessionId,
          sender: 'user',
          content: promptText
        }])
        .select()

      if (error) throw error

      const newMsgId = insertedMsg && insertedMsg.length > 0 ? insertedMsg[0].id : Date.now().toString()

      const userMessage = {
        id: newMsgId,
        sender: 'user',
        text: promptText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }

      const updatedHistory = [...messages, userMessage]
      setMessages(updatedHistory)
      
      // Get AI response
      getAIResponse(promptText, updatedHistory)
    } catch (err) {
      console.error('Error sending quick prompt:', err)
    }
  }

  // Filter sessions by search query
  const filteredSessions = sessions.filter(sess => 
    sess.title && sess.title.toLowerCase().includes(searchSessionQuery.toLowerCase())
  )

  if (loading) {
    return <div className="text-gray-400 text-lg p-6">Loading academic assistant...</div>
  }

  return (
    <div className="flex flex-col h-[calc(100vh-3rem)] text-white">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold">AI Academic Copilot</h1>
        <p className="text-gray-400 text-sm mt-1">Get customized revision schedules and smart performance reviews.</p>
      </div>

      <div className="flex-1 flex gap-6 min-h-0 bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        {/* Left Sidebar: Chat Sessions History & Prompts */}
        <div className="hidden md:flex w-72 flex-col bg-gray-950 p-4 border-r border-gray-850">
          <button
            onClick={handleNewSession}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-lg py-2.5 mb-4 transition-colors flex items-center justify-center gap-1.5"
          >
            ➕ New Chat
          </button>

          <div className="mb-4">
            <input
              type="text"
              placeholder="Search chats..."
              value={searchSessionQuery}
              onChange={(e) => setSearchSessionQuery(e.target.value)}
              className="w-full bg-gray-800 border border-gray-700 text-white placeholder-gray-500 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <h2 className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-2 px-1">Chat History</h2>
          <div className="flex-1 overflow-y-auto space-y-1 pr-1">
            {filteredSessions.length === 0 ? (
              <div className="text-center text-gray-500 text-xs py-8">
                No chat history found.
              </div>
            ) : (
              filteredSessions.map(sess => {
                const dateStr = sess.created_at
                  ? new Date(sess.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric'
                    })
                  : ''
                
                return (
                  <div
                    key={sess.id}
                    onClick={() => setActiveSessionId(sess.id)}
                    className={`p-2.5 rounded-lg cursor-pointer transition-colors group relative ${
                      sess.id === activeSessionId
                        ? 'bg-blue-600/10 border border-blue-500/30'
                        : 'hover:bg-gray-850 border border-transparent'
                    }`}
                  >
                    <h3 className="font-semibold text-xs truncate text-gray-200 group-hover:text-blue-400 transition-colors mb-0.5">
                      {sess.title || 'New Chat'}
                    </h3>
                    <span className="text-[9px] text-gray-500">{dateStr}</span>
                  </div>
                )
              })
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-gray-850 space-y-2">
            <h2 className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 mb-2 px-1">Study Prompts</h2>
            <button
              onClick={() => handleQuickPrompt("📊 Analyze my performance")}
              disabled={isTyping}
              className="w-full text-left bg-gray-900 hover:bg-gray-800 border border-gray-800/80 p-2.5 rounded-lg text-[11px] font-medium transition-colors hover:border-blue-500/30 truncate"
            >
              Analyze Grades & Stats
            </button>
            <button
              onClick={() => handleQuickPrompt("📅 Generate a study schedule")}
              disabled={isTyping}
              className="w-full text-left bg-gray-900 hover:bg-gray-800 border border-gray-800/80 p-2.5 rounded-lg text-[11px] font-medium transition-colors hover:border-blue-500/30 truncate"
            >
              Weekly Study Plan
            </button>
            <button
              onClick={() => handleQuickPrompt("📝 Show study tips")}
              disabled={isTyping}
              className="w-full text-left bg-gray-900 hover:bg-gray-800 border border-gray-800/80 p-2.5 rounded-lg text-[11px] font-medium transition-colors hover:border-blue-500/30 truncate"
            >
              Active Recall Hacks
            </button>
          </div>
        </div>

        {/* Right Pane: Chat Thread */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Messages Container */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.length === 0 && !isTyping ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-gray-500 max-w-md mx-auto">
                <span className="text-4xl mb-4">💬</span>
                <h3 className="text-white font-semibold mb-2">New Conversation Started</h3>
                <p className="text-sm">Ask Copilot to analyze your performance, create a revision plan, or explain complex syllabus topics.</p>
              </div>
            ) : (
              messages.map(msg => (
                <div
                  key={msg.id}
                  className={`flex flex-col max-w-[80%] ${
                    msg.sender === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                  }`}
                >
                  <div
                    className={`px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-line ${
                      msg.sender === 'user'
                        ? 'bg-blue-600 text-white rounded-tr-none'
                        : 'bg-gray-800 text-gray-250 rounded-tl-none border border-gray-750'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[10px] text-gray-500 mt-1 px-1">{msg.time}</span>
                </div>
              ))
            )}

            {isTyping && (
              <div className="flex flex-col items-start mr-auto max-w-[80%]">
                <div className="bg-gray-800 border border-gray-750 text-gray-400 px-4 py-3 rounded-2xl rounded-tl-none text-xs flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce [animation-delay:0.4s]" />
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Form input */}
          <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-850 bg-gray-950/60 flex gap-3">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask Copilot something..."
              disabled={isTyping}
              className="flex-1 bg-gray-800 border border-gray-700 text-white placeholder-gray-500 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={isTyping || !inputText.trim()}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-800/40 disabled:cursor-not-allowed text-white font-medium text-sm rounded-lg px-4 py-2.5 transition-colors"
            >
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}