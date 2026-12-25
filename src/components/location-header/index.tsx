import { Button, ScrollView, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useCallback, useEffect, useRef, useState } from 'react'

import { getCurrentRegion } from '../../services/current-region'
import { getRegionOptions, getRegionPath, RegionOption } from '../../services/region-data'

import './index.css'

const REGION_STORAGE_KEY = 'insurance-selected-region'
const MAP_KEY = process.env.TARO_APP_TENCENT_MAP_KEY?.trim()
const REGION_LEVEL_LABELS = ['省份', '城市', '区县']

function fuzzyLocationPermission(settings: Taro.AuthSetting & { 'scope.userFuzzyLocation'?: boolean }) {
  return settings['scope.userFuzzyLocation']
}

export type HeaderLayout = {
  statusBarHeight: number
  navigationHeight: number
  rightPadding: number
}

const DEFAULT_HEADER_LAYOUT: HeaderLayout = {
  statusBarHeight: 20,
  navigationHeight: 44,
  rightPadding: 105
}

function getSavedRegion(): string[] {
  const savedRegion = Taro.getStorageSync<string[]>(REGION_STORAGE_KEY)
  if (Array.isArray(savedRegion) && savedRegion.length > 0 && savedRegion.length <= 3 && savedRegion.every((name) => typeof name === 'string')) {
    const savedPath = getRegionPath(savedRegion)
    const lastRegion = savedPath[savedPath.length - 1]
    if (lastRegion && savedPath.length === savedRegion.length && (savedPath.length === 3 || getRegionOptions(lastRegion.code).length === 0)) {
      return savedRegion
    }
  }
  return []
}

export function getHeaderLayout(): HeaderLayout {
  try {
    const windowInfo = Taro.getWindowInfo()
    const menuButton = Taro.getMenuButtonBoundingClientRect()
    const statusBarHeight = windowInfo.statusBarHeight || DEFAULT_HEADER_LAYOUT.statusBarHeight

    if (!menuButton.width || !menuButton.height || menuButton.top < statusBarHeight) {
      return DEFAULT_HEADER_LAYOUT
    }

    const capsuleTopGap = menuButton.top - statusBarHeight

    return {
      statusBarHeight,
      // 上下间距保持一致，使左侧定位内容与原生胶囊垂直居中。
      navigationHeight: menuButton.height + capsuleTopGap * 2,
      // 原生胶囊左边界以右的区域全部留空，并额外保留 12px 间距。
      rightPadding: windowInfo.windowWidth - menuButton.left + 12
    }
  } catch {
    return DEFAULT_HEADER_LAYOUT
  }
}

