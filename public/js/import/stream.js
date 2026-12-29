// Older iPhones cannot loop over a stream directly, so it is read by hand.
export async function* chunksOf(stream) {
  const reader = stream.getReader();
  let finished = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) { finished = true; return; }
      yield value;
    }
  } finally { if (!finished) reader.cancel().catch(() => {}); }
}
