// Le graphe audio ne produit aucune sortie vers les haut-parleurs.
class AtlasCapture extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0]?.[0]
    if (channel) {
      const pcm = new Int16Array(channel.length)
      for (let i = 0; i < channel.length; i++) {
        pcm[i] = Math.round(Math.max(-1, Math.min(1, channel[i])) * 32767)
      }
      this.port.postMessage(pcm, [pcm.buffer])
    }
    return true
  }
}

registerProcessor("atlas-capture", AtlasCapture)
