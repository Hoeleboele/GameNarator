import { create } from 'zustand'
import type { ReactNode } from 'react'
import { uid } from '../lib/util'

export interface Toast {
  id: string
  message: string
  tone: 'info' | 'success' | 'error'
}

export interface MenuItem {
  label: string
  icon?: ReactNode
  danger?: boolean
  onSelect: () => void
}

export interface MenuState {
  title: string
  subtitle?: string
  items: MenuItem[]
}

export interface ConfirmOptions {
  title: string
  message?: string
  confirmLabel?: string
  danger?: boolean
}

interface UIState {
  toasts: Toast[]
  drawerOpen: boolean
  sidebarCollapsed: boolean
  confirmState: (ConfirmOptions & { resolve: (ok: boolean) => void }) | null
  menu: MenuState | null
  openMenu: (menu: MenuState) => void
  closeMenu: () => void
  toast: (message: string, tone?: Toast['tone']) => void
  dismissToast: (id: string) => void
  setDrawer: (open: boolean) => void
  toggleSidebar: () => void
  confirm: (opts: ConfirmOptions) => Promise<boolean>
  closeConfirm: (ok: boolean) => void
}

export const useUI = create<UIState>((set, get) => ({
  toasts: [],
  drawerOpen: false,
  sidebarCollapsed: localStorage.getItem('cfn.sidebarCollapsed') === '1',
  confirmState: null,
  menu: null,
  openMenu: (menu) => set({ menu }),
  closeMenu: () => set({ menu: null }),

  toast: (message, tone = 'info') => {
    const id = uid()
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }))
    setTimeout(() => get().dismissToast(id), tone === 'error' ? 6000 : 3500)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  setDrawer: (drawerOpen) => set({ drawerOpen }),
  toggleSidebar: () => {
    const sidebarCollapsed = !get().sidebarCollapsed
    localStorage.setItem('cfn.sidebarCollapsed', sidebarCollapsed ? '1' : '0')
    set({ sidebarCollapsed })
  },
  confirm: (opts) => new Promise<boolean>((resolve) => set({ confirmState: { ...opts, resolve } })),
  closeConfirm: (ok) => {
    get().confirmState?.resolve(ok)
    set({ confirmState: null })
  },
}))

export const toast = (message: string, tone?: Toast['tone']) => useUI.getState().toast(message, tone)
export const confirmAction = (opts: ConfirmOptions) => useUI.getState().confirm(opts)
