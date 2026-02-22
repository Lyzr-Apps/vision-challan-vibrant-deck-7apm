'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  FiCamera, FiAlertTriangle, FiSearch, FiSend, FiMessageSquare, FiX,
  FiChevronRight, FiDownload, FiSettings, FiActivity, FiCheck, FiXCircle,
  FiEye, FiClock, FiChevronLeft, FiMenu, FiHome, FiList, FiLoader
} from 'react-icons/fi'
import {
  HiOutlineShieldCheck, HiOutlineBell, HiOutlineDocumentText
} from 'react-icons/hi'

// ===================== TYPES =====================

interface Violation {
  id: string
  type: 'red-light' | 'no-helmet' | 'no-seatbelt' | 'wrong-lane' | 'over-speeding'
  plateNumber: string
  timestamp: string
  location: string
  cameraId: string
  cameraName: string
  confidence: number
  speed?: number
  vehicleType: string
  ownerName: string
  fineAmount: number
  status: 'pending' | 'approved' | 'dismissed'
  challanId?: string
}

interface CameraFeed {
  id: string
  name: string
  location: string
  status: 'live' | 'offline' | 'maintenance'
  violationCount: number
}

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: string
  data?: {
    summary?: string
    details?: string
    data_points?: Array<{ label: string; value: string }>
    recommendations?: string
  }
}

interface ChallanData {
  challan_number?: string
  notice_subject?: string
  notice_body?: string
  fine_amount?: string
  payment_deadline?: string
  legal_references?: string
  appeal_info?: string
}

// ===================== CONSTANTS =====================

const VIOLATION_INTELLIGENCE_AGENT = '699acce7cb8328ece944938c'
const CHALLAN_NOTIFICATION_AGENT = '699acce7818a4b0c3ee82993'

const VIOLATION_COLORS: Record<string, string> = {
  'red-light': 'bg-red-500/15 text-red-400 border-red-500/30',
  'no-helmet': 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  'no-seatbelt': 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  'wrong-lane': 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  'over-speeding': 'bg-purple-500/15 text-purple-400 border-purple-500/30',
}

const VIOLATION_LABELS: Record<string, string> = {
  'red-light': 'Red Light',
  'no-helmet': 'No Helmet',
  'no-seatbelt': 'No Seatbelt',
  'wrong-lane': 'Wrong Lane',
  'over-speeding': 'Over Speeding',
}

// ===================== MOCK DATA =====================

const MOCK_CAMERAS: CameraFeed[] = [
  { id: 'CAM-001', name: 'Camera 01', location: 'MG Road Junction', status: 'live', violationCount: 12 },
  { id: 'CAM-002', name: 'Camera 02', location: 'Andheri Signal', status: 'live', violationCount: 8 },
  { id: 'CAM-003', name: 'Camera 03', location: 'Dadar Bridge', status: 'live', violationCount: 5 },
  { id: 'CAM-004', name: 'Camera 04', location: 'Bandra Flyover', status: 'offline', violationCount: 0 },
]

const MOCK_VIOLATIONS: Violation[] = [
  { id: 'VIO-001', type: 'red-light', plateNumber: 'MH 02 AB 1234', timestamp: '2025-02-22 09:14:32', location: 'MG Road Junction', cameraId: 'CAM-001', cameraName: 'Camera 01', confidence: 94, speed: 45, vehicleType: 'Sedan', ownerName: 'Rajesh Kumar', fineAmount: 5000, status: 'pending' },
  { id: 'VIO-002', type: 'no-helmet', plateNumber: 'MH 04 CD 5678', timestamp: '2025-02-22 09:12:18', location: 'Andheri Signal', cameraId: 'CAM-002', cameraName: 'Camera 02', confidence: 89, vehicleType: 'Two-Wheeler', ownerName: 'Priya Sharma', fineAmount: 1000, status: 'pending' },
  { id: 'VIO-003', type: 'over-speeding', plateNumber: 'MH 01 EF 9012', timestamp: '2025-02-22 09:08:45', location: 'Dadar Bridge', cameraId: 'CAM-003', cameraName: 'Camera 03', confidence: 97, speed: 92, vehicleType: 'SUV', ownerName: 'Amit Patel', fineAmount: 2000, status: 'pending' },
  { id: 'VIO-004', type: 'wrong-lane', plateNumber: 'MH 03 GH 3456', timestamp: '2025-02-22 08:55:12', location: 'MG Road Junction', cameraId: 'CAM-001', cameraName: 'Camera 01', confidence: 86, speed: 38, vehicleType: 'Truck', ownerName: 'Suresh Reddy', fineAmount: 1500, status: 'pending' },
  { id: 'VIO-005', type: 'no-seatbelt', plateNumber: 'MH 02 IJ 7890', timestamp: '2025-02-22 08:42:33', location: 'Andheri Signal', cameraId: 'CAM-002', cameraName: 'Camera 02', confidence: 91, vehicleType: 'Hatchback', ownerName: 'Meera Nair', fineAmount: 1000, status: 'pending' },
  { id: 'VIO-006', type: 'red-light', plateNumber: 'MH 05 KL 2345', timestamp: '2025-02-22 08:30:09', location: 'Bandra Flyover', cameraId: 'CAM-004', cameraName: 'Camera 04', confidence: 92, speed: 52, vehicleType: 'Sedan', ownerName: 'Vikram Singh', fineAmount: 5000, status: 'approved', challanId: 'CH-202502-0012' },
  { id: 'VIO-007', type: 'no-helmet', plateNumber: 'MH 01 MN 6789', timestamp: '2025-02-22 08:15:44', location: 'Dadar Bridge', cameraId: 'CAM-003', cameraName: 'Camera 03', confidence: 88, vehicleType: 'Two-Wheeler', ownerName: 'Deepak Joshi', fineAmount: 1000, status: 'approved', challanId: 'CH-202502-0011' },
  { id: 'VIO-008', type: 'over-speeding', plateNumber: 'MH 04 OP 0123', timestamp: '2025-02-22 07:58:21', location: 'MG Road Junction', cameraId: 'CAM-001', cameraName: 'Camera 01', confidence: 95, speed: 88, vehicleType: 'Sports Car', ownerName: 'Anil Kapoor', fineAmount: 2000, status: 'dismissed' },
  { id: 'VIO-009', type: 'wrong-lane', plateNumber: 'MH 02 QR 4567', timestamp: '2025-02-22 07:45:10', location: 'Andheri Signal', cameraId: 'CAM-002', cameraName: 'Camera 02', confidence: 83, speed: 35, vehicleType: 'Auto-Rickshaw', ownerName: 'Mohammed Ali', fineAmount: 1500, status: 'pending' },
  { id: 'VIO-010', type: 'no-seatbelt', plateNumber: 'MH 03 ST 8901', timestamp: '2025-02-22 07:30:55', location: 'Dadar Bridge', cameraId: 'CAM-003', cameraName: 'Camera 03', confidence: 90, vehicleType: 'Sedan', ownerName: 'Lakshmi Devi', fineAmount: 1000, status: 'approved', challanId: 'CH-202502-0010' },
  { id: 'VIO-011', type: 'red-light', plateNumber: 'MH 01 UV 2345', timestamp: '2025-02-22 07:12:08', location: 'Bandra Flyover', cameraId: 'CAM-004', cameraName: 'Camera 04', confidence: 96, speed: 60, vehicleType: 'SUV', ownerName: 'Rahul Deshmukh', fineAmount: 5000, status: 'pending' },
  { id: 'VIO-012', type: 'no-helmet', plateNumber: 'MH 05 WX 6789', timestamp: '2025-02-22 06:55:33', location: 'MG Road Junction', cameraId: 'CAM-001', cameraName: 'Camera 01', confidence: 87, vehicleType: 'Two-Wheeler', ownerName: 'Pooja Mehta', fineAmount: 1000, status: 'dismissed' },
]

