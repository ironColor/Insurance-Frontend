import { Button, Image, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useRef, useState } from 'react'

import defaultAvatar from '../../assets/images/default-avatar.jpg'
import { getUserProfile, saveUserProfile, uploadUserAvatar } from '../../services/profile'
import { chooseCompressedAvatar, getErrorDetail, SelectedAvatar, validateAvatar } from '../../services/avatar'

import './index.css'

export default function AvatarPage() {
  const [avatarUrl, setAvatarUrl] = useState(() => getUserProfile().avatarUrl)
  const selectedAvatar = useRef<SelectedAvatar | null>(null)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  const choose = async (sourceType: 'camera' | 'album') => {
    try {
      const selected = await chooseCompressedAvatar(sourceType)
      if (selected) {
        selectedAvatar.current = selected
        setAvatarUrl(selected.path)
      }
    } catch (error) {
      if (/cancel/i.test(getErrorDetail(error))) return
      await Taro.showModal({ title: '图片选择失败', content: getErrorDetail(error).split('\n')[0], showCancel: false, confirmText: '知道了' })
    }
  }

  const save = async () => {
    if (savingRef.current) return
    if (!avatarUrl) {
      Taro.showToast({ title: '请先选择头像', icon: 'none' })
      return
    }
    if (avatarUrl === getUserProfile().avatarUrl) {
      Taro.navigateBack()
      return
    }
    savingRef.current = true
    setSaving(true)
    let stage = '头像处理失败'
    try {
      const selected = selectedAvatar.current
      if (!selected) throw new Error('请重新选择头像。')
      validateAvatar(selected)
      stage = '头像上传失败'
      const uploadedUrl = await uploadUserAvatar(selected.path)
      stage = '头像资料保存失败'
      await saveUserProfile({ ...getUserProfile(), avatarUrl: uploadedUrl })
      Taro.showToast({ title: '头像已保存', icon: 'success' })
      Taro.navigateBack()
    } catch (error) {
      await Taro.showModal({ title: stage, content: getErrorDetail(error).split('\n')[0], showCancel: false, confirmText: '知道了' })
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <View className='avatar-page'>
      <Text className='avatar-heading'>修改头像</Text>
      <Text className='avatar-hint'>点击拍照或从相册选择新头像</Text>
      <View className='avatar-preview'><Image src={avatarUrl || defaultAvatar} mode='aspectFill' /></View>
      <View className='avatar-options'>
        <Button className='avatar-option ui-secondary-button' hoverClass='ui-button-hover' disabled={saving} onClick={() => choose('camera')}>拍照</Button>
        <Button className='avatar-option ui-secondary-button' hoverClass='ui-button-hover' disabled={saving} onClick={() => choose('album')}>从相册选择</Button>
      </View>
      <Button className='avatar-save ui-primary-button' hoverClass='ui-button-hover' loading={saving} disabled={saving} onClick={save}>保存</Button>
    </View>
  )
}
