"""Pack a Chrome extension folder into a CRX3 file, signed with an existing .pem key.

Uses only the standard library: the PKCS#8 key is parsed by hand and signed with
RSA PKCS#1 v1.5 / SHA-256, which is what Chrome expects.

usage: python pack_crx.py <extension_dir> <key.pem> <out.crx> [old.crx to compare key with]
"""
import base64
import hashlib
import io
import os
import struct
import sys
import zipfile


# ---------- minimal DER reading/writing ----------

def der_read(buf, pos):
    tag = buf[pos]
    length = buf[pos + 1]
    pos += 2
    if length & 0x80:
        n = length & 0x7F
        length = int.from_bytes(buf[pos:pos + n], 'big')
        pos += n
    return tag, buf[pos:pos + length], pos + length


def der_children(body):
    out, pos = [], 0
    while pos < len(body):
        tag, val, pos = der_read(body, pos)
        out.append((tag, val))
    return out


def der_len(n):
    if n < 0x80:
        return bytes([n])
    b = n.to_bytes((n.bit_length() + 7) // 8, 'big')
    return bytes([0x80 | len(b)]) + b


def der(tag, body):
    return bytes([tag]) + der_len(len(body)) + body


def der_int(n):
    b = n.to_bytes((n.bit_length() + 7) // 8 or 1, 'big')
    if b[0] & 0x80:
        b = b'\x00' + b
    return der(0x02, b)


def load_key(pem_path):
    text = open(pem_path, encoding='ascii').read()
    b64 = ''.join(l for l in text.splitlines() if l and not l.startswith('-----'))
    pkcs8 = base64.b64decode(b64)
    _, body, _ = der_read(pkcs8, 0)
    parts = der_children(body)            # version, algorithm, privateKey OCTET STRING
    octet = [v for t, v in parts if t == 0x04][0]
    _, rsa_body, _ = der_read(octet, 0)
    ints = [int.from_bytes(v, 'big') for t, v in der_children(rsa_body)]
    _, n, e, d = ints[:4]
    return n, e, d


def spki(n, e):
    rsa_pub = der(0x30, der_int(n) + der_int(e))
    alg = der(0x30, der(0x06, bytes.fromhex('2a864886f70d010101')) + der(0x05, b''))
    return der(0x30, alg + der(0x03, b'\x00' + rsa_pub))


def sign(n, d, data):
    digest_info = bytes.fromhex('3031300d060960864801650304020105000420') + hashlib.sha256(data).digest()
    k = (n.bit_length() + 7) // 8
    em = b'\x00\x01' + b'\xff' * (k - len(digest_info) - 3) + b'\x00' + digest_info
    return pow(int.from_bytes(em, 'big'), d, n).to_bytes(k, 'big')


# ---------- protobuf (just the fields CRX3 needs) ----------

def varint(n):
    out = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        out.append(b | (0x80 if n else 0))
        if not n:
            return bytes(out)


def pb_bytes(field, value):
    return varint((field << 3) | 2) + varint(len(value)) + value


def pb_fields(buf):
    pos, out = 0, []
    while pos < len(buf):
        key = 0; shift = 0
        while True:
            b = buf[pos]; pos += 1
            key |= (b & 0x7F) << shift; shift += 7
            if not b & 0x80:
                break
        ln = 0; shift = 0
        while True:
            b = buf[pos]; pos += 1
            ln |= (b & 0x7F) << shift; shift += 7
            if not b & 0x80:
                break
        out.append((key >> 3, buf[pos:pos + ln]))
        pos += ln
    return out


def zip_dir(path):
    mem = io.BytesIO()
    with zipfile.ZipFile(mem, 'w', zipfile.ZIP_DEFLATED) as z:
        for root, _, files in os.walk(path):
            for f in sorted(files):
                full = os.path.join(root, f)
                rel = os.path.relpath(full, path).replace(os.sep, '/')
                if rel == 'README.md':
                    continue
                z.write(full, rel)
    return mem.getvalue()


def extension_id(pub):
    return ''.join(chr(ord('a') + int(c, 16)) for c in hashlib.sha256(pub).hexdigest()[:32])


def main():
    ext_dir, pem, out = sys.argv[1:4]
    old = sys.argv[4] if len(sys.argv) > 4 else None

    n, e, d = load_key(pem)
    pub = spki(n, e)
    crx_id = hashlib.sha256(pub).digest()[:16]
    signed_header = pb_bytes(1, crx_id)
    archive = zip_dir(ext_dir)

    to_sign = b'CRX3 SignedData\x00' + struct.pack('<I', len(signed_header)) + signed_header + archive
    sig = sign(n, d, to_sign)
    # Self-check: the signature must verify with the public key.
    assert pow(int.from_bytes(sig, 'big'), e, n).to_bytes(len(sig), 'big').endswith(hashlib.sha256(to_sign).digest())

    proof = pb_bytes(1, pub) + pb_bytes(2, sig)
    header = pb_bytes(2, proof) + pb_bytes(10000, signed_header)
    with open(out + '.tmp', 'wb') as f:
        f.write(b'Cr24' + struct.pack('<II', 3, len(header)) + header + archive)

    print('extension id:', extension_id(pub))
    print('zip size:', len(archive), 'files:', len(zipfile.ZipFile(io.BytesIO(archive)).namelist()))

    if old:
        raw = open(old, 'rb').read()
        hlen = struct.unpack('<I', raw[8:12])[0]
        old_pubs = [dict(pb_fields(v)).get(1) for k, v in pb_fields(raw[12:12 + hlen]) if k == 2]
        same = pub in old_pubs
        print('matches old .crx key:', same)
        if not same:
            os.remove(out + '.tmp')
            sys.exit('key mismatch - not replacing the .crx')

    os.replace(out + '.tmp', out)
    print('wrote', out)


if __name__ == '__main__':
    main()
