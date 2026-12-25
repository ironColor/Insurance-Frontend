import type { PropsWithChildren } from 'react'
import Taro, { useDidShow, useLaunch } from '@tarojs/taro'
import { useRef } from 'react'

import { INSURANCE_DRAFT_KEY } from './services/product'
import { captureProductLaunch, openPendingProductEntry } from './services/product-entry'

import './app.css'

function App({ children }: PropsWithChildren) {
  const initialShow = useRef(true)
  const pendingLaunch = useRef(false)
  useLaunch((options) => {
    if (!captureProductLaunch(options, true)) return
    Taro.removeStorageSync(INSURANCE_DRAFT_KEY)
    const path = options.path?.replace(/^\//, '')
    pendingLaunch.current = path !== 'pages/index/index'
  })

  useDidShow((options) => {
    if (initialShow.current) {
      initialShow.current = false
      if (pendingLaunch.current) Taro.nextTick(openPendingProductEntry)
      return
    }
    if (options && captureProductLaunch(options, false)) {
      Taro.removeStorageSync(INSURANCE_DRAFT_KEY)
      openPendingProductEntry()
    }
  })

  return children
}

export default App

