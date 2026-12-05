export interface ExtractedUploadCertificate {
  pem: string;
  sha1: string;
  sha256: string;
  signatureEntryName: string;
}

interface Asn1Node {
  tag: number;
  start: number;
  contentStart: number;
  contentEnd: number;
  end: number;
  indefinite: boolean;
}

function readAsn1Node(bytes: Uint8Array, offset: number): Asn1Node {
  if (offset + 2 > bytes.length) {
    throw new Error('Unexpected end of ASN.1 structure');
  }
  const tag = bytes[offset];
  const lenByte = bytes[offset + 1];

  let contentStart = offset + 2;
  let length = 0;
  let indefinite = false;

  if (lenByte < 0x80) {
    length = lenByte;
  } else if (lenByte === 0x80) {
    indefinite = true;
  } else {
    const numOctets = lenByte & 0x7f;
    if (numOctets === 0 || numOctets > 4 || offset + 2 + numOctets > bytes.length) {
      throw new Error('Invalid ASN.1 length encoding');
    }
    for (let i = 0; i < numOctets; i += 1) {
      length = (length << 8) | bytes[offset + 2 + i];
    }
    contentStart = offset + 2 + numOctets;
  }

  if (!indefinite) {
    const end = contentStart + length;
    if (end > bytes.length) {
      throw new Error('ASN.1 node extends past end of file');
    }
    return { tag, start: offset, contentStart, contentEnd: end, end, indefinite: false };
  }

  // Indefinite-length constructed element: scan children until 0x00 0x00 EOC
  let cursor = contentStart;
  while (cursor + 1 < bytes.length) {
    if (bytes[cursor] === 0x00 && bytes[cursor + 1] === 0x00) {
      return {
        tag,
        start: offset,
        contentStart,
        contentEnd: cursor,
        end: cursor + 2,
        indefinite: true,
      };
    }
    const child = readAsn1Node(bytes, cursor);
    cursor = child.end;
  }
  throw new Error('Missing end-of-contents marker in indefinite-length ASN.1 node');
}

function readAsn1Children(bytes: Uint8Array, parent: Asn1Node): Asn1Node[] {
  const children: Asn1Node[] = [];
  let cursor = parent.contentStart;
  while (cursor < parent.contentEnd) {
    if (bytes[cursor] === 0x00 && bytes[cursor + 1] === 0x00) {
      break;
    }
    const child = readAsn1Node(bytes, cursor);
    children.push(child);
    cursor = child.end;
  }
  return children;
}

function extractX509CertDerFromPkcs7(pkcs7Bytes: Uint8Array): Uint8Array {
  // PKCS#7 ContentInfo ::= SEQUENCE { contentType OID, content [0] EXPLICIT SignedData }
  const contentInfo = readAsn1Node(pkcs7Bytes, 0);
  if (contentInfo.tag !== 0x30) {
    throw new Error('Signature block is not a valid PKCS#7 SEQUENCE');
  }
  const topChildren = readAsn1Children(pkcs7Bytes, contentInfo);
  const explicitContent = topChildren.find((c) => c.tag === 0xa0);
  if (!explicitContent) {
    throw new Error('Could not locate SignedData wrapper in signature block');
  }

  const signedDataCandidates = readAsn1Children(pkcs7Bytes, explicitContent);
  const signedData = signedDataCandidates.find((c) => c.tag === 0x30);
  if (!signedData) {
    throw new Error('Could not locate SignedData SEQUENCE in signature block');
  }

  // SignedData ::= SEQUENCE { version, digestAlgorithms, encapContentInfo, [0] IMPLICIT certificates OPTIONAL, ... }
  const signedDataChildren = readAsn1Children(pkcs7Bytes, signedData);
  const certsTag = signedDataChildren.find((c) => c.tag === 0xa0);
  if (!certsTag) {
    throw new Error('No X.509 certificates embedded in signature block');
  }

  const certNodes = readAsn1Children(pkcs7Bytes, certsTag).filter((c) => c.tag === 0x30);
  if (certNodes.length === 0) {
    throw new Error('Certificate container did not contain an X.509 certificate');
  }

  // First certificate in the PKCS#7 block is the signing certificate
  const leafCert = certNodes[0];
  return pkcs7Bytes.slice(leafCert.start, leafCert.end);
}

