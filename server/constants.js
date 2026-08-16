const MB = 1024 * 1024;

// Files travel as a stream of small binary chunks rather than one huge message.
// That keeps the heartbeat flowing (a single large frame blocks every other
// packet behind it, and a transfer longer than pingTimeout gets hung up on),
// and means neither side ever holds the whole file in memory at once.
module.exports = {
  MB,

  MAX_FILE_BYTES: Number(process.env.MAX_FILE_BYTES) || 500 * MB,

  // 256KB measured as the sweet spot: same throughput as one big message,
  // roughly a third of the latency spike.
  CHUNK_BYTES: 256 * 1024,

  // How many chunks the sender keeps in flight. Bounds buffered memory while
  // still hiding round-trip latency (1 chunk per RTT would throttle fast links).
  CHUNK_WINDOW: 4,

  MAX_TEXT_BYTES: 256 * 1024,

  // Above this, warn about transfer time and relayed bandwidth before sending.
  WARN_BYTES: 250 * MB,

  // Files at or under this are kept in room memory so a peer that reconnects can
  // still download them. Anything larger is relayed live and then forgotten.
  RETAIN_MAX_BYTES: Number(process.env.RETAIN_MAX_BYTES) || 25 * MB,

  // Total retained payload per room.
  ROOM_PAYLOAD_BUDGET: Number(process.env.ROOM_PAYLOAD_BUDGET) || 100 * MB,

  // No single message needs to be large any more, so the ceiling drops from
  // 50MB to something that can't stall the connection or exhaust the heap.
  MAX_HTTP_BUFFER: 4 * MB,

  // Bounds the size of the history replay sent on join.
  MAX_HISTORY_ITEMS: 100,

  INLINE_TEXT_LIMIT: 8 * 1024
};
