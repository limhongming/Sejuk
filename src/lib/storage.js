import { supabase, isSupabaseConfigured } from './supabase'

const typeForFile = (file) => {
  if (file.type?.startsWith('image/')) return 'photo'
  if (file.type?.startsWith('video/')) return 'video'
  return 'pdf'
}

export const validateServiceFiles = (files = []) => {
  const errors = []
  if (files.length > 6) errors.push('A job can include up to 6 files.')
  files.forEach((file) => {
    if (file.size > 10 * 1024 * 1024) errors.push(`${file.name} is larger than 10 MB.`)
    const valid = file.type?.startsWith('image/') || file.type?.startsWith('video/') || file.type === 'application/pdf'
    if (!valid) errors.push(`${file.name} is not a supported photo, video, or PDF.`)
  })
  return errors
}

export const uploadServiceFiles = async (files, orderId, serviceRecordId) => {
  const validationErrors = validateServiceFiles(files)
  if (validationErrors.length) throw new Error(validationErrors[0])

  if (!supabase || !isSupabaseConfigured) {
    return files.map((file, index) => ({
      id: `${serviceRecordId}-file-${index}`,
      name: file.name,
      type: typeForFile(file),
      size: file.size,
      path: `${orderId}/${serviceRecordId}/${file.name}`,
      url: URL.createObjectURL(file),
      localOnly: true,
    }))
  }

  const uploaded = []
  try {
    for (const file of files) {
      const path = `${orderId}/${serviceRecordId}/${crypto.randomUUID()}-${file.name}`
      const { error } = await supabase.storage.from('service-uploads').upload(path, file)
      if (error) throw error
      const url = await getStoredFileUrl(path)
      uploaded.push({ id: path, name: file.name, type: typeForFile(file), size: file.size, path, url })
    }
  } catch (error) {
    const uploadedPaths = uploaded.map((file) => file.path)
    if (uploadedPaths.length) {
      try { await supabase.storage.from('service-uploads').remove(uploadedPaths) } catch { /* Preserve the upload error. */ }
    }
    throw error
  }
  return uploaded
}

export const uploadReceiptFile = async (file, orderId, serviceRecordId) => {
  if (!file) return null
  const validationErrors = validateServiceFiles([file])
  if (validationErrors.length) throw new Error(validationErrors[0])
  if (!file.type?.startsWith('image/')) throw new Error('Receipt photo must be an image.')

  if (!supabase || !isSupabaseConfigured) {
    return {
      name: file.name,
      type: 'photo',
      size: file.size,
      path: `${orderId}/${serviceRecordId}/receipt-${file.name}`,
      url: URL.createObjectURL(file),
      localOnly: true,
    }
  }

  const path = `${orderId}/${serviceRecordId}/receipt-${crypto.randomUUID()}-${file.name}`
  const { error } = await supabase.storage.from('service-uploads').upload(path, file)
  if (error) throw error
  const url = await getStoredFileUrl(path)
  return { name: file.name, type: 'photo', size: file.size, path, url }
}

export const getStoredFileUrl = async (path) => {
  if (!path) return null
  if (/^(https?:|blob:)/.test(path)) return path
  if (!supabase || !isSupabaseConfigured) return path

  const { data, error } = await supabase.storage.from('service-uploads').createSignedUrl(path, 60 * 60)
  if (!error && data?.signedUrl) return data.signedUrl

  const publicResult = supabase.storage.from('service-uploads').getPublicUrl(path)
  return publicResult.data.publicUrl
}

export const getStoredFileUrls = async (paths = []) => {
  const uniquePaths = [...new Set(paths.filter(Boolean))]
  const result = {}
  const directPaths = uniquePaths.filter((path) => /^(https?:|blob:)/.test(path))
  directPaths.forEach((path) => { result[path] = path })

  const storagePaths = uniquePaths.filter((path) => !/^(https?:|blob:)/.test(path))
  if (!storagePaths.length) return result
  if (!supabase || !isSupabaseConfigured) {
    storagePaths.forEach((path) => { result[path] = path })
    return result
  }

  const { data, error } = await supabase.storage.from('service-uploads').createSignedUrls(storagePaths, 60 * 60)
  if (!error && data) {
    data.forEach((item, index) => { result[storagePaths[index]] = item.signedUrl || null })
    return result
  }

  storagePaths.forEach((path) => {
    result[path] = supabase.storage.from('service-uploads').getPublicUrl(path).data.publicUrl
  })
  return result
}

export const deleteUploadedFiles = async (files = []) => {
  const remotePaths = files.filter((file) => file?.path && !file.localOnly).map((file) => file.path)
  files.filter((file) => file?.localOnly && file.url?.startsWith('blob:')).forEach((file) => URL.revokeObjectURL(file.url))
  if (!remotePaths.length || !supabase) return
  const { error } = await supabase.storage.from('service-uploads').remove(remotePaths)
  if (error) throw error
}
