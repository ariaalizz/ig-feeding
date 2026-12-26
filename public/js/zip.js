// tiny zip writer. no compression, jpgs are already squeezed.

const crc_table = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});

function crc(bytes) {
  let c = ~0;
  for (const byte of bytes) c = crc_table[(c ^ byte) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

function shared(view, at, bytes, name) {
  view.setUint16(at, 20, true); // version
  view.setUint16(at + 2, 2048, true); // utf-8 names
  view.setUint16(at + 8, 33, true); // 1 jan 1980, nobody checks
  view.setUint32(at + 10, crc(bytes), true);
  view.setUint32(at + 14, bytes.length, true);
  view.setUint32(at + 18, bytes.length, true);
  view.setUint16(at + 22, name.length, true);
}

export function make_zip(files) {
  const body = [], index = [];
  let offset = 0, index_size = 0;

  for (const [title, bytes] of files) {
    const name = new TextEncoder().encode(title);

    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    shared(head, 4, bytes, name);
    body.push(head, name, bytes);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    shared(entry, 6, bytes, name);
    entry.setUint32(42, offset, true);
    index.push(entry, name);

    offset += 30 + name.length + bytes.length;
    index_size += 46 + name.length;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, index_size, true);
  end.setUint32(16, offset, true);
  return new Blob([...body, ...index, end]);
}