const EXTENDED_HISTORY: Violation[] = [
  ...MOCK_VIOLATIONS,
  { id: 'VIO-013', type: 'over-speeding', plateNumber: 'MH 02 YZ 1122', timestamp: '2025-02-21 18:22:10', location: 'Andheri Signal', cameraId: 'CAM-002', cameraName: 'Camera 02', confidence: 93, speed: 95, vehicleType: 'SUV', ownerName: 'Kiran Rao', fineAmount: 2000, status: 'approved', challanId: 'CH-202502-0009' },
  { id: 'VIO-014', type: 'no-seatbelt', plateNumber: 'MH 03 AB 3344', timestamp: '2025-02-21 16:40:55', location: 'Dadar Bridge', cameraId: 'CAM-003', cameraName: 'Camera 03', confidence: 85, vehicleType: 'Hatchback', ownerName: 'Neha Gupta', fineAmount: 1000, status: 'dismissed' },
  { id: 'VIO-015', type: 'red-light', plateNumber: 'MH 01 CD 5566', timestamp: '2025-02-21 14:08:22', location: 'MG Road Junction', cameraId: 'CAM-001', cameraName: 'Camera 01', confidence: 98, speed: 55, vehicleType: 'Sedan', ownerName: 'Sanjay Mishra', fineAmount: 5000, status: 'approved', challanId: 'CH-202502-0008' },
  { id: 'VIO-016', type: 'wrong-lane', plateNumber: 'MH 04 EF 7788', timestamp: '2025-02-21 11:55:40', location: 'Bandra Flyover', cameraId: 'CAM-004', cameraName: 'Camera 04', confidence: 81, speed: 42, vehicleType: 'Truck', ownerName: 'Ganesh Patil', fineAmount: 1500, status: 'approved', challanId: 'CH-202502-0007' },
  { id: 'VIO-017', type: 'no-helmet', plateNumber: 'MH 02 GH 9900', timestamp: '2025-02-21 09:30:15', location: 'Andheri Signal', cameraId: 'CAM-002', cameraName: 'Camera 02', confidence: 90, vehicleType: 'Two-Wheeler', ownerName: 'Ravi Shankar', fineAmount: 1000, status: 'pending' },
  { id: 'VIO-018', type: 'over-speeding', plateNumber: 'MH 05 IJ 1234', timestamp: '2025-02-20 20:10:30', location: 'Dadar Bridge', cameraId: 'CAM-003', cameraName: 'Camera 03', confidence: 94, speed: 105, vehicleType: 'Sports Car', ownerName: 'Arjun Malhotra', fineAmount: 4000, status: 'approved', challanId: 'CH-202502-0006' },
  { id: 'VIO-019', type: 'red-light', plateNumber: 'MH 01 KL 5678', timestamp: '2025-02-20 17:45:05', location: 'MG Road Junction', cameraId: 'CAM-001', cameraName: 'Camera 01', confidence: 91, speed: 48, vehicleType: 'Sedan', ownerName: 'Sunita Verma', fineAmount: 5000, status: 'dismissed' },
  { id: 'VIO-020', type: 'no-seatbelt', plateNumber: 'MH 03 MN 9012', timestamp: '2025-02-20 15:20:18', location: 'Bandra Flyover', cameraId: 'CAM-004', cameraName: 'Camera 04', confidence: 87, vehicleType: 'SUV', ownerName: 'Divya Krishnan', fineAmount: 1000, status: 'approved', challanId: 'CH-202502-0005' },
]

// ===================== HELPERS =====================

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-2 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-sm mt-2 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-xs leading-relaxed">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-xs leading-relaxed">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-0.5" />
        return <p key={i} className="text-xs leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'pending': return <Badge variant="outline" className="bg-yellow-500/10 text-yellow-400 border-yellow-500/30 text-[10px] px-1.5 py-0">Pending</Badge>
    case 'approved': return <Badge variant="outline" className="bg-green-500/10 text-green-400 border-green-500/30 text-[10px] px-1.5 py-0">Approved</Badge>
    case 'dismissed': return <Badge variant="outline" className="bg-muted text-muted-foreground border-border text-[10px] px-1.5 py-0">Dismissed</Badge>
    default: return <Badge variant="outline" className="text-[10px] px-1.5 py-0">{status}</Badge>
  }
}

// ===================== ERROR BOUNDARY =====================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-sm text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ===================== SUBCOMPONENTS =====================

