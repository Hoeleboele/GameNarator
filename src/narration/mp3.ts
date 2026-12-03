import { Mp3Encoder } from '@breezystack/lamejs'

/** Decodes a cached mono 16-bit WAV blob and re-encodes it as MP3 (loaded lazily). */
export async function wavToMp3(wav: Blob): Promise<Blob> {
  const buf = await wav.arrayBuffer()
  const sampleRate = new DataView(buf).getUint32(24, true)
  const samples = new Int16Array(buf.slice(44))
  const encoder = new Mp3Encoder(1, sampleRate, 96)
  const chunks: Uint8Array[] = []
  const block = 1152 * 10
  for (let i = 0; i < samples.length; i += block) {
    const out = encoder.encodeBuffer(samples.subarray(i, i + block))
    if (out.length) chunks.push(new Uint8Array(out))
  }
  const end = encoder.flush()
  if (end.length) chunks.push(new Uint8Array(end))
  return new Blob(chunks as BlobPart[], { type: 'audio/mpeg' })
}
