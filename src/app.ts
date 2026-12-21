import type { PropsWithChildren } from 'react'
import Taro, { useDidShow, useLaunch } from '@tarojs/taro'
import { useRef } from 'react'

import { captureProductLaunch, openPendingProductEntry } from './services/product-entry'

import './app.css'

function App({ children }: PropsWithChildren) {
  const initialShow = useRef(true)
  const pendingLaunch = useRef(false)
  useLaunch((options) => {
    const path = options.path?.replace(/^\//, '')
    pendingLaunch.current = captureProductLaunch(options, true) &&
      (!path || path === 'pages/home/index' || path === 'pages/login/index')
  })

  useDidShow((options) => {
    if (initialShow.current) {
      initialShow.current = false
      if (pendingLaunch.current) Taro.nextTick(openPendingProductEntry)
      return
    }
    if (options && captureProductLaunch(options, false)) openPendingProductEntry()
  })

  return children
}

export default App