async function decompressDeflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Your browser does not support built-in ZIP decompression. Please use Chrome or Edge.');
  }
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

async function extractSignatureBlockFromZip(
  zipBytes: Uint8Array
): Promise<{ entryName: string; rawBytes: Uint8Array }> {
  const view = new DataView(zipBytes.buffer, zipBytes.byteOffset, zipBytes.byteLength);
  const decoder = new TextDecoder('utf-8');

  // Find End of Central Directory (EOCD) signature: 0x06054b50
  const minPos = Math.max(0, zipBytes.length - 65557);
  let eocdOffset = -1;
  for (let pos = zipBytes.length - 22; pos >= minPos; pos -= 1) {
    if (view.getUint32(pos, true) === 0x06054b50) {
      eocdOffset = pos;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('This file is not a valid Android App Bundle (.aab) or APK archive.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const centralDirOffset = view.getUint32(eocdOffset + 16, true);
  if (centralDirOffset === 0xffffffff) {
    throw new Error('ZIP64 archives are not supported by the browser extractor.');
  }

  let cursor = centralDirOffset;
  for (let i = 0; i < totalEntries && cursor + 46 <= zipBytes.length; i += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) {
      break;
    }
    const compressionMethod = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const fileNameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    const fileName = decoder.decode(zipBytes.subarray(cursor + 46, cursor + 46 + fileNameLen));
    cursor += 46 + fileNameLen + extraLen + commentLen;

    if (/^META-INF\/[^/]+\.(RSA|DSA|EC)$/i.test(fileName)) {
      if (localHeaderOffset + 30 > zipBytes.length) {
        throw new Error('Corrupt local header for signature block');
      }
      if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
        throw new Error('Invalid local file header signature');
      }
      const localNameLen = view.getUint16(localHeaderOffset + 26, true);
      const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const compressedData = zipBytes.subarray(dataStart, dataStart + compressedSize);

      if (compressionMethod === 0) {
        return { entryName: fileName, rawBytes: new Uint8Array(compressedData) };
      }
      if (compressionMethod === 8) {
        const rawBytes = await decompressDeflateRaw(compressedData);
        return { entryName: fileName, rawBytes };
      }
      throw new Error(`Unsupported ZIP compression method (${compressionMethod}) for ${fileName}`);
    }
  }

  throw new Error(
    'No signing certificate found inside META-INF/. Make sure you selected the signed .aab file you tried to upload to Google Play.'
  );
}

function bytesToHexFingerprint(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(':');
}

function derToPem(certDer: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < certDer.length; i += chunkSize) {
    binary += String.fromCharCode(...certDer.subarray(i, i + chunkSize));
  }
  const b64 = btoa(binary);
  const lines = b64.match(/.{1,64}/g) || [b64];
  return `-----BEGIN CERTIFICATE-----\n${lines.join('\n')}\n-----END CERTIFICATE-----\n`;
}

/**
 * Extracts the X.509 signing certificate directly from a signed Android .aab or .apk
 * file in the browser — producing the exact upload_certificate.pem file required by
 * Google Play Console's "Request upload key reset" flow with zero terminal commands.
 */
export async function extractUploadCertificateFromBundle(
  file: File
): Promise<ExtractedUploadCertificate> {
  const arrayBuffer = await file.arrayBuffer();
  const zipBytes = new Uint8Array(arrayBuffer);

  const { entryName, rawBytes } = await extractSignatureBlockFromZip(zipBytes);
  const certDer = extractX509CertDerFromPkcs7(rawBytes);

  const derCopy = new Uint8Array(certDer.byteLength);
  derCopy.set(certDer);

  const [sha1Buf, sha256Buf] = await Promise.all([
    crypto.subtle.digest('SHA-1', derCopy),
    crypto.subtle.digest('SHA-256', derCopy),
  ]);

  return {
    pem: derToPem(certDer),
    sha1: bytesToHexFingerprint(sha1Buf),
    sha256: bytesToHexFingerprint(sha256Buf),
    signatureEntryName: entryName,
  };
}
