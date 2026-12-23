import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useDraftItems } from '../hooks/useDraftItems'
import { WishlistProvider } from '../hooks/useWishlist'
import { supabase } from '../lib/supabase'
import { Overlay } from '../overlay/Overlay'
import { ToastProvider, useToast } from '../overlay/Toast'
import { switchAnchor, transitionTheme } from '../theme/transitionTheme'
import { getTheme } from '../theme/useTheme'
import { PasswordForm } from './PasswordForm'
import { Sidebar } from './Sidebar'
import { TabBar } from './TabBar'
import '../styles/shell.css'
import '../styles/pages.css'

export function AppShell() {
  return (
    <ToastProvider>
      <WishlistProvider>
        <Shell />
      </WishlistProvider>
    </ToastProvider>
  )
}

const KEY = 'wishlist-sidebar'

/** Casca do app: sidebar recolhível no desktop, barra flutuante com gaveta no celular. */
function Shell() {
  const navigate = useNavigate()
  const toast = useToast()
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(KEY) === 'collapsed')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState(false)
  // aqui para sobreviver à troca de página durante upload ou publicação
  const drafts = useDraftItems()
  const imports = useDraftItems('wishlist-import')

  useEffect(() => {
    let alive = true
    void supabase.auth.getSession().then(({ data }) => alive && setEmail(data.session?.user.email ?? ''))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(KEY, collapsed ? 'collapsed' : 'open')
  }, [collapsed])

  // Ctrl/Cmd + B recolhe o menu; Ctrl + Alt + T alterna o tema (fora de campos de texto)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && key === 'b') {
        e.preventDefault()
        setCollapsed((c) => !c)
        return
      }
      if (e.repeat || !e.ctrlKey || !e.altKey || e.metaKey || e.shiftKey || key !== 't') return
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
      e.preventDefault()
      transitionTheme(getTheme() === 'dark' ? 'light' : 'dark', switchAnchor())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // trocou de área: volta ao topo (sem roubar o foco na primeira carga)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  async function signOut() {
    await supabase.auth.signOut()
    navigate('/login')
  }

  return (
    <div className={`shell ${collapsed ? 'is-collapsed' : ''}`}>
      <a className="skip-link" href="#conteudo">
        Ir para o conteúdo
      </a>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} email={email} onPassword={() => setPassword(true)} onSignOut={() => void signOut()} />
      <main id="conteudo" ref={main} tabIndex={-1} className="main">
        <div className="page" key={pathname}>
          <Outlet context={{ drafts, imports }} />
        </div>
      </main>
      <TabBar email={email} onPassword={() => setPassword(true)} onSignOut={() => void signOut()} />
      <Overlay open={password} onClose={() => setPassword(false)} title="Trocar senha" variant="confirm">
        <PasswordForm
          email={email}
          onDone={() => {
            setPassword(false)
            toast('Senha alterada.')
          }}
        />
      </Overlay>
    </div>
  )
}
