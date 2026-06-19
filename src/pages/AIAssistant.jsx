import { useEffect, useState, useRef } from 'react'
import { supabase } from '../supabase'

export default function AIAssistant() {
  const [subjects, setSubjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'ai',
      text: "Hello! I am AcadOS Copilot, your personalized academic assistant. I can help analyze your performance, suggest custom study plans, and guide you through your registered subjects. How can I help you today?",
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ])
  const [inputText, setInputText] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const chatEndRef = useRef(null)

  // Fetch subjects list on load for initial sidebar display if needed
  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true)
        const { data: subData } = await supabase.from('subjects').select('*')
        setSubjects(subData || [])
      } catch (err) {
        console.error('Error fetching academic context for AI:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  // Auto scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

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

      // Include system prompt at the beginning, followed by history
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

      setMessages(prev => [
        ...prev,
        {
          id: Date.now().toString(),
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

  const handleSendMessage = (e) => {
    if (e) e.preventDefault()
    if (!inputText.trim()) return

    const userMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: inputText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }

    const updatedHistory = [...messages, userMessage]
    setMessages(updatedHistory)
    setInputText('')
    getAIResponse(inputText, updatedHistory)
  }

  const handleQuickPrompt = (promptText) => {
    const userMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: promptText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }

    const updatedHistory = [...messages, userMessage]
    setMessages(updatedHistory)
    getAIResponse(promptText, updatedHistory)
  }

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
        {/* Left pane: Quick templates */}
        <div className="hidden md:flex w-72 flex-col bg-gray-950 p-4 border-r border-gray-850">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-4">Study Prompts</h2>
          <div className="space-y-3">
            <button
              onClick={() => handleQuickPrompt("📊 Analyze my performance")}
              disabled={isTyping}
              className="w-full text-left bg-gray-900 hover:bg-gray-800 border border-gray-800/80 p-3 rounded-lg text-xs font-medium transition-colors hover:border-blue-500/30"
            >
              Analyze Grades & Stats
            </button>
            <button
              onClick={() => handleQuickPrompt("📅 Generate a study schedule")}
              disabled={isTyping}
              className="w-full text-left bg-gray-900 hover:bg-gray-800 border border-gray-800/80 p-3 rounded-lg text-xs font-medium transition-colors hover:border-blue-500/30"
            >
              Weekly Study Plan
            </button>
            <button
              onClick={() => handleQuickPrompt("📝 Show study tips")}
              disabled={isTyping}
              className="w-full text-left bg-gray-900 hover:bg-gray-800 border border-gray-800/80 p-3 rounded-lg text-xs font-medium transition-colors hover:border-blue-500/30"
            >
              Active Recall Hacks
            </button>
          </div>
          
          <div className="mt-auto bg-gray-900/50 p-3 rounded-lg border border-gray-850 text-[10px] text-gray-500 leading-relaxed">
            ℹ️ Copilot checks your Supabase tables to provide accurate metrics about your grades.
          </div>
        </div>

        {/* Right pane: Chat thread */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Messages Container */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.map(msg => (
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
            ))}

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