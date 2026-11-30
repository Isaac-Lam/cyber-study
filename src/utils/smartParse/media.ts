import { uploadMediaApi } from '../../api/client';

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('读取本地文件失败'));
    reader.readAsDataURL(file);
  });
}

export interface MediaUploadOptions {
  readonly kind: 'image' | 'audio';
  readonly token?: string | null;
  readonly canUploadToServer: boolean;
}

export interface MediaUploadOutcome {
  readonly ok: boolean;
  readonly url?: string;
  readonly isLocalFallback?: boolean;
  readonly error?: string;
}

export async function uploadOrFallbackMedia(
  file: File,
  options: MediaUploadOptions
): Promise<MediaUploadOutcome> {
  const maxBytes = options.kind === 'image' ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      ok: false,
      error:
        options.kind === 'image'
          ? '图片大小不能超过 5MB'
          : '音频大小不能超过 10MB',
    };
  }

  if (options.canUploadToServer && options.token) {
    const res = await uploadMediaApi(options.token, file);
    if (res.ok && res.url) {
      return { ok: true, url: res.url, isLocalFallback: false };
    }
    // If server upload rejected due to offline/network, fall back to DataURL for images
    if (options.kind === 'image') {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        return { ok: true, url: dataUrl, isLocalFallback: true };
      } catch {
        return { ok: false, error: res.error ?? '媒体上传失败' };
      }
    }
    return { ok: false, error: res.error ?? '音频上传失败' };
  }

  if (options.kind === 'image') {
    try {
      const dataUrl = await readFileAsDataUrl(file);
      return { ok: true, url: dataUrl, isLocalFallback: true };
    } catch {
      return { ok: false, error: '读取本地图片失败' };
    }
  }

  return {
    ok: false,
    error: '离线模式暂不支持持久化 MP3 音频，请登录家长/管理员账号上传，或填写「听力原文」使用语音朗读',
  };
}