function StatCard({ label, value, icon, trend }: { label: string; value: string | number; icon: React.ReactNode; trend?: string }) {
  return (
    <Card className="border-border bg-card shadow-none">
      <CardContent className="p-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{label}</p>
            <p className="text-xl font-semibold text-foreground mt-0.5">{value}</p>
            {trend && <p className="text-[10px] text-green-400 mt-0.5">{trend}</p>}
          </div>
          <div className="h-9 w-9 rounded-sm bg-primary/10 flex items-center justify-center text-primary">
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function CameraFeedCard({ camera }: { camera: CameraFeed }) {
  const isLive = camera.status === 'live'
  return (
    <Card className="border-border bg-card shadow-none overflow-hidden">
      <CardContent className="p-0">
        <div className="relative aspect-video bg-secondary/50 flex items-center justify-center overflow-hidden">
          <FiCamera className="h-8 w-8 text-muted-foreground/20" />
          {isLive && (
            <>
              <div className="absolute top-2 left-2 flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
                <span className="text-[9px] font-medium text-red-400 uppercase tracking-wider">Live</span>
              </div>
              <div className="absolute top-[30%] left-[25%] w-12 h-16 border border-green-400/50 rounded-sm" />
              <div className="absolute top-[35%] left-[55%] w-8 h-10 border border-yellow-400/40 rounded-sm" />
              <div className="absolute bottom-[25%] right-[25%] w-10 h-8 border border-blue-400/40 rounded-sm" />
            </>
          )}
          {!isLive && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">{camera.status}</span>
            </div>
          )}
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-2">
            <p className="text-[10px] text-white/90 font-medium">{camera.name}</p>
            <p className="text-[9px] text-white/60">{camera.location}</p>
          </div>
          {isLive && camera.violationCount > 0 && (
            <div className="absolute top-2 right-2">
              <Badge variant="outline" className="bg-red-500/20 text-red-400 border-red-500/30 text-[9px] px-1 py-0">{camera.violationCount}</Badge>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function ViolationCard({ violation, onClick }: { violation: Violation; onClick: () => void }) {
  return (
    <div className="flex items-center gap-2.5 p-2 rounded-sm border border-border bg-card hover:border-primary/30 cursor-pointer transition-colors" onClick={onClick}>
      <div className="h-10 w-10 rounded-sm bg-secondary flex items-center justify-center flex-shrink-0">
        <FiCamera className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className={cn('text-[9px] px-1 py-0 border', VIOLATION_COLORS[violation.type] ?? '')}>
            {VIOLATION_LABELS[violation.type] ?? violation.type}
          </Badge>
          {getStatusBadge(violation.status)}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-xs font-medium text-foreground">{violation.plateNumber}</span>
          <span className="text-[10px] text-muted-foreground">{violation.timestamp?.split(' ')?.[1] ?? ''}</span>
        </div>
      </div>
      <div className="text-right flex-shrink-0">
        <p className="text-xs font-medium text-foreground">{violation.confidence}%</p>
        <p className="text-[10px] text-muted-foreground">conf.</p>
      </div>
      <FiChevronRight className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
    </div>
  )
}

function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: VIOLATION_INTELLIGENCE_AGENT, name: 'Violation Intelligence', purpose: 'Analyzes traffic data and insights' },
    { id: CHALLAN_NOTIFICATION_AGENT, name: 'Challan Notification', purpose: 'Generates and sends challans' },
  ]
  return (
    <Card className="border-border bg-card shadow-none">
      <CardHeader className="p-2.5 pb-1.5">
        <CardTitle className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <FiActivity className="h-3 w-3" /> Agent Status
        </CardTitle>
      </CardHeader>
      <CardContent className="p-2.5 pt-0 space-y-1.5">
        {agents.map(agent => (
          <div key={agent.id} className="flex items-center gap-2 py-1">
            <span className={cn('h-1.5 w-1.5 rounded-full flex-shrink-0', activeAgentId === agent.id ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/40')} />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-foreground truncate">{agent.name}</p>
              <p className="text-[9px] text-muted-foreground truncate">{agent.purpose}</p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// ===================== MAIN PAGE =====================

export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'review' | 'history'>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Sample data
  const [showSampleData, setShowSampleData] = useState(false)

  // Violations
  const [violations, setViolations] = useState<Violation[]>([])
  const [selectedViolation, setSelectedViolation] = useState<Violation | null>(null)
  const [fineOverride, setFineOverride] = useState('')

  // Filters
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [locationFilter, setLocationFilter] = useState<string>('all')
  const [historyPage, setHistoryPage] = useState(1)
  const historyPageSize = 8

  // Chat
  const [chatOpen, setChatOpen] = useState(false)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)

  // Agent status
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Challan
  const [challanLoading, setChallanLoading] = useState(false)
  const [challanData, setChallanData] = useState<ChallanData | null>(null)
  const [challanDialogOpen, setChallanDialogOpen] = useState(false)
  const [challanError, setChallanError] = useState('')
  const [challanSent, setChallanSent] = useState(false)

  const chatEndRef = useRef<HTMLDivElement>(null)

  // Init sample data
  useEffect(() => {
    if (showSampleData) {
      setViolations(MOCK_VIOLATIONS)
    } else {
      setViolations([])
      setSelectedViolation(null)
    }
  }, [showSampleData])

  // Auto scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages])

  // Reset fine when violation changes
  useEffect(() => {
    if (selectedViolation) {
      setFineOverride(String(selectedViolation.fineAmount))
    }
  }, [selectedViolation])

  // ===== Chat handler =====
  const handleChatSend = useCallback(async (message?: string) => {
    const msg = message ?? chatInput.trim()
    if (!msg) return
    setChatInput('')

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: msg,
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    }
    setChatMessages(prev => [...prev, userMsg])
    setChatLoading(true)
    setActiveAgentId(VIOLATION_INTELLIGENCE_AGENT)

    try {
      const res = await callAIAgent(msg, VIOLATION_INTELLIGENCE_AGENT)
      if (res.success) {
        const data = res?.response?.result
        const agentMsg: ChatMessage = {
          id: `msg-a-${Date.now()}`,
          role: 'agent',
          content: data?.summary ?? data?.text ?? res?.response?.message ?? 'Response received.',
          timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          data: {
            summary: data?.summary ?? undefined,
            details: data?.details ?? undefined,
            data_points: Array.isArray(data?.data_points) ? data.data_points : undefined,
            recommendations: data?.recommendations ?? undefined,
          },
        }
        setChatMessages(prev => [...prev, agentMsg])
      } else {
        const errMsg: ChatMessage = {
          id: `msg-e-${Date.now()}`,
          role: 'agent',
          content: res?.error ?? 'Failed to get a response. Please try again.',
          timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        }
        setChatMessages(prev => [...prev, errMsg])
      }
    } catch {
      const errMsg: ChatMessage = {
        id: `msg-e2-${Date.now()}`,
        role: 'agent',
        content: 'Network error. Please check your connection.',
        timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      }
      setChatMessages(prev => [...prev, errMsg])
    } finally {
      setChatLoading(false)
      setActiveAgentId(null)
    }
  }, [chatInput])

  // ===== Challan handler =====
  const handleGenerateChallan = useCallback(async () => {
    if (!selectedViolation) return
    setChallanLoading(true)
    setChallanError('')
    setActiveAgentId(CHALLAN_NOTIFICATION_AGENT)

    const overrideFine = fineOverride ? parseInt(fineOverride, 10) : selectedViolation.fineAmount
    const message = `Generate a traffic violation challan for the following:\n- Violation Type: ${VIOLATION_LABELS[selectedViolation.type] ?? selectedViolation.type}\n- Vehicle Registration: ${selectedViolation.plateNumber}\n- Owner Name: ${selectedViolation.ownerName}\n- Date/Time: ${selectedViolation.timestamp}\n- Location: ${selectedViolation.location}\n- Camera: ${selectedViolation.cameraName} (${selectedViolation.cameraId})\n- Speed: ${selectedViolation.speed ?? 'N/A'} km/h\n- Confidence Score: ${selectedViolation.confidence}%\n- Fine Amount: INR ${isNaN(overrideFine) ? selectedViolation.fineAmount : overrideFine}\n- Vehicle Type: ${selectedViolation.vehicleType}`

    try {
      const res = await callAIAgent(message, CHALLAN_NOTIFICATION_AGENT)
      if (res.success) {
        const data = res?.response?.result
        setChallanData({
          challan_number: data?.challan_number ?? undefined,
          notice_subject: data?.notice_subject ?? 'Traffic Violation Notice',
          notice_body: data?.notice_body ?? '',
          fine_amount: data?.fine_amount ?? `INR ${isNaN(overrideFine) ? selectedViolation.fineAmount : overrideFine}`,
          payment_deadline: data?.payment_deadline ?? '',
          legal_references: data?.legal_references ?? '',
          appeal_info: data?.appeal_info ?? '',
        })
        setChallanDialogOpen(true)
      } else {
        setChallanError(res?.error ?? 'Failed to generate challan. Please try again.')
      }
    } catch {
      setChallanError('Network error while generating challan.')
    } finally {
      setChallanLoading(false)
      setActiveAgentId(null)
    }
  }, [selectedViolation, fineOverride])

  const handleConfirmChallan = useCallback(() => {
    if (!selectedViolation || !challanData) return
    const challanNum = challanData.challan_number ?? `CH-${Date.now()}`
    setViolations(prev =>
      prev.map(v =>
        v.id === selectedViolation.id ? { ...v, status: 'approved' as const, challanId: challanNum } : v
      )
    )
    setSelectedViolation(prev =>
      prev ? { ...prev, status: 'approved', challanId: challanNum } : prev
    )
    setChallanSent(true)
    setTimeout(() => {
      setChallanDialogOpen(false)
      setChallanData(null)
      setChallanSent(false)
    }, 2000)
  }, [selectedViolation, challanData])

  const handleDismissViolation = useCallback(() => {
    if (!selectedViolation) return
    setViolations(prev =>
      prev.map(v =>
        v.id === selectedViolation.id ? { ...v, status: 'dismissed' as const } : v
      )
    )
    setSelectedViolation(prev =>
      prev ? { ...prev, status: 'dismissed' } : prev
    )
  }, [selectedViolation])

  // ===== Derived =====
  const totalToday = violations.length
  const pendingReview = violations.filter(v => v.status === 'pending').length
  const challansIssued = violations.filter(v => v.status === 'approved').length
  const activeCameras = MOCK_CAMERAS.filter(c => c.status === 'live').length

  const recentViolations = violations
    .filter(v => typeFilter === 'all' || v.type === typeFilter)
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))

  const allHistory = showSampleData ? EXTENDED_HISTORY : []
  const historyData = allHistory
    .filter(v => {
      if (typeFilter !== 'all' && v.type !== typeFilter) return false
      if (statusFilter !== 'all' && v.status !== statusFilter) return false
      if (locationFilter !== 'all' && v.location !== locationFilter) return false
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        if (!v.plateNumber.toLowerCase().includes(q) && !v.ownerName.toLowerCase().includes(q) && !v.id.toLowerCase().includes(q)) return false
      }
      return true
    })
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))

  const historyTotalPages = Math.max(1, Math.ceil(historyData.length / historyPageSize))
  const historyPageData = historyData.slice((historyPage - 1) * historyPageSize, historyPage * historyPageSize)

  const uniqueLocations = Array.from(new Set(allHistory.map(v => v.location)))

  const handleExportCSV = useCallback(() => {
    const headers = ['ID', 'Date', 'Location', 'Type', 'Plate', 'Owner', 'Status', 'Fine', 'Challan ID']
    const rows = historyData.map(v => [v.id, v.timestamp, v.location, VIOLATION_LABELS[v.type] ?? v.type, v.plateNumber, v.ownerName, v.status, `INR ${v.fineAmount}`, v.challanId ?? ''])
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'violations_history.csv'
    a.click()
    URL.revokeObjectURL(url)
  }, [historyData])

  // Nav items
  const navItems = [
    { key: 'dashboard' as const, label: 'Dashboard', icon: <FiHome className="h-4 w-4" /> },
    { key: 'review' as const, label: 'Violations', icon: <FiEye className="h-4 w-4" /> },
    { key: 'history' as const, label: 'History', icon: <FiList className="h-4 w-4" /> },
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground font-sans flex flex-col" style={{ lineHeight: '1.3' }}>
        {/* ===== TOP NAV ===== */}
        <header className="h-11 border-b border-border bg-card flex items-center px-3 gap-3 flex-shrink-0 z-30">
          <button onClick={() => setSidebarCollapsed(prev => !prev)} className="p-1 rounded-sm hover:bg-secondary text-muted-foreground transition-colors">
            <FiMenu className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            <HiOutlineShieldCheck className="h-5 w-5 text-primary" />
            <span className="text-sm font-semibold text-foreground tracking-tight">TrafficGuard AI</span>
          </div>
          <Separator orientation="vertical" className="h-5 mx-1" />
          <Select defaultValue="mumbai">
            <SelectTrigger className="h-7 w-36 text-[11px] bg-secondary border-border shadow-none">
              <SelectValue placeholder="Location" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mumbai">Mumbai Central</SelectItem>
              <SelectItem value="pune">Pune Division</SelectItem>
              <SelectItem value="delhi">Delhi NCR</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex-1" />

          <div className="flex items-center gap-2">
            <Label htmlFor="sample-toggle" className="text-[10px] text-muted-foreground uppercase tracking-wider cursor-pointer">Sample Data</Label>
            <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={setShowSampleData} className="scale-75" />
          </div>

          <Separator orientation="vertical" className="h-5 mx-1" />
          <button onClick={() => setChatOpen(prev => !prev)} className={cn('p-1.5 rounded-sm transition-colors', chatOpen ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary text-muted-foreground')}>
            <FiMessageSquare className="h-4 w-4" />
          </button>
          <Avatar className="h-7 w-7 rounded-sm">
            <AvatarFallback className="bg-secondary text-[10px] text-foreground font-medium rounded-sm">OP</AvatarFallback>
          </Avatar>
        </header>

        <div className="flex flex-1 overflow-hidden">
          {/* ===== SIDEBAR ===== */}
          <aside className={cn('border-r border-border bg-card flex flex-col flex-shrink-0 transition-all duration-200', sidebarCollapsed ? 'w-12' : 'w-40')}>
            <nav className="flex-1 py-2">
              {navItems.map(item => (
                <button
                  key={item.key}
                  onClick={() => {
                    setActiveScreen(item.key)
                    if (item.key !== 'review') setSelectedViolation(null)
                  }}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-3 py-2 text-xs transition-colors',
                    activeScreen === item.key ? 'bg-primary/10 text-primary border-r-2 border-primary' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  )}
                >
                  {item.icon}
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              ))}
              <button className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors mt-1">
                <FiSettings className="h-4 w-4" />
                {!sidebarCollapsed && <span>Settings</span>}
              </button>
            </nav>
            {!sidebarCollapsed && (
              <div className="p-2">
                <AgentStatusPanel activeAgentId={activeAgentId} />
              </div>
            )}
          </aside>

          {/* ===== MAIN CONTENT ===== */}
          <main className="flex-1 overflow-hidden flex flex-col">
            <ScrollArea className="flex-1">
              <div className="p-4">
                {/* ========== DASHBOARD ========== */}
                {activeScreen === 'dashboard' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-4 gap-3">
                      <StatCard label="Violations Today" value={showSampleData ? totalToday : '--'} icon={<FiAlertTriangle className="h-4 w-4" />} trend={showSampleData ? '+3 last hour' : undefined} />
                      <StatCard label="Pending Review" value={showSampleData ? pendingReview : '--'} icon={<FiClock className="h-4 w-4" />} />
                      <StatCard label="Challans Issued" value={showSampleData ? challansIssued : '--'} icon={<HiOutlineDocumentText className="h-4 w-4" />} />
                      <StatCard label="Active Cameras" value={showSampleData ? `${activeCameras}/${MOCK_CAMERAS.length}` : '--'} icon={<FiCamera className="h-4 w-4" />} />
                    </div>

                    <div className="grid grid-cols-5 gap-4">
                      {/* Camera Feeds */}
                      <div className="col-span-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">CCTV Feeds</h2>
                          <Select defaultValue="all">
                            <SelectTrigger className="h-6 w-28 text-[10px] bg-secondary border-border shadow-none">
                              <SelectValue placeholder="All cameras" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All Cameras</SelectItem>
                              {MOCK_CAMERAS.map(c => (
                                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        {showSampleData ? (
                          <div className="grid grid-cols-2 gap-2.5">
                            {MOCK_CAMERAS.map(cam => (
                              <CameraFeedCard key={cam.id} camera={cam} />
                            ))}
                          </div>
                        ) : (
                          <Card className="border-border bg-card shadow-none">
                            <CardContent className="p-8 flex flex-col items-center justify-center text-center">
                              <FiCamera className="h-8 w-8 text-muted-foreground/30 mb-2" />
                              <p className="text-xs text-muted-foreground">No camera feeds available</p>
                              <p className="text-[10px] text-muted-foreground mt-1">Enable Sample Data to preview the dashboard</p>
                            </CardContent>
                          </Card>
                        )}
                      </div>

                      {/* Recent Violations */}
                      <div className="col-span-2 space-y-2">
                        <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Recent Violations</h2>
                        <div className="flex gap-1 flex-wrap">
                          {['all', 'red-light', 'no-helmet', 'no-seatbelt', 'wrong-lane', 'over-speeding'].map(t => (
                            <button
                              key={t}
                              onClick={() => setTypeFilter(t)}
                              className={cn(
                                'px-2 py-0.5 rounded-sm text-[10px] border transition-colors',
                                typeFilter === t
                                  ? 'bg-primary/15 text-primary border-primary/30'
                                  : 'bg-secondary text-muted-foreground border-border hover:text-foreground'
                              )}
                            >
                              {t === 'all' ? 'All' : VIOLATION_LABELS[t] ?? t}
                            </button>
                          ))}
                        </div>
                        {showSampleData ? (
                          <ScrollArea className="h-[360px]">
                            <div className="space-y-1.5 pr-2">
                              {recentViolations.map(v => (
                                <ViolationCard
                                  key={v.id}
                                  violation={v}
                                  onClick={() => {
                                    setSelectedViolation(v)
                                    setActiveScreen('review')
                                  }}
                                />
                              ))}
                              {recentViolations.length === 0 && (
                                <div className="py-8 text-center">
                                  <p className="text-xs text-muted-foreground">No violations match filter</p>
                                </div>
                              )}
                            </div>
                          </ScrollArea>
                        ) : (
                          <Card className="border-border bg-card shadow-none">
                            <CardContent className="p-6 flex flex-col items-center justify-center text-center">
                              <FiAlertTriangle className="h-6 w-6 text-muted-foreground/30 mb-2" />
                              <p className="text-xs text-muted-foreground">No violations detected</p>
                              <p className="text-[10px] text-muted-foreground mt-1">Violations will appear here in real-time</p>
                            </CardContent>
                          </Card>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* ========== REVIEW ========== */}
                {activeScreen === 'review' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <button onClick={() => { setActiveScreen('dashboard'); setSelectedViolation(null) }} className="p-1 rounded-sm hover:bg-secondary text-muted-foreground transition-colors">
                        <FiChevronLeft className="h-4 w-4" />
                      </button>
                      <h2 className="text-sm font-semibold text-foreground">Violation Review</h2>
                      {selectedViolation && (
                        <Badge variant="outline" className="text-[10px] ml-1 border-border">{selectedViolation.id}</Badge>
                      )}
                    </div>

                    {!selectedViolation ? (
                      <Card className="border-border bg-card shadow-none">
                        <CardContent className="p-12 flex flex-col items-center justify-center text-center">
                          <FiEye className="h-8 w-8 text-muted-foreground/30 mb-3" />
                          <p className="text-sm text-muted-foreground">No violation selected</p>
                          <p className="text-[10px] text-muted-foreground mt-1">Select a violation from the dashboard or enable Sample Data</p>
                          {showSampleData && (
                            <div className="mt-4 space-y-1 w-full max-w-xs">
                              {violations.filter(v => v.status === 'pending').slice(0, 4).map(v => (
                                <button
                                  key={v.id}
                                  onClick={() => setSelectedViolation(v)}
                                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-sm border border-border hover:border-primary/30 text-left transition-colors"
                                >
                                  <Badge variant="outline" className={cn('text-[9px] px-1 py-0 border', VIOLATION_COLORS[v.type] ?? '')}>{VIOLATION_LABELS[v.type] ?? v.type}</Badge>
                                  <span className="text-xs text-foreground">{v.plateNumber}</span>
                                  <span className="text-[10px] text-muted-foreground ml-auto">{v.timestamp?.split(' ')?.[1] ?? ''}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ) : (
                      <div className="grid grid-cols-11 gap-3">
                        {/* Left - Evidence */}
                        <div className="col-span-6 space-y-3">
                          <Card className="border-border bg-card shadow-none overflow-hidden">
                            <CardContent className="p-0">
                              <div className="aspect-video bg-secondary/50 flex items-center justify-center relative">
                                <FiCamera className="h-12 w-12 text-muted-foreground/15" />
                                <div className="absolute top-2 left-2">
                                  <Badge variant="outline" className="bg-card/80 text-[9px] px-1.5 py-0 border-border">{selectedViolation.cameraName}</Badge>
                                </div>
                                <div className="absolute top-2 right-2">
                                  <Badge variant="outline" className={cn('text-[9px] px-1.5 py-0 border', VIOLATION_COLORS[selectedViolation.type] ?? '')}>{VIOLATION_LABELS[selectedViolation.type] ?? selectedViolation.type}</Badge>
                                </div>
                                <div className="absolute top-[22%] left-[28%] w-[44%] h-[58%] border-2 border-green-400/60 rounded-sm" />
                                <div className="absolute bottom-3 left-3 right-3 bg-black/60 rounded-sm p-1.5">
                                  <p className="text-[10px] text-white/80">{selectedViolation.location} | {selectedViolation.timestamp}</p>
                                </div>
                              </div>
                            </CardContent>
                          </Card>

                          <div className="grid grid-cols-2 gap-2.5">
                            <Card className="border-border bg-card shadow-none">
                              <CardContent className="p-2.5">
                                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">Plate Crop</p>
                                <div className="h-16 bg-secondary/50 rounded-sm flex items-center justify-center">
                                  <span className="text-sm font-mono font-semibold text-foreground tracking-widest">{selectedViolation.plateNumber}</span>
                                </div>
                              </CardContent>
                            </Card>
                            <Card className="border-border bg-card shadow-none">
                              <CardContent className="p-2.5">
                                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">OCR Extracted</p>
                                <div className="h-16 flex flex-col items-center justify-center">
                                  <span className="text-base font-mono font-bold text-green-400 tracking-wider">{selectedViolation.plateNumber}</span>
                                  <span className="text-[10px] text-muted-foreground mt-1">Confidence: {selectedViolation.confidence}%</span>
                                </div>
                              </CardContent>
                            </Card>
                          </div>
                        </div>

                        {/* Right - Metadata */}
                        <div className="col-span-5 space-y-3">
                          <Card className="border-border bg-card shadow-none">
                            <CardHeader className="p-2.5 pb-1.5">
                              <CardTitle className="text-xs font-medium text-foreground flex items-center justify-between">
                                Violation Details
                                {getStatusBadge(selectedViolation.status)}
                              </CardTitle>
                            </CardHeader>
                            <CardContent className="p-2.5 pt-0 space-y-2">
                              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                                <div>
                                  <p className="text-[10px] text-muted-foreground">Type</p>
                                  <p className="text-xs text-foreground font-medium">{VIOLATION_LABELS[selectedViolation.type] ?? selectedViolation.type}</p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-muted-foreground">Date/Time</p>
                                  <p className="text-xs text-foreground">{selectedViolation.timestamp}</p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-muted-foreground">Location</p>
                                  <p className="text-xs text-foreground">{selectedViolation.location}</p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-muted-foreground">Speed</p>
                                  <p className="text-xs text-foreground">{selectedViolation.speed != null ? `${selectedViolation.speed} km/h` : 'N/A'}</p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-muted-foreground">Registration</p>
                                  <p className="text-xs text-foreground font-mono">{selectedViolation.plateNumber}</p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-muted-foreground">Vehicle Type</p>
                                  <p className="text-xs text-foreground">{selectedViolation.vehicleType}</p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-muted-foreground">Owner</p>
                                  <p className="text-xs text-foreground">{selectedViolation.ownerName}</p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-muted-foreground">Camera</p>
                                  <p className="text-xs text-foreground">{selectedViolation.cameraName} ({selectedViolation.cameraId})</p>
                                </div>
                                <div>
                                  <p className="text-[10px] text-muted-foreground">Confidence</p>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
                                      <div className="h-full bg-green-400 rounded-full" style={{ width: `${selectedViolation.confidence}%` }} />
                                    </div>
                                    <span className="text-xs text-foreground font-medium">{selectedViolation.confidence}%</span>
                                  </div>
                                </div>
                                <div>
                                  <p className="text-[10px] text-muted-foreground">Challan ID</p>
                                  <p className="text-xs text-foreground font-mono">{selectedViolation.challanId ?? '--'}</p>
                                </div>
                              </div>

                              <Separator className="my-2" />

                              <div>
                                <Label htmlFor="fine-override" className="text-[10px] text-muted-foreground uppercase tracking-wider">Fine Amount (INR)</Label>
                                <Input
                                  id="fine-override"
                                  type="number"
                                  value={fineOverride}
                                  onChange={(e) => setFineOverride(e.target.value)}
                                  className="h-8 mt-1 bg-input border-border text-sm font-mono shadow-none"
                                  disabled={selectedViolation.status !== 'pending'}
                                />
                              </div>
                            </CardContent>
                          </Card>

                          {challanError && (
                            <div className="flex items-center gap-2 p-2 rounded-sm border border-red-500/30 bg-red-500/10 text-red-400 text-xs">
                              <FiXCircle className="h-3.5 w-3.5 flex-shrink-0" />
                              <p className="flex-1">{challanError}</p>
                              <button onClick={() => setChallanError('')} className="text-red-400 hover:text-red-300">
                                <FiX className="h-3 w-3" />
                              </button>
                            </div>
                          )}

                          {selectedViolation.status === 'pending' && (
                            <div className="flex gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                className="flex-1 text-xs h-8 shadow-none"
                                onClick={handleDismissViolation}
                              >
                                <FiXCircle className="h-3.5 w-3.5 mr-1.5" />
                                Dismiss
                              </Button>
                              <Button
                                size="sm"
                                className="flex-1 text-xs h-8 shadow-none"
                                onClick={handleGenerateChallan}
                                disabled={challanLoading}
                              >
                                {challanLoading ? (
                                  <FiLoader className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                                ) : (
                                  <HiOutlineDocumentText className="h-3.5 w-3.5 mr-1.5" />
                                )}
                                {challanLoading ? 'Generating...' : 'Approve & Generate Challan'}
                              </Button>
                            </div>
                          )}
                          {selectedViolation.status === 'approved' && (
                            <div className="flex items-center gap-2 p-2 rounded-sm border border-green-500/30 bg-green-500/10 text-green-400 text-xs">
                              <FiCheck className="h-3.5 w-3.5 flex-shrink-0" />
                              <p>Approved. Challan {selectedViolation.challanId ?? ''} issued.</p>
                            </div>
                          )}
                          {selectedViolation.status === 'dismissed' && (
                            <div className="flex items-center gap-2 p-2 rounded-sm border border-border bg-muted text-muted-foreground text-xs">
                              <FiXCircle className="h-3.5 w-3.5 flex-shrink-0" />
                              <p>This violation has been dismissed.</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ========== HISTORY ========== */}
                {activeScreen === 'history' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-foreground">Violation History</h2>
                      <Button variant="secondary" size="sm" className="h-7 text-[11px] shadow-none" onClick={handleExportCSV} disabled={historyData.length === 0}>
                        <FiDownload className="h-3 w-3 mr-1.5" />
                        Export CSV
                      </Button>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="relative">
                        <FiSearch className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                        <Input
                          placeholder="Search plate, owner, ID..."
                          value={searchQuery}
                          onChange={(e) => { setSearchQuery(e.target.value); setHistoryPage(1) }}
                          className="h-7 w-48 pl-7 text-[11px] bg-input border-border shadow-none"
                        />
                      </div>
                      <Select value={typeFilter} onValueChange={(v) => { setTypeFilter(v); setHistoryPage(1) }}>
                        <SelectTrigger className="h-7 w-32 text-[11px] bg-secondary border-border shadow-none">
                          <SelectValue placeholder="Type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Types</SelectItem>
                          {Object.entries(VIOLATION_LABELS).map(([k, v]) => (
                            <SelectItem key={k} value={k}>{v}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={locationFilter} onValueChange={(v) => { setLocationFilter(v); setHistoryPage(1) }}>
                        <SelectTrigger className="h-7 w-36 text-[11px] bg-secondary border-border shadow-none">
                          <SelectValue placeholder="Location" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Locations</SelectItem>
                          {uniqueLocations.map(loc => (
                            <SelectItem key={loc} value={loc}>{loc}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <div className="flex gap-1">
                        {['all', 'pending', 'approved', 'dismissed'].map(s => (
                          <button
                            key={s}
                            onClick={() => { setStatusFilter(s); setHistoryPage(1) }}
                            className={cn(
                              'px-2 py-0.5 rounded-sm text-[10px] border transition-colors capitalize',
                              statusFilter === s
                                ? 'bg-primary/15 text-primary border-primary/30'
                                : 'bg-secondary text-muted-foreground border-border hover:text-foreground'
                            )}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>

                    {showSampleData ? (
                      <Card className="border-border bg-card shadow-none overflow-hidden">
                        <Table>
                          <TableHeader>
                            <TableRow className="border-border hover:bg-transparent">
                              <TableHead className="text-[10px] text-muted-foreground font-medium h-8 px-2">ID</TableHead>
                              <TableHead className="text-[10px] text-muted-foreground font-medium h-8 px-2">Date</TableHead>
                              <TableHead className="text-[10px] text-muted-foreground font-medium h-8 px-2">Location</TableHead>
                              <TableHead className="text-[10px] text-muted-foreground font-medium h-8 px-2">Type</TableHead>
                              <TableHead className="text-[10px] text-muted-foreground font-medium h-8 px-2">Plate</TableHead>
                              <TableHead className="text-[10px] text-muted-foreground font-medium h-8 px-2">Status</TableHead>
                              <TableHead className="text-[10px] text-muted-foreground font-medium h-8 px-2 text-right">Fine</TableHead>
                              <TableHead className="text-[10px] text-muted-foreground font-medium h-8 px-2">Challan</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {historyPageData.map(v => (
                              <TableRow
                                key={v.id}
                                className="border-border cursor-pointer hover:bg-secondary/50"
                                onClick={() => {
                                  setSelectedViolation(v)
                                  setActiveScreen('review')
                                }}
                              >
                                <TableCell className="text-[11px] font-mono px-2 py-1.5">{v.id}</TableCell>
                                <TableCell className="text-[11px] px-2 py-1.5">{v.timestamp}</TableCell>
                                <TableCell className="text-[11px] px-2 py-1.5">{v.location}</TableCell>
                                <TableCell className="px-2 py-1.5">
                                  <Badge variant="outline" className={cn('text-[9px] px-1 py-0 border', VIOLATION_COLORS[v.type] ?? '')}>{VIOLATION_LABELS[v.type] ?? v.type}</Badge>
                                </TableCell>
                                <TableCell className="text-[11px] font-mono px-2 py-1.5">{v.plateNumber}</TableCell>
                                <TableCell className="px-2 py-1.5">{getStatusBadge(v.status)}</TableCell>
                                <TableCell className="text-[11px] px-2 py-1.5 text-right font-mono">INR {v.fineAmount.toLocaleString()}</TableCell>
                                <TableCell className="text-[11px] font-mono px-2 py-1.5 text-muted-foreground">{v.challanId ?? '--'}</TableCell>
                              </TableRow>
                            ))}
                            {historyPageData.length === 0 && (
                              <TableRow>
                                <TableCell colSpan={8} className="text-center py-8 text-xs text-muted-foreground">No results found</TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                        {historyTotalPages > 1 && (
                          <div className="flex items-center justify-between px-3 py-2 border-t border-border">
                            <p className="text-[10px] text-muted-foreground">{historyData.length} total records</p>
                            <div className="flex items-center gap-1">
                              <Button variant="ghost" size="sm" className="h-6 w-6 p-0 shadow-none" onClick={() => setHistoryPage(p => Math.max(1, p - 1))} disabled={historyPage === 1}>
                                <FiChevronLeft className="h-3 w-3" />
                              </Button>
                              <span className="text-[10px] text-muted-foreground px-2">{historyPage} / {historyTotalPages}</span>
                              <Button variant="ghost" size="sm" className="h-6 w-6 p-0 shadow-none" onClick={() => setHistoryPage(p => Math.min(historyTotalPages, p + 1))} disabled={historyPage === historyTotalPages}>
                                <FiChevronRight className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        )}
                      </Card>
                    ) : (
                      <Card className="border-border bg-card shadow-none">
                        <CardContent className="p-12 flex flex-col items-center justify-center text-center">
                          <FiList className="h-8 w-8 text-muted-foreground/30 mb-3" />
                          <p className="text-sm text-muted-foreground">No violation history</p>
                          <p className="text-[10px] text-muted-foreground mt-1">Enable Sample Data to view historical records</p>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                )}
              </div>
            </ScrollArea>
          </main>

          {/* ===== CHAT PANEL ===== */}
          {chatOpen && (
            <aside className="w-[350px] border-l border-border bg-card flex flex-col flex-shrink-0">
              <div className="h-10 border-b border-border flex items-center justify-between px-3 flex-shrink-0">
                <div className="flex items-center gap-1.5">
                  <FiMessageSquare className="h-3.5 w-3.5 text-primary" />
                  <span className="text-xs font-medium text-foreground">Intelligence Chat</span>
                </div>
                <button onClick={() => setChatOpen(false)} className="p-1 rounded-sm hover:bg-secondary text-muted-foreground transition-colors">
                  <FiX className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="px-2.5 py-2 border-b border-border flex gap-1 flex-wrap">
                {['Top violations today', 'Red light violations this week', 'Busiest junction'].map(q => (
                  <button
                    key={q}
                    onClick={() => handleChatSend(q)}
                    disabled={chatLoading}
                    className="px-2 py-0.5 rounded-sm bg-secondary text-[10px] text-muted-foreground border border-border hover:text-foreground hover:border-primary/30 transition-colors disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <ScrollArea className="flex-1 px-2.5">
                <div className="py-2.5 space-y-2.5">
                  {chatMessages.length === 0 && (
                    <div className="py-12 text-center">
                      <HiOutlineBell className="h-6 w-6 text-muted-foreground/30 mx-auto mb-2" />
                      <p className="text-xs text-muted-foreground">Ask about violations, trends, or junctions</p>
                      <p className="text-[10px] text-muted-foreground mt-1">Powered by Violation Intelligence Agent</p>
                    </div>
                  )}
                  {chatMessages.map(msg => (
                    <div key={msg.id} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                      <div className={cn(
                        'max-w-[85%] rounded-sm p-2 text-xs',
                        msg.role === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-secondary-foreground'
                      )}>
                        {msg.role === 'agent' && msg.data && (msg.data.summary || msg.data.details || (Array.isArray(msg.data.data_points) && msg.data.data_points.length > 0) || msg.data.recommendations) ? (
                          <div className="space-y-1.5">
                            {msg.data.summary && <p className="font-semibold text-xs">{msg.data.summary}</p>}
                            {msg.data.details && <div className="opacity-90">{renderMarkdown(msg.data.details)}</div>}
                            {Array.isArray(msg.data.data_points) && msg.data.data_points.length > 0 && (
                              <div className="mt-1.5 border border-border/50 rounded-sm overflow-hidden">
                                {msg.data.data_points.map((dp, idx) => (
                                  <div key={idx} className={cn('flex justify-between px-2 py-1 text-[10px]', idx % 2 === 0 ? 'bg-muted/30' : '')}>
                                    <span className="text-muted-foreground">{dp?.label ?? ''}</span>
                                    <span className="font-medium">{dp?.value ?? ''}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            {msg.data.recommendations && (
                              <div className="mt-1.5 p-1.5 rounded-sm bg-primary/10 border border-primary/20 text-[10px]">
                                {renderMarkdown(msg.data.recommendations)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <p>{msg.content}</p>
                        )}
                        <p className={cn('text-[9px] mt-1 opacity-50', msg.role === 'user' ? 'text-right' : 'text-left')}>{msg.timestamp}</p>
                      </div>
                    </div>
                  ))}
                  {chatLoading && (
                    <div className="flex justify-start">
                      <div className="bg-secondary rounded-sm p-3 max-w-[85%]">
                        <div className="flex gap-1.5 items-center">
                          <FiLoader className="h-3 w-3 animate-spin text-muted-foreground" />
                          <span className="text-[10px] text-muted-foreground">Analyzing...</span>
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              </ScrollArea>

              <div className="p-2.5 border-t border-border flex-shrink-0">
                <div className="flex gap-1.5">
                  <Input
                    placeholder="Ask about violations..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleChatSend() } }}
                    className="h-8 text-xs bg-input border-border flex-1 shadow-none"
                    disabled={chatLoading}
                  />
                  <Button size="sm" className="h-8 w-8 p-0 shadow-none" onClick={() => handleChatSend()} disabled={chatLoading || !chatInput.trim()}>
                    <FiSend className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </aside>
          )}

          {/* Chat toggle when closed */}
          {!chatOpen && (
            <button
              onClick={() => setChatOpen(true)}
              className="fixed right-0 top-1/2 -translate-y-1/2 z-20 bg-primary text-primary-foreground px-1 py-3 rounded-l-sm hover:px-1.5 transition-all"
              aria-label="Open chat"
            >
              <FiMessageSquare className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* ===== CHALLAN DIALOG ===== */}
        <Dialog open={challanDialogOpen} onOpenChange={setChallanDialogOpen}>
          <DialogContent className="bg-card border-border max-w-lg shadow-none">
            <DialogHeader>
              <DialogTitle className="text-sm font-semibold text-foreground flex items-center gap-2">
                <HiOutlineDocumentText className="h-4 w-4 text-primary" />
                Challan Preview
              </DialogTitle>
            </DialogHeader>
            {challanSent ? (
              <div className="py-8 text-center">
                <div className="h-10 w-10 rounded-full bg-green-500/15 flex items-center justify-center mx-auto mb-3">
                  <FiCheck className="h-5 w-5 text-green-400" />
                </div>
                <p className="text-sm font-medium text-foreground">Challan Sent Successfully</p>
                <p className="text-[10px] text-muted-foreground mt-1">Challan {challanData?.challan_number ?? ''} has been dispatched</p>
              </div>
            ) : challanData ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Challan Number</p>
                    <p className="text-xs text-foreground font-mono font-medium mt-0.5">{challanData.challan_number ?? '--'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Fine Amount</p>
                    <p className="text-xs text-foreground font-medium mt-0.5">{challanData.fine_amount ?? '--'}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Subject</p>
                    <p className="text-xs text-foreground mt-0.5">{challanData.notice_subject ?? '--'}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Payment Deadline</p>
                    <p className="text-xs text-foreground mt-0.5">{challanData.payment_deadline ?? '--'}</p>
                  </div>
                </div>
                <Separator />
                <div>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Notice Body</p>
                  <ScrollArea className="max-h-32">
                    <div className="bg-secondary/50 rounded-sm p-2">
                      {renderMarkdown(challanData.notice_body ?? '')}
                    </div>
                  </ScrollArea>
                </div>
                {challanData.legal_references && (
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Legal References</p>
                    <div className="text-xs text-foreground">{renderMarkdown(challanData.legal_references)}</div>
                  </div>
                )}
                {challanData.appeal_info && (
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Appeal Information</p>
                    <div className="text-xs text-foreground">{renderMarkdown(challanData.appeal_info)}</div>
                  </div>
                )}
              </div>
            ) : null}
            {!challanSent && (
              <DialogFooter className="gap-2">
                <Button variant="secondary" size="sm" className="text-xs shadow-none" onClick={() => setChallanDialogOpen(false)}>Cancel</Button>
                <Button size="sm" className="text-xs shadow-none" onClick={handleConfirmChallan}>
                  <FiCheck className="h-3 w-3 mr-1" />
                  Confirm and Send
                </Button>
              </DialogFooter>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </ErrorBoundary>
  )
}
