import { useEffect, useState } from 'react'

export function useObjectURL(blob?: Blob) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) { setUrl(undefined); return }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

export function FotoBlob({ blob, alt, onClick }: { blob?: Blob; alt: string; onClick?: () => void }) {
  const url = useObjectURL(blob)
  if (!url) return <div className="foto-vazia" onClick={onClick}>{alt}</div>
  return <img src={url} alt={alt} onClick={onClick} />
}