export default function LocationHeader() {
  const [region, setRegion] = useState<string[]>([])
  const [locating, setLocating] = useState(Boolean(MAP_KEY))
  const [permissionDenied, setPermissionDenied] = useState(false)
  const locationAttempt = useRef(0)
  const [headerLayout] = useState<HeaderLayout>(getHeaderLayout)
  const [selectorOpen, setSelectorOpen] = useState(false)
  const [draftPath, setDraftPath] = useState<RegionOption[]>([])
  const [activeLevel, setActiveLevel] = useState(0)

  const locate = useCallback(async (source: 'home' | 'retry' | 'settings') => {
    const attempt = ++locationAttempt.current
    const canApplyLocation = () => locationAttempt.current === attempt
    setLocating(Boolean(MAP_KEY))
    try {
      if (source === 'settings') {
        const { authSetting } = await Taro.openSetting()
        if (!canApplyLocation() || fuzzyLocationPermission(authSetting) !== true) return
        setPermissionDenied(false)
      }
      const locatedRegion = await getCurrentRegion(MAP_KEY, canApplyLocation)
      if (!canApplyLocation()) return
      if (locatedRegion) {
        setRegion(locatedRegion)
        setPermissionDenied(false)
        setSelectorOpen(false)
        return
      }
      if (source === 'home') {
        setDraftPath(getRegionPath(getSavedRegion()))
        setActiveLevel(0)
        setSelectorOpen(true)
      }
      if (MAP_KEY) {
        const { authSetting } = await Taro.getSetting()
        if (canApplyLocation()) setPermissionDenied(fuzzyLocationPermission(authSetting) === false)
      }
    } catch {
      // 读取微信设置失败时，仍可手选地区。
    } finally {
      if (canApplyLocation()) setLocating(false)
    }
  }, [])

  useEffect(() => {
    void locate('home')
    return () => { locationAttempt.current++ }
  }, [locate])

  const lastDraftRegion = draftPath[draftPath.length - 1]
  const hasNextLevel = Boolean(lastDraftRegion && draftPath.length < 3 && getRegionOptions(lastDraftRegion.code).length > 0)
  const visibleLevelCount = Math.min(Math.max(draftPath.length + (hasNextLevel ? 1 : 0), 1), REGION_LEVEL_LABELS.length)
  const parentRegion = draftPath[activeLevel - 1]
  const options = activeLevel === 0 || parentRegion ? getRegionOptions(parentRegion?.code) : []
  const selectedCode = draftPath[activeLevel]?.code
  const canConfirm = Boolean(lastDraftRegion && !hasNextLevel)

  const cancelLocation = () => {
    locationAttempt.current++
    setLocating(false)
  }

  const closeSelector = () => {
    cancelLocation()
    setSelectorOpen(false)
  }

  const openSelector = () => {
    cancelLocation()
    const currentPath = getRegionPath(region.length ? region : getSavedRegion())
    setDraftPath(currentPath)
    setActiveLevel(Math.min(Math.max(currentPath.length - 1, 0), REGION_LEVEL_LABELS.length - 1))
    setSelectorOpen(true)
  }

  const selectRegion = (option: RegionOption) => {
    cancelLocation()
    // 返回上一级后重新选择时，仅在地区变化时清空下级草稿。
    const nextPath = selectedCode === option.code ? draftPath : [...draftPath.slice(0, activeLevel), option]
    setDraftPath(nextPath)
    if (activeLevel < REGION_LEVEL_LABELS.length - 1 && getRegionOptions(option.code).length > 0) {
      setActiveLevel(Math.min(activeLevel + 1, REGION_LEVEL_LABELS.length - 1))
    }
  }

  const confirmRegion = () => {
    if (!canConfirm) return
    const nextRegion = draftPath.map((option) => option.name)
    setRegion(nextRegion)
    Taro.setStorageSync(REGION_STORAGE_KEY, nextRegion)
    closeSelector()
  }

  return (
    <>
      <View className='location-header'>
        <View className='location-safe-area' style={{ height: `${headerLayout.statusBarHeight}px` }} />
        <View
          className='location-header-row'
          style={{
            height: `${headerLayout.navigationHeight}px`,
            paddingRight: `${headerLayout.rightPadding}px`
          }}
        >
          <View className='location-picker' onClick={openSelector}>
            <View className='location-pin'>
              <View className='location-pin-dot' />
            </View>
            <View className='location-copy'><Text className='location-label'>当前服务地区</Text><Text className='location-text'>{[...new Set(region)].join('') || (locating ? '正在定位…' : '请选择服务地区')}</Text></View>
            <View className='location-chevron' />
          </View>
        </View>
      </View>

      {selectorOpen && (
        <View className='region-selector-mask' catchMove onClick={closeSelector}>
          <View className='region-selector-panel' onClick={(event) => event.stopPropagation()}>
            <View className='region-selector-heading'>
              <View className='region-selector-heading-copy'>
                <Text className='region-selector-title'>选择服务地区</Text>
                <Text className='region-selector-description'>依次点选省份、城市和区县</Text>
              </View>
              <Button className='region-selector-close' onClick={closeSelector} ariaLabel='关闭地区选择'>×</Button>
            </View>

            {MAP_KEY && (
              <Button className='region-selector-locate' disabled={locating} onClick={() => void locate(permissionDenied ? 'settings' : 'retry')}>
                {locating ? '正在定位…' : permissionDenied ? '去微信设置开启定位' : '使用当前位置'}
              </Button>
            )}

            <View className='region-selector-path'>
              {REGION_LEVEL_LABELS.slice(0, visibleLevelCount).map((label, level) => (
                <View
                  key={label}
                  className={`region-selector-step ${activeLevel === level ? 'region-selector-step-active' : ''}`}
                  onClick={() => setActiveLevel(level)}
                >
                  <Text className='region-selector-step-label'>{label}</Text>
                  <Text className='region-selector-step-name'>{draftPath[level]?.name || `请选择${label}`}</Text>
                </View>
              ))}
            </View>

            <ScrollView
              key={`${activeLevel}-${parentRegion?.code || 'province'}`}
              className='region-selector-options'
              scrollY
              scrollIntoView={selectedCode ? `region-option-${selectedCode}` : undefined}
            >
              {options.map((option) => (
                <View
                  id={`region-option-${option.code}`}
                  key={option.code}
                  className={`region-selector-option ${selectedCode === option.code ? 'region-selector-option-selected' : ''}`}
                  onClick={() => selectRegion(option)}
                >
                  <Text className='region-selector-option-name'>{option.name}</Text>
                  {selectedCode === option.code && <Text className='region-selector-check'>✓</Text>}
                </View>
              ))}
            </ScrollView>

            <View className='region-selector-actions'>
              <Button className='region-selector-action region-selector-cancel' onClick={closeSelector}>取消</Button>
              <Button className='region-selector-action region-selector-confirm' disabled={!canConfirm} onClick={confirmRegion}>确认地区</Button>
            </View>
          </View>
        </View>
      )}
    </>
  )
}
