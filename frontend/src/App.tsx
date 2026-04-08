import { useState, useRef, useEffect } from 'react'
import { Send, Search, Globe, Activity, Stethoscope, Pill, ChevronDown, Loader2, BookOpen } from 'lucide-react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

interface ICDResult {
  code: string
  version: string
  nameEn: string
  nameTh: string
  category: string
  categoryTh: string
  description: string
  descriptionTh: string
  symptoms: string[]
  keywords: string[]
}

interface ChatMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
  results?: ICDResult[]
  timestamp: Date
}

function ICDCard({ result, language }: { result: ICDResult; language: string }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="bg-white border border-blue-100 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden">
      <div
        className="p-3 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded text-xs font-bold ${
              result.version === 'ICD-10'
                ? 'bg-blue-100 text-blue-800'
                : 'bg-orange-100 text-orange-800'
            }`}>
              {result.version}
            </span>
            <span className="font-mono font-bold text-blue-900 text-sm">{result.code}</span>
          </div>
          <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
        </div>
        <h3 className="mt-1.5 font-semibold text-gray-900 text-sm">
          {language === 'th' ? result.nameTh : result.nameEn}
        </h3>
        <p className="text-xs text-gray-500 mt-0.5">
          {language === 'th' ? result.nameEn : result.nameTh}
        </p>
      </div>
      {expanded && (
        <div className="px-3 pb-3 border-t border-blue-50 pt-2 space-y-2">
          <div>
            <span className="text-xs font-medium text-blue-700">
              {language === 'th' ? 'หมวดหมู่' : 'Category'}:
            </span>
            <span className="text-xs text-gray-600 ml-1">
              {language === 'th' ? result.categoryTh : result.category}
            </span>
          </div>
          <div>
            <span className="text-xs font-medium text-blue-700">
              {language === 'th' ? 'คำอธิบาย' : 'Description'}:
            </span>
            <p className="text-xs text-gray-600 mt-0.5">
              {language === 'th' ? result.descriptionTh : result.description}
            </p>
          </div>
          {result.symptoms.length > 0 && (
            <div>
              <span className="text-xs font-medium text-blue-700">
                {language === 'th' ? 'อาการ' : 'Symptoms'}:
              </span>
              <div className="flex flex-wrap gap-1 mt-1">
                {result.symptoms.slice(0, 8).map((sym, idx) => (
                  <span key={idx} className="px-1.5 py-0.5 bg-orange-50 text-orange-700 rounded text-xs">
                    {sym}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function QuickAction({ icon: Icon, label, onClick }: { icon: React.ElementType; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 px-3 py-2 bg-white border border-blue-200 rounded-lg text-sm text-blue-700 hover:bg-blue-50 hover:border-blue-300 transition-colors duration-200 shadow-sm"
    >
      <Icon className="w-4 h-4 text-orange-500" />
      <span>{label}</span>
    </button>
  )
}

function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [language, setLanguage] = useState<'th' | 'en'>('th')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const msgIdRef = useRef(0)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const sendMessage = async (text: string) => {
    if (!text.trim() || loading) return

    const userMsg: ChatMessage = {
      id: ++msgIdRef.current,
      role: 'user',
      content: text.trim(),
      timestamp: new Date(),
    }

    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const res = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text.trim(), language }),
      })

      const data = await res.json()

      const assistantMsg: ChatMessage = {
        id: ++msgIdRef.current,
        role: 'assistant',
        content: data.response,
        results: data.results,
        timestamp: new Date(),
      }

      setMessages(prev => [...prev, assistantMsg])
    } catch {
      const errorMsg: ChatMessage = {
        id: ++msgIdRef.current,
        role: 'assistant',
        content: language === 'th'
          ? 'ขออภัย เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง'
          : 'Sorry, there was a connection error. Please try again.',
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, errorMsg])
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    sendMessage(input)
  }

  const quickActions = language === 'th'
    ? [
        { icon: Stethoscope, label: 'เบาหวาน' },
        { icon: Activity, label: 'ความดันโลหิตสูง' },
        { icon: Pill, label: 'ยา metformin' },
        { icon: Search, label: 'ปวดหัว' },
        { icon: BookOpen, label: 'E11' },
      ]
    : [
        { icon: Stethoscope, label: 'Diabetes' },
        { icon: Activity, label: 'Hypertension' },
        { icon: Pill, label: 'Metformin' },
        { icon: Search, label: 'Headache' },
        { icon: BookOpen, label: 'E11' },
      ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-orange-50 flex flex-col">
      {/* Header */}
      <header className="bg-gradient-to-r from-blue-800 to-blue-900 text-white shadow-lg">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-orange-500 p-2 rounded-lg shadow-md">
                <Stethoscope className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">ICD-10/9 AI Chat</h1>
                <p className="text-blue-200 text-xs">
                  {language === 'th'
                    ? 'ระบบค้นหารหัสโรคอัจฉริยะ ไทย-อังกฤษ'
                    : 'Smart Medical Code Lookup - Thai & English'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setLanguage(language === 'th' ? 'en' : 'th')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-700 hover:bg-blue-600 rounded-lg text-sm transition-colors duration-200"
            >
              <Globe className="w-4 h-4" />
              <span>{language === 'th' ? 'EN' : 'TH'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 py-4 space-y-4">
          {messages.length === 0 && (
            <div className="text-center py-12 space-y-6">
              <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-blue-100 to-orange-100 rounded-full">
                <Stethoscope className="w-10 h-10 text-blue-700" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-800">
                  {language === 'th'
                    ? 'ยินดีต้อนรับสู่ ICD-10/9 AI Chat'
                    : 'Welcome to ICD-10/9 AI Chat'}
                </h2>
                <p className="text-gray-500 mt-2 max-w-md mx-auto text-sm">
                  {language === 'th'
                    ? 'ค้นหารหัสโรค ICD-10/ICD-9 ด้วยชื่อโรค อาการ ชื่อยา หรือรหัส ICD ได้ทั้งภาษาไทยและอังกฤษ'
                    : 'Search ICD-10/ICD-9 codes by disease name, symptoms, drug name, or ICD code in both Thai and English'}
                </p>
              </div>

              {/* Quick Actions */}
              <div>
                <p className="text-xs text-gray-400 mb-3">
                  {language === 'th' ? 'ลองค้นหา:' : 'Try searching:'}
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {quickActions.map((action, idx) => (
                    <QuickAction
                      key={idx}
                      icon={action.icon}
                      label={action.label}
                      onClick={() => sendMessage(action.label)}
                    />
                  ))}
                </div>
              </div>

              {/* Features */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg mx-auto mt-6">
                <div className="bg-white p-3 rounded-lg border border-blue-100 shadow-sm">
                  <Search className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                  <p className="text-xs text-gray-600 font-medium">
                    {language === 'th' ? 'ค้นหาอัจฉริยะ' : 'Smart Search'}
                  </p>
                </div>
                <div className="bg-white p-3 rounded-lg border border-blue-100 shadow-sm">
                  <Globe className="w-5 h-5 text-orange-500 mx-auto mb-1" />
                  <p className="text-xs text-gray-600 font-medium">
                    {language === 'th' ? 'ไทย & อังกฤษ' : 'Thai & English'}
                  </p>
                </div>
                <div className="bg-white p-3 rounded-lg border border-blue-100 shadow-sm">
                  <Activity className="w-5 h-5 text-blue-600 mx-auto mb-1" />
                  <p className="text-xs text-gray-600 font-medium">ICD-10 & ICD-9</p>
                </div>
              </div>
            </div>
          )}

          {/* Messages */}
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-3xl ${msg.role === 'user' ? 'order-1' : ''}`}>
                {msg.role === 'user' ? (
                  <div className="bg-blue-800 text-white px-4 py-2.5 rounded-2xl rounded-br-sm shadow-md">
                    <p className="text-sm">{msg.content}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="bg-white px-4 py-3 rounded-2xl rounded-bl-sm shadow-sm border border-gray-100">
                      <p className="text-sm text-gray-800 whitespace-pre-line">{msg.content}</p>
                    </div>
                    {msg.results && msg.results.length > 0 && (
                      <div className="grid gap-2">
                        {msg.results.map((result, idx) => (
                          <ICDCard key={idx} result={result} language={language} />
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <p className={`text-xs mt-1 ${msg.role === 'user' ? 'text-right text-gray-400' : 'text-gray-400'}`}>
                  {msg.timestamp.toLocaleTimeString(language === 'th' ? 'th-TH' : 'en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>
          ))}

          {/* Loading indicator */}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-white px-4 py-3 rounded-2xl rounded-bl-sm shadow-sm border border-gray-100">
                <div className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />
                  <span className="text-sm text-gray-500">
                    {language === 'th' ? 'กำลังค้นหา...' : 'Searching...'}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input Area */}
      <div className="border-t border-gray-200 bg-white shadow-lg">
        <div className="max-w-4xl mx-auto px-4 py-3">
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                language === 'th'
                  ? 'พิมพ์ชื่อโรค อาการ ชื่อยา หรือรหัส ICD...'
                  : 'Type disease name, symptoms, drug name, or ICD code...'
              }
              className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="px-4 py-2.5 bg-gradient-to-r from-blue-700 to-blue-800 text-white rounded-xl hover:from-blue-800 hover:to-blue-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-md hover:shadow-lg"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          <p className="text-center text-xs text-gray-400 mt-2">
            {language === 'th'
              ? 'ICD-10/9 AI Chat - ระบบค้นหารหัสโรคอัจฉริยะ ฟรี 100%'
              : 'ICD-10/9 AI Chat - Smart Medical Code Lookup - 100% Free'}
          </p>
        </div>
      </div>
    </div>
  )
}

export default App
