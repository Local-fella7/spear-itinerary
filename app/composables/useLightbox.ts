interface LightboxState {
  open: boolean
  images: string[]
  index: number
  caption: string
}

export function useLightbox() {
  const state = useState<LightboxState>('lightbox', () => ({ open: false, images: [], index: 0, caption: '' }))

  const show = (images: string[], index = 0, caption = '') => {
    const list = images.filter(Boolean)
    if (!list.length) return
    state.value = { open: true, images: list, index: Math.min(Math.max(index, 0), list.length - 1), caption }
  }
  const close = () => {
    state.value.open = false
  }
  const step = (delta: number) => {
    const n = state.value.images.length
    if (n) state.value.index = (state.value.index + delta + n) % n
  }

  return { state, show, close, step }
}
