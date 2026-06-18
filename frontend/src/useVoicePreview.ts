import { useEffect, useRef, useState } from "react";

/**
 * Plays one voice-preview clip at a time. Returns the key of the clip currently
 * playing (or null) and a `play(key, src)` trigger; re-playing the same key
 * restarts it, and starting another stops the first. Audio stops on unmount.
 */
export function useVoicePreview() {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);

  useEffect(() => () => ref.current?.pause(), []);

  const play = (key: string, src: string) => {
    let audio = ref.current;
    if (!audio) {
      audio = new Audio();
      ref.current = audio;
    }
    audio.onended = () => setPlaying(null);
    audio.onerror = () => setPlaying(null);
    audio.pause();
    audio.src = src;
    audio.currentTime = 0;
    setPlaying(key);
    void audio.play().catch(() => setPlaying(null));
  };

  const stop = () => {
    ref.current?.pause();
    setPlaying(null);
  };

  return { playing, play, stop };
}
