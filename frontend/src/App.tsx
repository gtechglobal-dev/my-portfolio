import { useEffect, useState } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import Home from './pages/Home'
import Portfolio from './pages/Portfolio'
import Pricing from './pages/Pricing'
import Booking from './pages/Booking'
import Contact from './pages/Contact'
import Blog from './pages/Blog'
import Admin from './pages/Admin'
import Resume from './pages/Resume'
import Verify from './pages/Verify'
import SchoolOrderPage from './pages/marketplace/SchoolOrderPage'
import SchoolManagement from './pages/school-management/SchoolManagement'
import SchoolManagementAdmin from './pages/school-management/SchoolManagementAdmin'
import ClientPortal from './pages/school-management/ClientPortal'
import OnboardingPortal from './pages/school-management/OnboardingPortal'
import ProposalPage from './pages/school-management/ProposalPage'
import AgreementPage from './pages/school-management/AgreementPage'
import InvitePage from './pages/school-management/InvitePage'
import ClassInvite from './pages/school-management/ClassInvite'
import { getClientToken } from './lib/schools'

export default function App() {
  const { pathname } = useLocation()
  const isAdmin = pathname.startsWith('/admin')
  const isVerify = pathname.startsWith('/verify')
  const isSchoolManagementAdmin = pathname.startsWith('/admin/school-management')
    || pathname.startsWith('/admin/school-clients')
    || pathname.startsWith('/admin/marketplace')
  const isSchoolPinOrder = pathname.startsWith('/school-management/pin-order')
  const isClassInvite = pathname.startsWith('/school-management/class-invite/')
  const isSchoolManagement = pathname.startsWith('/school-management')
  const isClientPortal = pathname.startsWith('/client-portal')
  const isProposal = pathname.startsWith('/proposal/')
  const isAgreement = pathname.startsWith('/agreement/')
  const isInvite = pathname.startsWith('/invite/')

  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  const [hasSchoolSession, setHasSchoolSession] = useState(() => isSchoolManagement && Boolean(getClientToken()))
  useEffect(() => {
    const sync = () => setHasSchoolSession(isSchoolManagement && Boolean(getClientToken()))
    sync()
    window.addEventListener('storage', sync)
    window.addEventListener('school-auth-changed', sync as EventListener)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener('school-auth-changed', sync as EventListener)
    }
  }, [isSchoolManagement, pathname])

  if (isSchoolManagementAdmin) {
    return <SchoolManagementAdmin />
  }

  if (isAdmin) {
    return <Admin />
  }

  if (isClientPortal) {
    if (pathname === '/client-portal/onboarding') return <OnboardingPortal />
    return <ClientPortal />
  }

  if (isProposal) {
    return <ProposalPage token={pathname.split('/proposal/')[1] || ''} />
  }

  if (isAgreement) {
    return <AgreementPage token={pathname.split('/agreement/')[1] || ''} />
  }

  if (isInvite) {
    return <InvitePage token={pathname.split('/invite/')[1] || ''} />
  }

  if (isVerify) {
    const code = pathname.split('/verify/')[1] || ''
    return <Verify code={code} />
  }

  if (isSchoolPinOrder) {
    return (
      <Routes>
        <Route path="/school-management/pin-order" element={<SchoolOrderPage />} />
        <Route path="/school-management/pin-order/callback" element={<SchoolOrderPage callback />} />
      </Routes>
    )
  }

  if (isClassInvite) {
    return (
      <Routes>
        <Route path="/school-management/class-invite/:token" element={<ClassInvite />} />
      </Routes>
    )
  }

  if (isSchoolManagement) {
    return (
      <div className="min-h-screen bg-ink text-[#f5f5f5] flex flex-col">
        {!hasSchoolSession && <Navbar />}
        <main className={hasSchoolSession ? 'flex-1' : 'flex-1 pt-16'}>
          <Routes>
            <Route path="/school-management" element={<SchoolManagement />} />
            <Route path="/school-management/onboard" element={<SchoolManagement key="onboard" initialMode="signup" />} />
            <Route path="/school-management/login" element={<SchoolManagement key="login" initialMode="signin" />} />
          </Routes>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-ink text-[#f5f5f5] flex flex-col">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/booking" element={<Booking />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/resume" element={<Resume />} />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}
