import type { PropsWithChildren } from 'react'
import Taro, { useDidHide, useDidShow, useLaunch } from '@tarojs/taro'
import { useRef } from 'react'

import { clearInsuranceDraft } from './services/order-draft'
import { captureProductLaunch, openPendingProductEntry } from './services/product-entry'

import './app.css'

function App({ children }: PropsWithChildren) {
  const initialShow = useRef(true)
  const pendingLaunch = useRef(false)
  useLaunch((options) => {
    // 清理旧版本持久化的草稿，新版本的草稿仅在当前投保流程中保存。
    Taro.removeStorageSync('insurance-order-draft')
    if (!captureProductLaunch(options, true)) return
    const path = options.path?.replace(/^\//, '')
    pendingLaunch.current = path !== 'pages/index/index'
  })

  useDidHide(clearInsuranceDraft)

  useDidShow((options) => {
    if (initialShow.current) {
      initialShow.current = false
      if (pendingLaunch.current) Taro.nextTick(openPendingProductEntry)
      return
    }
    if (options && captureProductLaunch(options, false)) {
      clearInsuranceDraft()
      openPendingProductEntry()
    }
  })

  return children
}

export default App

